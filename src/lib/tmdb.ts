/**
 * TMDB client for TV shows and movies. Title data comes from TMDB; where-to-watch data comes from
 * JustWatch via TMDB. Both must be credited in the app (see the credits on Home).
 *
 * Title details are cached on the device so repeat visits are instant and TMDB isn't asked twice.
 */
import { readTitle, ready as cacheReady, writeTitle } from './titleCache';
import type { Episode, Kind, Provider, Show, WatchOptions } from '../data/types';

const TOKEN = import.meta.env.VITE_TMDB_TOKEN as string | undefined;
const API = 'https://api.themoviedb.org/3';
const REGION = 'US';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

export const tmdbEnabled = Boolean(TOKEN);

export type ImageSize = 'w92' | 'w154' | 'w300' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original';

export const imageUrl = (path: string | undefined, size: ImageSize) =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;

// At most this many TMDB requests at once (a big library or an import would otherwise fire hundreds).
const MAX_IN_FLIGHT = 8;
let inFlight = 0;
const waiting: (() => void)[] = [];
const slot = () => (inFlight < MAX_IN_FLIGHT ? (inFlight++, Promise.resolve()) : new Promise<void>((r) => waiting.push(() => (inFlight++, r()))));
const release = () => {
  inFlight--;
  waiting.shift()?.();
};

async function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  if (!TOKEN) throw new Error('TMDB token missing');
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 0; ; attempt++) {
    await slot();
    let res: Response;
    try {
      res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' } });
    } finally {
      release();
    }
    // "Slow down": wait a moment and try again.
    if (res.status === 429 && attempt < 4) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
    return (await res.json()) as T;
  }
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
  credits?: { cast?: { id: number; name: string; order?: number }[] };
  created_by?: { id: number; name: string }[];
  [appended: `season/${number}`]: RawSeason | undefined;
}

interface RawMovie {
  id: number;
  title: string;
  release_date?: string;
  genres?: { name: string }[];
  vote_average?: number;
  overview?: string;
  runtime?: number | null;
  backdrop_path?: string | null;
  poster_path?: string | null;
  'watch/providers'?: RawProviders;
  videos?: RawVideos;
  credits?: { cast?: { id: number; name: string; order?: number }[]; crew?: { id: number; name: string; job?: string }[] };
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

const yearOf = (date?: string) => (date ? Number(date.slice(0, 4)) || undefined : undefined);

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
    kind: 'tv',
    tmdbId: tv.id,
    title: tv.name,
    year: yearOf(tv.first_air_date),
    genres: (tv.genres ?? []).map((g) => g.name),
    rating: tv.vote_average || undefined,
    overview: tv.overview || undefined,
    ended: tv.status === 'Ended' || tv.status === 'Canceled',
    episodes,
    artwork: { backdropPath: tv.backdrop_path ?? undefined, posterPath: tv.poster_path ?? undefined, tone },
    watch: toWatch(tv['watch/providers']),
    trailer: pickTrailer(tv.videos),
    people: [
      ...(tv.created_by ?? []).slice(0, 3).map((c) => ({ id: c.id, name: c.name, role: 'creator' as const })),
      ...[...(tv.credits?.cast ?? [])]
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
        .slice(0, 8)
        .map((c) => ({ id: c.id, name: c.name, role: 'cast' as const })),
    ],
    loaded: true,
  };
}

function toMovie(id: string, tone: string, m: RawMovie): Show {
  const cast = [...(m.credits?.cast ?? [])].sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).slice(0, 6).map((c) => c.name);
  return {
    id,
    kind: 'movie',
    tmdbId: m.id,
    title: m.title,
    year: yearOf(m.release_date),
    genres: (m.genres ?? []).map((g) => g.name),
    rating: m.vote_average || undefined,
    overview: m.overview || undefined,
    ended: true,
    episodes: [],
    runtimeMin: m.runtime || undefined,
    releaseDate: m.release_date || undefined,
    director: m.credits?.crew?.find((c) => c.job === 'Director')?.name,
    cast,
    artwork: { backdropPath: m.backdrop_path ?? undefined, posterPath: m.poster_path ?? undefined, tone },
    watch: toWatch(m['watch/providers']),
    trailer: pickTrailer(m.videos),
    people: [
      ...(m.credits?.crew ?? []).filter((c) => c.job === 'Director').slice(0, 2).map((c) => ({ id: c.id, name: c.name, role: 'director' as const })),
      ...[...(m.credits?.cast ?? [])]
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
        .slice(0, 8)
        .map((c) => ({ id: c.id, name: c.name, role: 'cast' as const })),
    ],
    loaded: true,
  };
}

