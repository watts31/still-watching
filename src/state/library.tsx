/**
 * Your watch history. Updates instantly (optimistic) and saves on this device.
 * Later this syncs to your account; components won't need to change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { starterShows } from '../data/starter';

interface LibraryState {
  /** showId → watched episode keys ("s2e5") */
  watched: Record<string, string[]>;
  /** showIds, most recently watched first */
  recent: string[];
}

type Action =
  | { type: 'seed'; showId: string; keys: string[] }
  | { type: 'mark'; showId: string; key: string }
  | { type: 'unmark'; showId: string; key: string };

// v3: starts fresh (earlier versions saved sample progress).
const STORAGE_KEY = 'still-watching.library.v3';

function reducer(state: LibraryState, action: Action): LibraryState {
  const current = state.watched[action.showId] ?? [];
  switch (action.type) {
    case 'seed':
      // Sample progress for starter shows, applied once; never overwrites your own.
      if (action.showId in state.watched || action.keys.length === 0) return state;
      return { ...state, watched: { ...state.watched, [action.showId]: action.keys } };
    case 'mark':
      if (current.includes(action.key)) return state;
      return {
        watched: { ...state.watched, [action.showId]: [...current, action.key] },
        recent: [action.showId, ...state.recent.filter((id) => id !== action.showId)],
      };
    case 'unmark':
      return { ...state, watched: { ...state.watched, [action.showId]: current.filter((k) => k !== action.key) } };
  }
}

function load(): LibraryState {
  const fallback: LibraryState = { watched: {}, recent: starterShows.filter((s) => s.inLibrary).map((s) => s.id) };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LibraryState) : fallback;
  } catch {
    return fallback;
  }
}

interface LibraryApi {
  watchedSet: (showId: string) => ReadonlySet<string>;
  recent: string[];
  seed: (showId: string, keys: string[]) => void;
  markWatched: (showId: string, key: string) => void;
  unmarkWatched: (showId: string, key: string) => void;
}

const LibraryContext = createContext<LibraryApi | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [state]);

  const sets = useMemo(() => {
    const out: Record<string, ReadonlySet<string>> = {};
    for (const [id, keys] of Object.entries(state.watched)) out[id] = new Set(keys);
    return out;
  }, [state.watched]);

  const seed = useCallback((showId: string, keys: string[]) => dispatch({ type: 'seed', showId, keys }), []);
  const markWatched = useCallback((showId: string, key: string) => dispatch({ type: 'mark', showId, key }), []);
  const unmarkWatched = useCallback((showId: string, key: string) => dispatch({ type: 'unmark', showId, key }), []);

  const api = useMemo<LibraryApi>(
    () => ({
      watchedSet: (id) => sets[id] ?? new Set(),
      recent: state.recent,
      seed,
      markWatched,
      unmarkWatched,
    }),
    [sets, state.recent, seed, markWatched, unmarkWatched],
  );

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>');
  return ctx;
}
