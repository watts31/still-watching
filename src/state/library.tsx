/**
 * Your watch history. Updates instantly (optimistic) and saves on this device.
 * Later this syncs to your account; components won't need to change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { initialRecent, initialWatched } from '../data/mock';

interface LibraryState {
  /** showId → watched episode keys ("s2e5") */
  watched: Record<string, string[]>;
  /** showIds, most recently watched first */
  recent: string[];
}

type Action =
  | { type: 'mark'; showId: string; key: string }
  | { type: 'unmark'; showId: string; key: string };

const STORAGE_KEY = 'still-watching.library.v1';

function reducer(state: LibraryState, action: Action): LibraryState {
  const current = state.watched[action.showId] ?? [];
  switch (action.type) {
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
  const fallback = { watched: initialWatched, recent: initialRecent };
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

  const markWatched = useCallback((showId: string, key: string) => dispatch({ type: 'mark', showId, key }), []);
  const unmarkWatched = useCallback((showId: string, key: string) => dispatch({ type: 'unmark', showId, key }), []);

  const api = useMemo<LibraryApi>(
    () => ({
      watchedSet: (id) => sets[id] ?? new Set(),
      recent: state.recent,
      markWatched,
      unmarkWatched,
    }),
    [sets, state.recent, markWatched, unmarkWatched],
  );

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>');
  return ctx;
}