/* ---------- Fetching ---------- */

async function fetchShow(id: string, tmdbId: number, tone: string): Promise<Show> {
  // 1st call: details, the season list, where to watch and trailers.
  const tv = await get<RawTv>(`/tv/${tmdbId}`, { append_to_response: 'watch/providers,videos,credits', include_video_language: 'en,null' });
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

async function fetchMovie(id: string, tmdbId: number, tone: string): Promise<Show> {
  // One call: details, where to watch, trailers, director and cast.
  const m = await get<RawMovie>(`/movie/${tmdbId}`, { append_to_response: 'watch/providers,videos,credits', include_video_language: 'en,null' });
  return toMovie(id, tone, m);
}

/** How long a saved copy is fresh: running shows change (new episodes), movies and ended shows rarely do. */
const freshFor = (s: Show) => (s.kind === 'movie' || s.ended ? 14 * 864e5 : CACHE_TTL_MS);

/**
 * Loads a show or movie: hands back a cached copy right away (if any), then a fresh one when the
 * cache is stale. `onShow` may be called twice: cached, then fresh.
 */
export async function loadShow(id: string, kind: Kind, tmdbId: number, tone: string, onShow: (s: Show) => void) {
  await cacheReady;
  const cached = readTitle(id);
  if (cached) onShow({ ...cached.show, artwork: { ...cached.show.artwork, tone } });
  // Copies saved before cast & crew existed get refreshed right away.
  if (cached && cached.show.people && Date.now() - cached.at < freshFor(cached.show)) return;
  const fresh = kind === 'movie' ? await fetchMovie(id, tmdbId, tone) : await fetchShow(id, tmdbId, tone);
  writeTitle(id, fresh);
  onShow(fresh);
}

/* ---------- Search & lists ---------- */

export interface SearchResult {
  kind: Kind;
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
    media_type?: string;
    name?: string;
    title?: string;
    first_air_date?: string;
    release_date?: string;
    vote_average?: number;
    vote_count?: number;
    overview?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
  }[];
}

/** Turn TMDB results into ours. `kind` for single-type lists; mixed lists say per result. */
const toResults = (raw: RawSearch, kind?: Kind): SearchResult[] =>
  raw.results.flatMap((r) => {
    const k = kind ?? (r.media_type === 'tv' || r.media_type === 'movie' ? r.media_type : undefined);
    if (!k) return []; // people and anything else
    return [
      {
        kind: k,
        tmdbId: r.id,
        title: (k === 'movie' ? r.title : r.name) ?? r.title ?? r.name ?? '',
        year: yearOf(k === 'movie' ? r.release_date : r.first_air_date),
        rating: r.vote_count ? r.vote_average : undefined,
        overview: r.overview ?? '',
        posterPath: r.poster_path ?? undefined,
        backdropPath: r.backdrop_path ?? undefined,
      },
    ];
  });

/** Shows and movies matching a search, most relevant first. */
export async function searchAll(query: string): Promise<SearchResult[]> {
  return toResults(await get<RawSearch>('/search/multi', { query, include_adult: 'false', language: 'en-US', page: '1' }));
}

const listCache = new Map<string, Promise<SearchResult[]>>();

/** A TMDB list, cached for the session (retried if it failed). */
function list(path: string, kind: Kind | undefined, params: Record<string, string> = {}): Promise<SearchResult[]> {
  const key = path + JSON.stringify(params);
  let job = listCache.get(key);
  if (!job) {
    job = get<RawSearch>(path, { language: 'en-US', page: '1', ...params })
      .then((r) => toResults(r, kind).filter((x) => x.posterPath))
      .catch((e) => {
        listCache.delete(key);
        throw e;
      });
    listCache.set(key, job);
  }
  return job;
}

/** This week's trending shows and movies together, for the empty search screen. */
export const trendingAll = () => list('/trending/all/week', undefined);

/** Ask for a later page of a list (rows fetch more when what you've already rated leaves them thin). */
const pg = (page = 1): Record<string, string> => (page > 1 ? { page: String(page) } : {});

const byGenre = (kind: Kind, genreId: number, page = 1) =>
  list(`/discover/${kind}`, kind, { with_genres: String(genreId), sort_by: 'popularity.desc', 'vote_count.gte': '150', include_adult: 'false', ...pg(page) });

const isoDay = (offsetDays: number) => new Date(Date.now() + offsetDays * 864e5).toISOString().slice(0, 10);

/**
 * New movies in US theaters: first released in the last 6 weeks, in theaters (not straight to streaming).
 * TMDB's "now playing" also counts re-releases (an IMAX re-run of an old hit), so we don't use it.
 */
