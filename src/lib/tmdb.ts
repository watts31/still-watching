/**
 * TMDB client. Show data comes from TMDB; where-to-watch data comes from JustWatch via TMDB.
 * Both must be credited in the app (see the credits on Home).
 *
 * Responses are cached on the device so repeat visits are instant and TMDB isn't asked twice.
 */
import type { Episode, Provider, Show, WatchOptions } from '../data/types';

const TOKEN = import.meta.env.VITE_TMDB_TOKEN as string | undefined;
const API = 'https://api.themoviedb.org/3';
const REGION = 'US';
const CACHE_PREFIX = 'still-watching.tmdb.v5.'; // v5 adds episode descriptions and stills
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

export const tmdbEnabled = Boolean(TOKEN);

export type ImageSize = 'w92' | 'w154' | 'w300' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original';

export const imageUrl = (path: string | undefined, size: ImageSize) =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;

async function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  if (!TOKEN) throw new Error('TMDB token missing');
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
  return (await res.json()) as T;
}

/* ---------- Raw TMDB shapes (only the fields we use) ---------- */

interface RawProvider {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
}

interface RawProviders {
  results?: Record<string, { link?: string; flatrate?: RawProvider[]; free?: RawProvider[]; ads?: RawProvider[]; rent?: RawProvider[]; buy?: RawProvider[] }>;
}

interface RawVideos {
  results?: { key: string; name: string; site: string; type: string; official?: boolean; published_at?: string }[];
}

interface RawEpisode {
  season_number: number;
  episode_number: number;
  name: string;
  runtime?: number | null;
  air_date?: string | null;
  overview?: string | null;
  still_path?: string | null;
}

interface RawSeason {
  season_number: number;
  episode_count: number;
  episodes?: RawEpisode[];
}

interface RawTv {
  id: number;
  name: string;
  first_air_date?: string;
  genres?: { name: string }[];
  vote_average?: number;
  overview?: string;
  status?: string;
  backdrop_path?: string | null;
  poster_path?: string | null;
  episode_run_time?: number[];
  seasons?: RawSeason[];
  'watch/providers'?: RawProviders;
  videos?: RawVideos;
  [appended: `season/${number}`]: RawSeason | undefined;
}

/* ---------- Mapping ---------- */

const toProviders = (list?: RawProvider[]): Provider[] =>
  (list ?? []).map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path ?? undefined }));

function toWatch(raw?: RawProviders): WatchOptions {
  const r = raw?.results?.[REGION];
  return {
    link: r?.link,
    stream: toProviders(r?.flatrate),
    free: toProviders([...(r?.free ?? []), ...(r?.ads ?? [])]),
    rent: toProviders(r?.rent),
    buy: toProviders(r?.buy),
  };
}

/** Best YouTube trailer: official trailers first, then any trailer, then a teaser; newest first. */
function pickTrailer(raw?: RawVideos): Show['trailer'] {
  const yt = (raw?.results ?? []).filter((v) => v.site === 'YouTube' && v.key);
  const score = (v: (typeof yt)[number]) => (v.type === 'Trailer' ? 2 : v.type === 'Teaser' ? 1 : 0) * 2 + (v.official ? 1 : 0);
  const best = yt
    .filter((v) => v.type === 'Trailer' || v.type === 'Teaser')
    .sort((a, b) => score(b) - score(a) || (b.published_at ?? '').localeCompare(a.published_at ?? ''))[0];
  return best ? { youtubeKey: best.key, name: best.name } : undefined;
}

function toShow(id: string, tone: string, tv: RawTv, seasons: RawSeason[]): Show {
  const fallbackRuntime = tv.episode_run_time?.[0] ?? 0;
  const episodes: Episode[] = seasons
    .flatMap((s) => s.episodes ?? [])
    .map((e) => ({
      season: e.season_number,
      number: e.episode_number,
      title: e.name,
      runtimeMin: e.runtime ?? fallbackRuntime,
      airDate: e.air_date ?? '',
      overview: e.overview || undefined,
      stillPath: e.still_path ?? undefined,
    }))
    .sort((a, b) => a.season - b.season || a.number - b.number);

  return {
    id,
    tmdbId: tv.id,
    title: tv.name,
    year: tv.first_air_date ? Number(tv.first_air_date.slice(0, 4)) : undefined,
    genres: (tv.genres ?? []).map((g) => g.name),
    rating: tv.vote_average || undefined,
    overview: tv.overview || undefined,
    ended: tv.status === 'Ended' || tv.status === 'Canceled',
    episodes,
    artwork: { backdropPath: tv.backdrop_path ?? undefined, posterPath: tv.poster_path ?? undefined, tone },
    watch: toWatch(tv['watch/providers']),
    trailer: pickTrailer(tv.videos),
    loaded: true,
  };
}

/* ---------- Fetching ---------- */

