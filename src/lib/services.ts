/**
 * Your streaming services: the list to pick from (TMDB / JustWatch, US) and matching them against
 * where a title streams. Netflix's "with Ads" plan and similar variants count as Netflix.
 */
import type { Provider } from '../data/types';
import { tmdbEnabled } from './tmdb';

/** Old and alternate names that are the same service. */
const ALIASES: Record<string, string> = {
  max: 'hbo max',
  'hbo max': 'hbo max',
  'amazon prime video': 'prime video',
  'prime video': 'prime video',
  'amazon video': 'amazon video',
  'disney plus': 'disney+',
  // Apple renamed Apple TV+ to just "Apple TV" (Oct 2025). Its rent/buy store is "Apple TV Store".
  'apple tv plus': 'apple tv',
  'apple tv+': 'apple tv',
  'amazon freevee': 'freevee',
  'tubi tv': 'tubi',
  'plex player': 'plex',
  'roku channel': 'the roku channel',
  'hulu with live tv': 'hulu + live tv',
  'directv stream': 'directv',
  'sling tv orange and blue': 'sling tv',
  'fubo': 'fubotv',
  'paramount plus with showtime': 'paramount+',
  'paramount+ with showtime': 'paramount+',
  'paramount plus': 'paramount+',
  'peacock premium': 'peacock',
  'peacock premium plus': 'peacock',
};

/** "Netflix Standard with Ads" → "netflix", "Max" → "hbo max", "Paramount+ Amazon Channel" → "paramount+" */
export const baseName = (name: string) => {
  const b = name
    .toLowerCase()
    .replace(/\s+(basic|standard|premium)?\s*with ads$/, '')
    .replace(/\s+(amazon|apple tv|roku premium) channel$/, '')
    .replace(/\s+(premium plus|premium|essential)$/, '')
    .trim();
  return ALIASES[b] ?? b;
};

/** The big services, always shown first with their current names (TMDB ids as a fallback). */
export const MAJOR: Provider[] = [
  { id: 8, name: 'Netflix' },
  { id: 9, name: 'Prime Video' },
  { id: 337, name: 'Disney+' },
  { id: 1899, name: 'HBO Max' },
  { id: 15, name: 'Hulu' },
  { id: 350, name: 'Apple TV' },
  { id: 386, name: 'Peacock' },
  { id: 531, name: 'Paramount+' },
  { id: 43, name: 'Starz' },
  { id: 526, name: 'AMC+' },
  { id: 283, name: 'Crunchyroll' },
  { id: 73, name: 'Tubi' },
  { id: 300, name: 'Pluto TV' },
];

/** Rent/buy stores and JustWatch's own extras: not services you "have", so they stay out of the picker. */
const STORE = /^(amazon video|apple tv store|google play movies|fandango at home|microsoft store|vudu|redbox|spectrum on demand|amc on demand|justwatch\b.*)$/;
export const isStore = (p: Provider) => STORE.test(baseName(p.name));

/** How the picker groups services. */
const POPULAR = ['netflix', 'prime video', 'disney+', 'hbo max', 'hulu', 'apple tv', 'peacock', 'paramount+'];
const LIVE = ['youtube tv', 'hulu + live tv', 'sling tv', 'fubotv', 'philo', 'directv'];
const FREE = ['tubi', 'pluto tv', 'the roku channel', 'plex', 'youtube', 'kanopy', 'hoopla', 'freevee', 'crackle', 'fandango at home free'];
export function serviceGroup(p: Provider): 'Popular' | 'Live TV' | 'Free' | 'More' {
  const b = baseName(p.name);
  if (POPULAR.includes(b)) return 'Popular';
  if (LIVE.includes(b)) return 'Live TV';
  if (FREE.includes(b)) return 'Free';
  return 'More';
}

/** Your saved picks, tidied: no stores, no doubles (e.g. "Apple TV+" and "Apple TV"). */
export function cleanServices(ps: Provider[]): Provider[] {
  const seen = new Set<string>();
  return ps
    .filter((p) => {
      const b = baseName(p.name);
      if (isStore(p) || seen.has(b)) return false;
      seen.add(b);
      return true;
    })
    .map((p) => ({ ...p, name: serviceName(p) }));
}

/** A service's current name ("Max" → "HBO Max"). */
export const serviceName = (p: Provider) => MAJOR.find((m) => baseName(m.name) === baseName(p.name))?.name ?? p.name;

/** Is this provider one of yours? */
export function isMine(p: Provider, mine: Provider[]) {
  if (!mine.length) return false;
  const b = baseName(p.name);
  return mine.some((m) => m.id === p.id || baseName(m.name) === b);
}