const inTheaters = (page = 1) =>
  list('/discover/movie', 'movie', {
    ...pg(page),
    region: REGION,
    with_release_type: '3|2', // theatrical, limited
    'primary_release_date.gte': isoDay(-42),
    'primary_release_date.lte': isoDay(0),
    sort_by: 'popularity.desc',
    include_adult: 'false',
  });

/** The rows on Discover, per kind. */
export const discoverRails: Record<Kind, { key: string; title: string; load: (page?: number) => Promise<SearchResult[]> }[]> = {
  tv: [
    { key: 'tv-trending', title: 'Trending This Week', load: (page) => list('/trending/tv/week', 'tv', pg(page)) },
    { key: 'tv-airing', title: 'Airing This Week', load: (page) => list('/tv/on_the_air', 'tv', pg(page)) },
    { key: 'tv-top', title: 'Top Rated', load: (page) => list('/tv/top_rated', 'tv', pg(page)) },
  ],
  movie: [
    { key: 'movie-trending', title: 'Trending This Week', load: (page) => list('/trending/movie/week', 'movie', pg(page)) },
    { key: 'movie-theaters', title: 'In Theaters', load: inTheaters },
    { key: 'movie-top', title: 'Top Rated', load: (page) => list('/movie/top_rated', 'movie', pg(page)) },
  ],
};

export const discoverByGenre = byGenre;

/** "People who liked this also liked": TMDB's recommendations for one title. */
export const recommendationsFor = (kind: Kind, tmdbId: number, page = 1) => list(`/${kind}/${tmdbId}/recommendations`, kind, pg(page));

/** Highly rated but not hugely popular, in these genres: the "how did I miss this?" row. */
export const hiddenGems = (kind: Kind, genreIds: number[], page = 1) =>
  list(`/discover/${kind}`, kind, {
    ...pg(page),
    sort_by: 'vote_average.desc',
    'vote_count.gte': kind === 'movie' ? '300' : '150',
    'vote_count.lte': kind === 'movie' ? '3000' : '1500',
    'vote_average.gte': '7.4',
    include_adult: 'false',
    ...(genreIds.length ? { with_genres: genreIds.join('|') } : {}),
  });

export interface Genre {
  id: number;
  name: string;
}

const genreCache = new Map<Kind, Promise<Genre[]>>();
/** Genres for shows or movies, e.g. Drama, Comedy, Sci-Fi & Fantasy. */
export function genresFor(kind: Kind): Promise<Genre[]> {
  let job = genreCache.get(kind);
  if (!job) {
    job = get<{ genres: Genre[] }>(`/genre/${kind}/list`, { language: 'en-US' })
      .then((r) => r.genres)
      .catch((e) => {
        genreCache.delete(kind);
        throw e;
      });
    genreCache.set(kind, job);
  }
  return job;
}

/** Popular titles on any of these streaming services (US). */
export const onServices = (kind: Kind, providerIds: number[], page = 1) =>
  list(`/discover/${kind}`, kind, {
    ...pg(page),
    sort_by: 'popularity.desc',
    watch_region: REGION,
    with_watch_providers: providerIds.join('|'),
    with_watch_monetization_types: 'flatrate',
    'vote_count.gte': '100',
    include_adult: 'false',
  });

const today = () => new Date().toISOString().slice(0, 10);

/** Popular titles for Flick Pick: any of these genres (by id), optionally short ones only. Only things you can watch at home now. */
export const discoverFor = (kind: Kind, opts: { genreIds?: number[]; maxRuntime?: number; page?: number } = {}) =>
  list(`/discover/${kind}`, kind, {
    sort_by: 'popularity.desc',
    // Movies: out on digital, disc or TV in the US (not just in theaters). Shows: already started airing.
    ...(kind === 'movie'
      ? { region: REGION, with_release_type: '4|5|6', 'release_date.lte': today() }
      : { 'first_air_date.lte': today() }),
    'vote_count.gte': kind === 'movie' ? '300' : '150',
    include_adult: 'false',
    page: String(opts.page ?? 1),
    ...(opts.genreIds?.length ? { with_genres: opts.genreIds.join('|') } : {}),
    ...(opts.maxRuntime ? { 'with_runtime.lte': String(opts.maxRuntime) } : {}),
  });

const homeCache = new Map<string, Promise<boolean>>();

/**
 * Can you watch this at home right now? Movies: a US streaming, rental or purchase option exists
 * (so nothing that's only in theaters or not out yet). Shows: the first episode has aired.
 * If TMDB can't be reached, give it the benefit of the doubt.
 */