async function fetchShow(id: string, tmdbId: number, tone: string): Promise<Show> {
  // 1st call: details, the season list, where to watch and trailers.
  const tv = await get<RawTv>(`/tv/${tmdbId}`, { append_to_response: 'watch/providers,videos', include_video_language: 'en,null' });
  const seasonNumbers = (tv.seasons ?? []).filter((s) => s.season_number > 0 && s.episode_count > 0).map((s) => s.season_number);

  // Then every season's episodes, up to 20 seasons per call (TMDB's limit).
  const seasons: RawSeason[] = [];
  for (let i = 0; i < seasonNumbers.length; i += 20) {
    const chunk = seasonNumbers.slice(i, i + 20);
    const data = await get<RawTv>(`/tv/${tmdbId}`, { append_to_response: chunk.map((n) => `season/${n}`).join(',') });
    for (const n of chunk) {
      const s = data[`season/${n}`];
      if (s) seasons.push(s);
    }
  }
  return toShow(id, tone, tv, seasons);
}

interface CacheEntry {
  at: number;
  show: Show;
}

function readCache(id: string): CacheEntry | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + id);
    return raw ? (JSON.parse(raw) as CacheEntry) : null;
  } catch {
    return null;
  }
}

function writeCache(id: string, show: Show) {
  try {
    localStorage.setItem(CACHE_PREFIX + id, JSON.stringify({ at: Date.now(), show } satisfies CacheEntry));
  } catch {
    /* storage full: skip caching */
  }
}

/**
 * Loads a show: hands back a cached copy right away (if any), then a fresh one when the cache is stale.
 * `onShow` may be called twice: cached, then fresh.
 */
export async function loadShow(id: string, tmdbId: number, tone: string, onShow: (s: Show) => void) {
  const cached = readCache(id);
  if (cached) onShow({ ...cached.show, artwork: { ...cached.show.artwork, tone } });
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return;
  const fresh = await fetchShow(id, tmdbId, tone);
  writeCache(id, fresh);
  onShow(fresh);
}

/* ---------- Search & trending ---------- */

export interface SearchResult {
  tmdbId: number;
  title: string;
  year?: number;
  rating?: number;
  overview: string;
  posterPath?: string;
  backdropPath?: string;
}

interface RawSearch {
  results: {
    id: number;
    name: string;
    first_air_date?: string;
    vote_average?: number;
    vote_count?: number;
    overview?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
  }[];
}

const toResults = (raw: RawSearch): SearchResult[] =>
  raw.results.map((r) => ({
    tmdbId: r.id,
    title: r.name,
    year: r.first_air_date ? Number(r.first_air_date.slice(0, 4)) : undefined,
    rating: r.vote_count ? r.vote_average : undefined,
    overview: r.overview ?? '',
    posterPath: r.poster_path ?? undefined,
    backdropPath: r.backdrop_path ?? undefined,
  }));

/** TV shows matching a search, most relevant first. */
export async function searchTv(query: string): Promise<SearchResult[]> {
  return toResults(await get<RawSearch>('/search/tv', { query, include_adult: 'false', language: 'en-US', page: '1' }));
}

/** This week's trending TV, for the empty search screen. Cached for the session. */
let trendingCache: Promise<SearchResult[]> | null = null;
export function trendingTv(): Promise<SearchResult[]> {
  trendingCache ??= get<RawSearch>('/trending/tv/week', { language: 'en-US' }).then(toResults).catch((e) => {
    trendingCache = null;
    throw e;
  });
  return trendingCache;
}

/* ---------- Discover lists ---------- */

const listCache = new Map<string, Promise<SearchResult[]>>();

/** A TMDB TV list, cached for the session (retried if it failed). */
function tvList(path: string, params: Record<string, string> = {}): Promise<SearchResult[]> {
  const key = path + JSON.stringify(params);
  let job = listCache.get(key);
  if (!job) {
    job = get<RawSearch>(path, { language: 'en-US', page: '1', ...params })
      .then((r) => toResults(r).filter((x) => x.posterPath))
      .catch((e) => {
        listCache.delete(key);
        throw e;
      });
    listCache.set(key, job);
  }
  return job;
}

export const discoverLists = {
  trending: () => trendingTv(),
  airing: () => tvList('/tv/on_the_air'),
  topRated: () => tvList('/tv/top_rated'),
  byGenre: (genreId: number) =>
    tvList('/discover/tv', { with_genres: String(genreId), sort_by: 'popularity.desc', 'vote_count.gte': '150', include_adult: 'false' }),
};

export interface Genre {
  id: number;
  name: string;
}

let genreCache: Promise<Genre[]> | null = null;
/** TV genres, e.g. Drama, Comedy, Sci-Fi & Fantasy. */
export function tvGenres(): Promise<Genre[]> {
  genreCache ??= get<{ genres: Genre[] }>('/genre/tv/list', { language: 'en-US' })
    .then((r) => r.genres)
    .catch((e) => {
      genreCache = null;
      throw e;
    });
  return genreCache;
}
