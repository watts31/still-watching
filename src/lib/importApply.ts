/**
 * Putting matched imports into your library, all at once and quietly
 * (no friend-feed posts: friends don't need 800 "watched" lines).
 */
import { MOVIE_KEY } from '../data/types';
import type { LibraryState } from '../state/library';
import type { Matched } from './importer';

export interface ImportOptions {
  /** Replace ratings you already gave in Still Watching? (Off: yours win.) */
  replaceRatings: boolean;
}

export interface ImportResult {
  watched: number;
  rated: number;
  watchlist: number;
  skipped: number;
}

/** "2024-03-09" → noon that day, local time (so it never slips a day across time zones). */
const noon = (d?: string) => {
  const m = d?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 12).toISOString() : undefined;
};

const toStored = (stars: number) => Math.min(10, Math.max(0.2, Math.round(stars * 20) / 10));

export function applyImport(state: LibraryState, items: Matched[], opts: ImportOptions): { state: LibraryState; result: ImportResult } {
  const shows = new Set(state.shows);
  const watched = { ...state.watched };
  const ratings = { ...state.ratings };
  const ratedAt = { ...(state.ratedAt ?? {}) };
  const episodeRatings = { ...state.episodeRatings };
  const epRatedAt = { ...(state.epRatedAt ?? {}) };
  const diary = [...(state.diary ?? [])];
  const dated = new Set(diary.map((e) => `${e.t}|${e.k}|${e.r ?? 1}`));
  const dropped = new Set(state.dropped);
  const result: ImportResult = { watched: 0, rated: 0, watchlist: 0, skipped: 0 };

  for (const it of items) {
    const m = it.match;
    if (!m) continue;
    const id = `${m.kind}-${m.tmdbId}`;
    let used = false;

    // An IMDb episode rating.
    if (m.season != null && m.episode != null) {
      const key = `s${m.season}e${m.episode}`;
      const had = watched[id] ?? [];
      if (!had.includes(key)) {
        watched[id] = [...had, key];
        result.watched++;
        used = true;
      }
      if (it.stars != null && (opts.replaceRatings || episodeRatings[id]?.[key] == null)) {
        episodeRatings[id] = { ...(episodeRatings[id] ?? {}), [key]: toStored(it.stars) };
        const at = noon(it.ratedOn);
        if (at) epRatedAt[`${id}|${key}`] = at;
        result.rated++;
        used = true;
      }
      if (!used) result.skipped++;
      continue;
    }

    if (it.stars != null && (opts.replaceRatings || ratings[id] == null)) {
      ratings[id] = toStored(it.stars);
      const at = noon(it.ratedOn) ?? noon(it.watchedOn);
      if (at) ratedAt[id] = at;
      result.rated++;
      used = true;
    }

    if (m.kind === 'movie' && (it.watched || it.stars != null || it.watchedOn)) {
      const had = watched[id] ?? [];
      if (!had.includes(MOVIE_KEY)) {
        watched[id] = [...had, MOVIE_KEY];
        shows.add(id);
        dropped.delete(id);
        result.watched++;
        used = true;
      }
      const at = noon(it.watchedOn);
      if (at && !dated.has(`${id}|${MOVIE_KEY}|1`)) {
        diary.push({ t: id, k: MOVIE_KEY, at });
        dated.add(`${id}|${MOVIE_KEY}|1`);
        used = true;
      }
    } else if (it.watchlist && !shows.has(id) && !(watched[id]?.length)) {
      // Want to Watch. (A series you only rated stays out of Your Shows, or it'd look unwatched.)
      shows.add(id);
      result.watchlist++;
      used = true;
    }

    if (!used) result.skipped++;
  }

  return {
    state: {
      ...state,
      shows: [...shows],
      watched,
      ratings,
      ratedAt,
      episodeRatings,
      epRatedAt,
      diary,
      dropped: [...dropped],
    },
    result,
  };
}