export function watchableAtHome(kind: Kind, tmdbId: number): Promise<boolean> {
  const key = `${kind}-${tmdbId}`;
  let job = homeCache.get(key);
  if (!job) {
    job =
      kind === 'movie'
        ? get<RawProviders>(`/movie/${tmdbId}/watch/providers`)
            .then((r) => {
              const w = r.results?.[REGION];
              return Boolean(w && (w.flatrate?.length || w.free?.length || w.ads?.length || w.rent?.length || w.buy?.length));
            })
            .catch(() => true)
        : get<{ first_air_date?: string }>(`/tv/${tmdbId}`)
            .then((r) => Boolean(r.first_air_date) && r.first_air_date! <= today())
            .catch(() => true);
    homeCache.set(key, job);
  }
  return job;
}

export interface MovieCollection {
  name: string;
  /** In release order; unreleased ones last-ish by date, with their date. */
  parts: (SearchResult & { releaseDate?: string })[];
}
const collectionCache = new Map<number, Promise<MovieCollection | null>>();

/** The franchise a movie belongs to (TMDB "collection"), e.g. The Lord of the Rings Collection. Null if none. */
export function collectionFor(movieTmdbId: number): Promise<MovieCollection | null> {
  let job = collectionCache.get(movieTmdbId);
  if (!job) {
    job = get<{ belongs_to_collection?: { id: number; name: string } | null }>(`/movie/${movieTmdbId}`)
      .then(async (m) => {
        const c = m.belongs_to_collection;
        if (!c) return null;
        const raw = await get<{ name: string; parts: RawSearch['results'] }>(`/collection/${c.id}`, { language: 'en-US' });
        const dated = new Map(raw.parts.map((p) => [p.id, p.release_date]));
        const parts = toResults({ results: raw.parts } as RawSearch, 'movie')
          .map((p) => ({ ...p, releaseDate: dated.get(p.tmdbId) || undefined }))
          .sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999'));
        return parts.length > 1 ? { name: raw.name, parts } : null;
      })
      .catch(() => {
        collectionCache.delete(movieTmdbId);
        return null;
      });
    collectionCache.set(movieTmdbId, job);
  }
  return job;
}

/* ---------- People ---------- */

export interface PersonResult {
  id: number;
  name: string;
  profilePath?: string;
  /** "Acting", "Directing"… */
  department?: string;
  /** A couple of titles they're known for, for search results. */
  knownFor?: string[];
}
export interface FilmCredit extends SearchResult {
  releaseDate?: string;
  /** Character, or "Director" / "Creator". */
  role?: string;
  votes: number;
}
export interface PersonDetails extends PersonResult {
  bio?: string;
  credits: FilmCredit[];
}

interface RawPersonSearch {
  results: { id: number; name: string; profile_path?: string | null; known_for_department?: string; known_for?: { title?: string; name?: string }[]; popularity?: number }[];
}

/** Search people by name (actors, directors, creators). */
export async function searchPeople(q: string): Promise<PersonResult[]> {
  const r = await get<RawPersonSearch>('/search/person', { query: q, include_adult: 'false', language: 'en-US', page: '1' });
  return r.results
    .filter((p) => p.profile_path || (p.known_for ?? []).length)
    .map((p) => ({
      id: p.id,
      name: p.name,
      profilePath: p.profile_path ?? undefined,
      department: p.known_for_department,
      knownFor: (p.known_for ?? []).slice(0, 2).map((k) => k.title ?? k.name ?? '').filter(Boolean),
    }));
}

// TV that isn't really "their work": talk shows, news, reality, award shows, and playing themselves.
const NOISE_GENRES = new Set([10767, 10763, 10764]);
const SELF = /^(self|himself|herself|themselves|themself)\b|\(uncredited\)|\bguest\b|host$/i;

interface RawCredit {
  id: number;
  media_type: 'movie' | 'tv';
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
  character?: string;
  job?: string;
  episode_count?: number;
}

const personCache = new Map<number, Promise<PersonDetails>>();

