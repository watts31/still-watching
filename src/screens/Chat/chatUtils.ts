import { episodeKey, MOVIE_KEY, type Show } from '../../data/types';
import { kindOf } from '../../state/catalog';
import type { SpoilerTag } from '../../state/chat';
import type { LibraryApi } from '../../state/library';

/** The furthest episode you've watched of a show, by watch order. */
export function furthest(show: Show | undefined, watched: ReadonlySet<string>): { season: number; episode: number } | undefined {
  if (show?.loaded) {
    let best: { season: number; episode: number } | undefined;
    for (const e of show.episodes) if (watched.has(episodeKey(e))) best = { season: e.season, episode: e.number };
    return best;
  }
  let best: { season: number; episode: number } | undefined;
  for (const k of watched) {
    const m = /^s(\d+)e(\d+)$/.exec(k);
    if (!m) continue;
    const c = { season: Number(m[1]), episode: Number(m[2]) };
    if (!best || c.season > best.season || (c.season === best.season && c.episode > best.episode)) best = c;
  }
  return best;
}

/** A tag for a title, with spoilers on if you've watched any of it. */
export function tagFor(titleId: string, show: Show | undefined, lib: LibraryApi): SpoilerTag {
  const watched = lib.watchedSet(titleId);
  if (kindOf(titleId) === 'movie') return { titleId, spoiler: watched.has(MOVIE_KEY) };
  const f = furthest(show, watched);
  return f ? { titleId, season: f.season, episode: f.episode, spoiler: true } : { titleId, spoiler: false };
}

/** Have *you* seen far enough that this tag isn't a spoiler? */
export function hasSeen(tag: SpoilerTag, lib: LibraryApi): boolean {
  if (!tag.spoiler) return true;
  const watched = lib.watchedSet(tag.titleId);
  if (kindOf(tag.titleId) === 'movie') return watched.has(MOVIE_KEY);
  if (tag.season === undefined || tag.episode === undefined) return true;
  return watched.has(`s${tag.season}e${tag.episode}`);
}

/** "S3 E4" */
export const tagPoint = (t: SpoilerTag) => (t.season !== undefined && t.episode !== undefined ? `S${t.season} E${t.episode}` : '');

/** "2:14 PM" */
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** "Today", "Yesterday", "Mon, Dec 1" */
export function dayLabel(iso: string) {
  const d = new Date(iso);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 864e5);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "now", "5m", "2h", "3d" */
export function since(iso: string) {
  const m = Math.max(0, (Date.now() - Date.parse(iso)) / 6e4);
  if (m < 1) return 'now';
  if (m < 60) return `${Math.floor(m)}m`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}h`;
  return `${Math.floor(m / 1440)}d`;
}
