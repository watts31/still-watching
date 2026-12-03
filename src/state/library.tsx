/**
 * Your library: which shows you follow and which episodes you've watched.
 * Updates instantly (optimistic) and saves on this device.
 * Later this syncs to your account; components won't need to change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { starterShows } from '../data/starter';

interface LibraryState {
  /** Shows in Your Shows (ids like "tv-95396"). */
  shows: string[];
  /** showId → watched episode keys ("s2e5") */
  watched: Record<string, string[]>;
  /** showIds, most recently active first: decides Home's order. */
  recent: string[];
}

type Action =
  | { type: 'add'; showId: string }
  | { type: 'remove'; showId: string }
  | { type: 'mark'; showId: string; keys: string[] }
  | { type: 'unmark'; showId: string; keys: string[] };

// v3: starts fresh (earlier versions saved sample progress).
const STORAGE_KEY = 'still-watching.library.v3';

const toFront = (list: string[], id: string) => [id, ...list.filter((x) => x !== id)];

function reducer(state: LibraryState, action: Action): LibraryState {
  switch (action.type) {
    case 'add':
      if (state.shows.includes(action.showId)) return state;
      return { ...state, shows: [...state.shows, action.showId], recent: toFront(state.recent, action.showId) };
    case 'remove':
      return {
        ...state,
        shows: state.shows.filter((id) => id !== action.showId),
        recent: state.recent.filter((id) => id !== action.showId),
      };
    case 'mark': {
      const current = state.watched[action.showId] ?? [];
      const added = action.keys.filter((k) => !current.includes(k));
      if (added.length === 0) return state;
      return {
        // Logging an episode also adds the show to Your Shows.
        shows: state.shows.includes(action.showId) ? state.shows : [...state.shows, action.showId],
        watched: { ...state.watched, [action.showId]: [...current, ...added] },
        recent: toFront(state.recent, action.showId),
      };
    }
    case 'unmark': {
      const current = state.watched[action.showId] ?? [];
      return { ...state, watched: { ...state.watched, [action.showId]: current.filter((k) => !action.keys.includes(k)) } };
    }
  }
}

function load(): LibraryState {
  const starter = starterShows.filter((s) => s.inLibrary).map((s) => s.id);
  const fallback: LibraryState = { shows: starter, watched: {}, recent: starter };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<LibraryState>;
    return {
      shows: saved.shows ?? saved.recent ?? starter,
      watched: saved.watched ?? {},
      recent: saved.recent ?? starter,
    };
  } catch {
    return fallback;
  }
}

interface LibraryApi {
  shows: string[];
  recent: string[];
  has: (showId: string) => boolean;
  watchedSet: (showId: string) => ReadonlySet<string>;
  addShow: (showId: string) => void;
  removeShow: (showId: string) => void;
  markWatched: (showId: string, key: string | string[]) => void;
  unmarkWatched: (showId: string, key: string | string[]) => void;
}

const LibraryContext = createContext<LibraryApi | null>(null);
const asList = (k: string | string[]) => (Array.isArray(k) ? k : [k]);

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

  const addShow = useCallback((showId: string) => dispatch({ type: 'add', showId }), []);
  const removeShow = useCallback((showId: string) => dispatch({ type: 'remove', showId }), []);
  const markWatched = useCallback((showId: string, key: string | string[]) => dispatch({ type: 'mark', showId, keys: asList(key) }), []);
  const unmarkWatched = useCallback(
    (showId: string, key: string | string[]) => dispatch({ type: 'unmark', showId, keys: asList(key) }),
    [],
  );

  const api = useMemo<LibraryApi>(
    () => ({
      shows: state.shows,
      recent: state.recent,
      has: (id) => state.shows.includes(id),
      watchedSet: (id) => sets[id] ?? new Set(),
      addShow,
      removeShow,
      markWatched,
      unmarkWatched,
    }),
    [state.shows, state.recent, sets, addShow, removeShow, markWatched, unmarkWatched],
  );

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>');
  return ctx;
}