/**
 * One entry per service: "Apple TV" and "Apple TV Channel (via Prime Video)", or "Netflix" and
 * "Netflix Standard with Ads", show once. The direct service wins over a channel or ad plan.
 */
export function uniqueServices(ps: Provider[]): Provider[] {
  const direct = (p: Provider) => !/channel|with ads/i.test(p.name);
  const best = new Map<string, Provider>();
  for (const p of ps) {
    const b = baseName(p.name);
    const cur = best.get(b);
    if (!cur || (!direct(cur) && direct(p))) best.set(b, p);
  }
  const keep = new Set(best.values());
  return ps.filter((p) => keep.has(p));
}

/** Your services first, then the rest (each service once). */
export const yoursFirst = (ps: Provider[], mine: Provider[]) => {
  const u = uniqueServices(ps);
  return [...u.filter((p) => isMine(p, mine)), ...u.filter((p) => !isMine(p, mine))];
};

interface RawList {
  results: { provider_id: number; provider_name: string; logo_path?: string; display_priorities?: Record<string, number>; display_priority?: number }[];
}

let cache: Promise<Provider[]> | null = null;

/** The main US streaming services, most popular first (channels and ad-plan duplicates folded away). */
export function serviceChoices(): Promise<Provider[]> {
  if (cache) return cache;
  const TOKEN = import.meta.env.VITE_TMDB_TOKEN as string | undefined;
  const get = (kind: 'movie' | 'tv') =>
    fetch(`https://api.themoviedb.org/3/watch/providers/${kind}?watch_region=US&language=en-US`, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' } }).then(
      (r) => (r.ok ? (r.json() as Promise<RawList>) : { results: [] }),
    );
  if (!tmdbEnabled || !TOKEN) return Promise.resolve(MAJOR);
  cache = Promise.all([get('movie'), get('tv')])
    .then(([a, b]) => {
      const seen = new Map<string, { p: Provider; rank: number }>();
      for (const r of [...a.results, ...b.results]) {
        if (/channel|with ads|free with|kids/i.test(r.provider_name)) continue;
        if (isStore({ id: r.provider_id, name: r.provider_name })) continue;
        const key = baseName(r.provider_name);
        const rank = r.display_priorities?.US ?? r.display_priority ?? 999;
        const cur = seen.get(key);
        if (!cur || rank < cur.rank) seen.set(key, { p: { id: r.provider_id, name: r.provider_name, logoPath: r.logo_path }, rank });
      }
      const rest = [...seen.values()].sort((x, y) => x.rank - y.rank).map((x) => x.p);
      // Big services first, under their current names; logos from TMDB when it has them.
      const pinned = MAJOR.map((m) => {
        const hit = seen.get(baseName(m.name));
        return hit ? { ...hit.p, name: m.name } : m;
      });
      const pinnedKeys = new Set(MAJOR.map((m) => baseName(m.name)));
      return [...pinned, ...rest.filter((p) => !pinnedKeys.has(baseName(p.name)))].slice(0, 80);
    })
    .catch(() => {
      cache = null;
      return MAJOR;
    });
  return cache;
}

/**
 * A link that opens this service searched to the title. On Android these open the installed app
 * (Netflix, Prime Video, Disney+…); otherwise the service's website. Services we can't link return null.
 * Going straight to the exact show would need each service's own title IDs, which aren't freely available.
 */
const SEARCH: [RegExp, (q: string) => string][] = [
  [/netflix/i, (q) => `https://www.netflix.com/search?q=${q}`],
  [/prime video|amazon video|amazon/i, (q) => `https://www.primevideo.com/search/?phrase=${q}`],
  [/disney/i, (q) => `https://www.disneyplus.com/search?q=${q}`],
  [/^max\b|hbo/i, (q) => `https://play.hbomax.com/search?q=${q}`],
  [/hulu/i, (q) => `https://www.hulu.com/search?q=${q}`],
  [/apple tv/i, (q) => `https://tv.apple.com/search?term=${q}`],
  [/peacock/i, (q) => `https://www.peacocktv.com/search?q=${q}`],
  [/paramount/i, (q) => `https://www.paramountplus.com/search/?q=${q}`],
  [/youtube/i, (q) => `https://www.youtube.com/results?search_query=${q}`],
  [/tubi/i, (q) => `https://tubitv.com/search/${q}`],
  [/crunchyroll/i, (q) => `https://www.crunchyroll.com/search?q=${q}`],
  [/google play/i, (q) => `https://play.google.com/store/search?q=${q}&c=movies`],
];
export function watchLink(p: Provider, title: string): string | null {
  const name = baseName(p.name);
  const hit = SEARCH.find(([re]) => re.test(name) || re.test(p.name));
  return hit ? hit[1](encodeURIComponent(title)) : null;
}