/** A person's details and everything they've been in (or directed/created), cleaned up. */
export function personDetails(id: number): Promise<PersonDetails> {
  let job = personCache.get(id);
  if (!job) {
    job = get<{
      id: number;
      name: string;
      biography?: string;
      profile_path?: string | null;
      known_for_department?: string;
      combined_credits?: { cast?: RawCredit[]; crew?: RawCredit[] };
    }>(`/person/${id}`, { append_to_response: 'combined_credits', language: 'en-US' }).then((p) => {
      const byKey = new Map<string, FilmCredit>();
      const add = (c: RawCredit, role: string | undefined) => {
        if (!c.poster_path || (c.genre_ids ?? []).some((g) => NOISE_GENRES.has(g))) return;
        if (c.media_type === 'tv' && role && SELF.test(role)) return;
        if (c.media_type === 'movie' && role && /^(self|himself|herself)\b/i.test(role)) return;
        const key = `${c.media_type}-${c.id}`;
        const prev = byKey.get(key);
        const date = c.release_date || c.first_air_date || undefined;
        if (prev) {
          if (role && prev.role && !prev.role.includes(role)) prev.role = `${prev.role} · ${role}`;
          return;
        }
        byKey.set(key, {
          kind: c.media_type,
          tmdbId: c.id,
          title: (c.media_type === 'movie' ? c.title : c.name) ?? '',
          year: date ? Number(date.slice(0, 4)) : undefined,
          rating: c.vote_average || undefined,
          overview: c.overview ?? '',
          posterPath: c.poster_path ?? undefined,
          backdropPath: c.backdrop_path ?? undefined,
          releaseDate: date,
          role: role || undefined,
          votes: c.vote_count ?? 0,
        });
      };
      for (const c of p.combined_credits?.cast ?? []) add(c, c.character);
      for (const c of p.combined_credits?.crew ?? []) if (c.job === 'Director' || c.job === 'Creator') add(c, c.job);
      const credits = [...byKey.values()].sort((a, b) => (b.releaseDate ?? '0').localeCompare(a.releaseDate ?? '0'));
      return {
        id: p.id,
        name: p.name,
        profilePath: p.profile_path ?? undefined,
        department: p.known_for_department,
        bio: p.biography || undefined,
        credits,
      };
    });
    job.catch(() => personCache.delete(id));
    personCache.set(id, job);
  }
  return job;
}

/** Find a person's id by name (for titles saved before we kept people's ids). */
export async function personIdByName(name: string): Promise<number | null> {
  const r = await searchPeople(name).catch(() => [] as PersonResult[]);
  return r.find((p) => p.name.toLowerCase() === name.toLowerCase())?.id ?? r[0]?.id ?? null;
}

/* ---------- Importer lookups ---------- */

/** A match for an imported row: a title, or (for IMDb episode rows) one episode of a show. */
export interface ImportMatch {
  kind: Kind;
  tmdbId: number;
  title: string;
  year?: number;
  posterPath?: string;
  /** Episode rows: which episode. */
  season?: number;
  episode?: number;
}

interface RawFind {
  movie_results: { id: number; title?: string; release_date?: string; poster_path?: string | null }[];
  tv_results: { id: number; name?: string; first_air_date?: string; poster_path?: string | null }[];
  tv_episode_results: { show_id: number; season_number: number; episode_number: number; name?: string }[];
}

/** Find a title by its IMDb id ("tt0111161"): exact. */
export async function findByImdb(imdbId: string): Promise<ImportMatch | null> {
  const r = await get<RawFind>(`/find/${imdbId}`, { external_source: 'imdb_id', language: 'en-US' });
  const m = r.movie_results[0];
  if (m) return { kind: 'movie', tmdbId: m.id, title: m.title ?? '', year: yearOf(m.release_date), posterPath: m.poster_path ?? undefined };
  const t = r.tv_results[0];
  if (t) return { kind: 'tv', tmdbId: t.id, title: t.name ?? '', year: yearOf(t.first_air_date), posterPath: t.poster_path ?? undefined };
  const e = r.tv_episode_results[0];
  if (e) return { kind: 'tv', tmdbId: e.show_id, title: e.name ?? '', season: e.season_number, episode: e.episode_number };
  return null;
}

/** Find a movie by name and year (Letterboxd rows): the best match from TMDB's search. */
export async function findMovie(name: string, year?: number): Promise<ImportMatch | null> {
  const tryYear = async (y?: number) => {
    const r = await get<RawSearch>('/search/movie', { query: name, include_adult: 'false', language: 'en-US', page: '1', ...(y ? { primary_release_year: String(y) } : {}) });
    return toResults(r, 'movie');
  };
  let results = await tryYear(year);
  // Release years differ between sites now and then (festival vs. wide release).
  if (!results.length && year) results = [...(await tryYear(year - 1)), ...(await tryYear(year + 1))];
  if (!results.length && year) results = await tryYear(undefined);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const best = results.find((r) => norm(r.title) === norm(name)) ?? results[0];
  return best ? { kind: 'movie', tmdbId: best.tmdbId, title: best.title, year: best.year, posterPath: best.posterPath } : null;
}
