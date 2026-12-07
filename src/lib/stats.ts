/** Numbers for your profile, worked out from your library and what's loaded in the catalog. */
import { episodeKey, MOVIE_KEY, type Show } from '../data/types';
import type { LibraryApi } from '../state/library';
import { statusOf } from './status';

export interface ProfileStats {
  minutes: number;
  episodes: number;
  movies: number;
  showsFinished: number;
  /** Most-watched genres, by how many titles you've watched in each. */
  genres: { name: string; count: number }[];
  /** How many titles you gave each score, index 0 = ★0.5 … index 9 = ★5. */
  ratingCounts: number[];
  ratingAverage?: number;
  ratingTotal: number;
  /** How many different genres you've watched. */
  genreTotal: number;
}

/** TMDB's long genre names, shortened for tight spaces. */
export const shortGenre = (g: string) =>
  g
    .replace('Sci-Fi & Fantasy', 'Sci-Fi')
    .replace('Science Fiction', 'Sci-Fi')
    .replace('Action & Adventure', 'Action')
    .replace('War & Politics', 'War');

export function profileStats(lib: LibraryApi, get: (id: string) => Show | undefined): ProfileStats {
  let minutes = 0;
  let episodes = 0;
  let movies = 0;
  let showsFinished = 0;
  const genreCount = new Map<string, number>();

  for (const [id, keys] of Object.entries(lib.watched)) {
    if (keys.length === 0) continue;
    const title = get(id);
    if (id.startsWith('movie-')) {
      if (!keys.includes(MOVIE_KEY)) continue;
      movies++;
      minutes += title?.runtimeMin ?? 0;
    } else {
      episodes += keys.length;
      if (title?.loaded) {
        const seen = new Set(keys);
        for (const e of title.episodes) if (seen.has(episodeKey(e))) minutes += e.runtimeMin;
        if (statusOf(title, seen, lib.isDropped(id), 'tv') === 'finished') showsFinished++;
      }
    }
    // Sci-Fi & Fantasy (TV) and Science Fiction (movies) count as one genre.
    for (const g of new Set((title?.genres ?? []).map(shortGenre))) genreCount.set(g, (genreCount.get(g) ?? 0) + 1);
  }

  const ratingCounts = Array.from({ length: 10 }, () => 0);
  const scores = Object.values(lib.ratings);
  for (const r of scores) ratingCounts[Math.min(9, Math.max(0, Math.floor(r + 1e-9) - 1))]++; // 4.2★ counts in the 4★ bar

  return {
    minutes,
    episodes,
    movies,
    showsFinished,
    genres: [...genreCount].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5),
    ratingCounts,
    ratingAverage: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length / 2 : undefined,
    ratingTotal: scores.length,
    genreTotal: genreCount.size,
  };
}

/** 0 → "0", 95 → "1.6", 5000 → "83" (hours) */
export const fmtHours = (min: number) => {
  const h = min / 60;
  return h === 0 ? '0' : h < 10 ? h.toFixed(1).replace(/\.0$/, '') : Math.round(h).toLocaleString();
};

/**
 * Everything you could put in your Top 10, best first: rated titles by your score,
 * then anything you've watched or added.
 */
export function topCandidates(lib: LibraryApi): string[] {
  const rated = Object.entries(lib.ratings)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  const watched = Object.keys(lib.watched).filter((id) => lib.watched[id].length > 0);
  return [...new Set([...rated, ...lib.recent, ...watched, ...lib.shows])].filter((id) => !lib.top.includes(id));
}
