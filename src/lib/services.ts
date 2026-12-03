/**
 * Your streaming services: the list to pick from (TMDB / JustWatch, US) and matching them against
 * where a title streams. Netflix's "with Ads" plan and similar variants count as Netflix.
 */
import type { Provider } from '../data/types';
import { tmdbEnabled } from './tmdb';

/** "Netflix Standard with Ads" → "netflix", "Paramount+ Amazon Channel" → "paramount+" */
export const baseName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\s+(basic|standard|premium)?\s*with ads$/, '')
    .replace(/\s+(amazon|apple tv|roku premium) channel$/, '')
    .replace(/\s+(premium|essential|plus)$/, '')
    .trim();

/** Is this provider one of yours? */
export function isMine(p: Provider, mine: Provider[]) {
  if (!mine.length) return false;
  const b = baseName(p.name);
  return mine.some((m) => m.id === p.id || baseName(m.name) === b);
}

/** Your services first, then the rest. */
export const yoursFirst = (ps: Provider[], mine: Provider[]) => [...ps.filter((p) => isMine(p, mine)), ...ps.filter((p) => !isMine(p, mine))];

interface RawList {
  results: { provider_id: number; provider_name: string; logo_path?: string; display_priorities?: Record<string, number>; display_priority?: number }[];
}

let cache: Promise<Provider[]> | null = null;

/** The main US streaming services, most popular first (channels and ad-plan duplicates folded away). */
export function serviceChoices(): Promise<Provider[]> {
  if (cache) return cache;
  const TOKEN = import.meta.env.VITE_TMDB_TOKEN as string | undefined;
  if (!tmdbEnabled || !TOKEN) return Promise.resolve([]);
  const get = (kind: 'movie' | 'tv') =>
    fetch(`https://api.themoviedb.org/3/watch/providers/${kind}?watch_region=US&language=en-US`, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' } }).then(
      (r) => (r.ok ? (r.json() as Promise<RawList>) : { results: [] }),
    );
  cache = Promise.all([get('movie'), get('tv')])
    .then(([a, b]) => {
      const seen = new Map<string, { p: Provider; rank: number }>();
      for (const r of [...a.results, ...b.results]) {
        if (/channel|with ads|free with|kids|amc\+ |plex|tubi kids/i.test(r.provider_name) && !/^amc\+$/i.test(r.provider_name)) continue;
        const key = baseName(r.provider_name);
        const rank = r.display_priorities?.US ?? r.display_priority ?? 999;
        const cur = seen.get(key);
        if (!cur || rank < cur.rank) seen.set(key, { p: { id: r.provider_id, name: r.provider_name, logoPath: r.logo_path }, rank });
      }
      return [...seen.values()].sort((x, y) => x.rank - y.rank).slice(0, 36).map((x) => x.p);
    })
    .catch(() => {
      cache = null;
      return [];
    });
  return cache;
}
