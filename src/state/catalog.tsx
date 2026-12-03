/**
 * Every show and movie the app knows about. A title appears instantly as a placeholder
 * (title, color, any artwork we already have), then fills in from TMDB (cached on the device).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { activity, starterShows } from '../data/starter';
import type { Artwork, Kind, Show } from '../data/types';
import { loadShow, tmdbEnabled } from '../lib/tmdb';
import { useLibrary } from './library';

export type CatalogStatus = 'ready' | 'offline' | 'no-token';

/** What we know about a title before its full data arrives. */
export interface ShowSeed {
  tmdbId: number;
  /** Defaults to TV. */
  kind?: Kind;
  title?: string;
  posterPath?: string;
  backdropPath?: string;
}

interface CatalogApi {
  get: (id: string) => Show | undefined;
  /** Make sure a show is loaded (or loading). Safe to call repeatedly. */
  ensure: (seed: ShowSeed) => void;
  status: CatalogStatus;
}

export const showIdFor = (tmdbId: number, kind: Kind = 'tv') => `${kind}-${tmdbId}`;

/** "tv-95396" → { kind: 'tv', tmdbId: 95396 }; anything else → undefined */
export function parseTitleId(id: string): { kind: Kind; tmdbId: number } | undefined {
  const m = /^(tv|movie)-(\d+)$/.exec(id);
  return m ? { kind: m[1] as Kind, tmdbId: Number(m[2]) } : undefined;
}
export const kindOf = (id: string): Kind => (id.startsWith('movie-') ? 'movie' : 'tv');

const PALETTE = [
  ['#3d4f6b', '#151c28'],
  ['#5b4a36', '#211a13'],
  ['#46523f', '#191d16'],
  ['#5a4a5e', '#1e1820'],
  ['#5a3e36', '#1f1513'],
  ['#2f5a78', '#13242f'],
];
const starterById = new Map(starterShows.map((s) => [s.id, s]));

/** A stable placeholder color per show. */
function toneFor(id: string, tmdbId: number) {
  const starter = starterById.get(id);
  if (starter) return starter.tone;
  const [a, b] = PALETTE[tmdbId % PALETTE.length];
  return `radial-gradient(90% 75% at 65% 30%, ${a} 0%, ${b} 60%, #07080b 100%)`;
}

function placeholder(id: string, seed: ShowSeed): Show {
  const artwork: Artwork = { tone: toneFor(id, seed.tmdbId), posterPath: seed.posterPath, backdropPath: seed.backdropPath };
  return {
    id,
    kind: seed.kind ?? 'tv',
    tmdbId: seed.tmdbId,
    title: seed.title ?? starterById.get(id)?.title ?? '',
    genres: [],
    episodes: [],
    artwork,
    loaded: false,
  };
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const lib = useLibrary();
  // Placeholders for your library right away, so the first paint already has the full layout.
  const [shows, setShows] = useState<Record<string, Show>>(() => {
    const out: Record<string, Show> = {};
    for (const id of lib.shows) {
      const parsed = parseTitleId(id);
      if (parsed) out[id] = placeholder(id, parsed);
    }
    return out;
  });
  const [failed, setFailed] = useState(0);
  const requested = useRef(new Set<string>());

  const ensure = useCallback((seed: ShowSeed) => {
    const kind = seed.kind ?? 'tv';
    const id = showIdFor(seed.tmdbId, kind);
    setShows((prev) => {
      const existing = prev[id];
      if (!existing) return { ...prev, [id]: placeholder(id, seed) };
      // Fill in artwork or a title we didn't have yet, without touching loaded data.
      if (!existing.loaded && ((!existing.artwork.posterPath && seed.posterPath) || (!existing.title && seed.title))) {
        return { ...prev, [id]: placeholder(id, { ...seed, title: seed.title ?? existing.title }) };
      }
      return prev;
    });
    if (!tmdbEnabled || requested.current.has(id)) return;
    requested.current.add(id);
    loadShow(id, kind, seed.tmdbId, toneFor(id, seed.tmdbId), (show) => setShows((prev) => ({ ...prev, [id]: show }))).catch((err) => {
      console.warn('[tmdb]', err);
      requested.current.delete(id); // allow a retry next time it's needed
      setFailed((n) => n + 1);
    });
  }, []);

  // Load everything in your library, plus shows your friends mention.
  useEffect(() => {
    const ids = new Set([
      ...lib.shows,
      ...lib.dropped,
      ...lib.lists.flatMap((l) => l.showIds),
      // Profile stats and Top 10 count everything you've watched or rated, even if you removed it later.
      ...Object.keys(lib.watched).filter((id) => lib.watched[id].length > 0),
      ...Object.keys(lib.ratings),
      ...lib.top,
      ...activity.flatMap((a) => (a.showId ? [a.showId] : [])),
    ]);
    for (const id of ids) {
      const parsed = parseTitleId(id);
      if (parsed) ensure(parsed);
    }
  }, [lib.shows, lib.dropped, lib.lists, lib.watched, lib.ratings, lib.top, ensure]);

  const anyLoaded = useMemo(() => Object.values(shows).some((s) => s.loaded), [shows]);
  const status: CatalogStatus = !tmdbEnabled ? 'no-token' : failed > 0 && !anyLoaded ? 'offline' : 'ready';

  const api = useMemo<CatalogApi>(() => ({ get: (id) => shows[id], ensure, status }), [shows, ensure, status]);
  return <CatalogContext.Provider value={api}>{children}</CatalogContext.Provider>;
}

const CatalogContext = createContext<CatalogApi | null>(null);

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside <CatalogProvider>');
  return ctx;
}

/** "3 shows", "2 movies", "3 shows · 2 movies" */
export function countTitles(ids: readonly string[]): string {
  const movies = ids.filter((id) => kindOf(id) === 'movie').length;
  const shows = ids.length - movies;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (!movies) return plural(shows, 'show');
  if (!shows) return plural(movies, 'movie');
  return `${plural(shows, 'show')} · ${plural(movies, 'movie')}`;
}
