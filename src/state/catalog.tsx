/**
 * The shows the app knows about. Starts with placeholders (titles and colors) so the
 * layout is ready instantly, then fills in real data from TMDB (cached on the device).
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { starterShows, type StarterShow } from '../data/starter';
import { episodeKey, type Show } from '../data/types';
import { loadShow, tmdbEnabled } from '../lib/tmdb';
import { useLibrary } from './library';

export type CatalogStatus = 'loading' | 'ready' | 'offline' | 'no-token';

interface CatalogApi {
  get: (id: string) => Show | undefined;
  status: CatalogStatus;
}

const CatalogContext = createContext<CatalogApi | null>(null);

const placeholder = (s: StarterShow): Show => ({
  id: s.id,
  tmdbId: s.tmdbId,
  title: s.title,
  genres: [],
  episodes: [],
  artwork: { tone: s.tone },
  loaded: false,
});

/** Episode keys up to and including season/episode `through`. */
const keysThrough = (show: Show, [season, ep]: [number, number]) =>
  show.episodes.filter((e) => e.season < season || (e.season === season && e.number <= ep)).map(episodeKey);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { seed } = useLibrary();
  const [shows, setShows] = useState<Record<string, Show>>(() =>
    Object.fromEntries(starterShows.map((s) => [s.id, placeholder(s)])),
  );
  const [status, setStatus] = useState<CatalogStatus>(tmdbEnabled ? 'loading' : 'no-token');

  useEffect(() => {
    if (!tmdbEnabled) return;
    let alive = true;
    const jobs = starterShows.map((s) =>
      loadShow(s.id, s.tmdbId, s.tone, (show) => {
        if (!alive) return;
        setShows((prev) => ({ ...prev, [s.id]: show }));
        if (s.through) seed(s.id, keysThrough(show, s.through));
      }),
    );
    Promise.allSettled(jobs).then((results) => {
      if (!alive) return;
      const failed = results.filter((r) => r.status === 'rejected');
      failed.forEach((r) => console.warn('[tmdb]', (r as PromiseRejectedResult).reason));
      setStatus(failed.length === results.length ? 'offline' : 'ready');
    });
    return () => {
      alive = false;
    };
  }, [seed]);

  const api = useMemo<CatalogApi>(() => ({ get: (id) => shows[id], status }), [shows, status]);
  return <CatalogContext.Provider value={api}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside <CatalogProvider>');
  return ctx;
}
