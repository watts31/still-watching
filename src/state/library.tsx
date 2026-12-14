import { cleanServices } from '../lib/services';
/**
 * Your library: shows you follow, episodes you've watched, ratings, dropped shows and custom lists.
 * Updates instantly (optimistic) and saves on this device.
 * Later this syncs to your account; components won't need to change.
 */
import { applyImport, type ImportOptions, type ImportResult } from '../lib/importApply';
import type { Matched } from '../lib/importer';
import type { SmartList } from '../lib/smartRules';
import { safeSet } from '../lib/storage';
import { cleanStored } from '../lib/rating';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { AvatarChoice, Provider } from '../data/types';

export interface CustomList {
  id: string;
  name: string;
  showIds: string[];
  createdAt: number;
}

export interface LibraryState {
  /** Shows in Your Shows (ids like "tv-95396"). */
  shows: string[];
  /** showId → watched episode keys ("s2e5") */
  watched: Record<string, string[]>;
  /** showIds, most recently active first: decides Home's order. */
  recent: string[];
  /** showId → your rating, 1–10 */
  ratings: Record<string, number>;
  /** showId → episode key ("s2e5") → your rating, 1–10 */
  episodeRatings: Record<string, Record<string, number>>;
  /** Shows you've given up on. */
  dropped: string[];
  lists: CustomList[];
  /** Your all-time Top 10, best first. */
  top: string[];
  /** Shown on your profile. */
  name: string;
  /** A line about you, on your profile. */
  bio: string;
  /** Streaming services you have (shown first everywhere, "On your Netflix"). */
  services: Provider[];
  avatar?: AvatarChoice;
  /** The show you pinned to the top of Home (it keeps the big banner). */
  pinned?: string;
  /** What you watch more: decides what leads Home, and Discover's and Flick Pick's first tab. */
  focus?: Focus;
  /** Friend suggestions you hid from Home (they stay in your Swap List; the friend isn't told). */
  hiddenRecs?: string[];
  /** Alert me when a friend watches something I suggested (default on). */
  recAlerts?: boolean;
  /** Let friends get that alert when I watch their suggestions (default on). */
  shareRecProgress?: boolean;
  /** Quiet mode: until this time (ISO), or "on" until turned off. Pauses feed posts and suggestion alerts. */
  quietUntil?: string;
  /** Suggestions you watched while quiet: friends never get alerts about these. */
  quietTitles?: string[];
  /** Season ratings: showId → season number → 1–10. */
  seasonRatings?: Record<string, Record<string, number>>;
  /** Pop up a small "Rate it?" bar after marking an episode (default on). */
  askToRate?: boolean;
  /** Rewatches in progress, by title: their own progress and (blind) fresh ratings. */
  rewatch?: Record<string, Rewatch>;
  /** Your ratings from earlier watches, oldest first (the current ones live in ratings/episodeRatings). */
  history?: Record<string, PastWatch[]>;
  /** Diary: when you watched each episode or movie (catch-up marks have no date). */
  diary?: DiaryEntry[];
  /** When you rated each title (ISO). */
  ratedAt?: Record<string, string>;
  /** When you rated each episode: "showId|s1e3" → ISO. */
  epRatedAt?: Record<string, string>;
  /** Premium look: theme id and background id (default when Premium is off). */
  theme?: string;
  background?: string;
  /** Premium smart lists: rules that fill the list by themselves. */
  smartLists?: SmartList[];
}

/** One watch, with its date. */
export interface DiaryEntry {
  /** Title id ("tv-1399", "movie-27205"). */
  t: string;
  /** Episode key ("s1e3") or MOVIE_KEY. */
  k: string;
  /** When (ISO). */
  at: string;
  /** Which time through (2+ for rewatches; missing = first). */
  r?: number;
}
const sameWatch = (e: DiaryEntry, t: string, k: string, r?: number) => e.t === t && e.k === k && (e.r ?? 1) === (r ?? 1);

export interface Rewatch {
  /** 2 for the second time through, 3 for the third… */
  round: number;
  startedAt: string;
  watched: string[];
  rating?: number;
  episodeRatings: Record<string, number>;
  /** Hide your old ratings until you finish (on by default). */
  blind: boolean;
}
export interface PastWatch {
  round: number;
  /** When a later watch replaced these ratings. */
  until: string;
  rating?: number;
  episodeRatings?: Record<string, number>;
}

/** Is quiet mode on right now? */
export const isQuiet = (s: Pick<LibraryState, 'quietUntil'> | undefined, now = Date.now()) =>
  Boolean(s?.quietUntil && (s.quietUntil === 'on' || Date.parse(s.quietUntil) > now));
const noteQuiet = (s: LibraryState, id: string): LibraryState =>
  isQuiet(s) && !(s.quietTitles ?? []).includes(id) ? { ...s, quietTitles: [...(s.quietTitles ?? []), id].slice(-300) } : s;

const withRewatch = (s: LibraryState, id: string, rw: Rewatch | undefined): LibraryState => {
  const next = { ...(s.rewatch ?? {}) };
  if (rw) next[id] = rw;
  else delete next[id];
  return { ...s, rewatch: next };
};

export type Focus = 'tv' | 'movie' | 'both';
export type Prefs = Partial<Pick<LibraryState, 'recAlerts' | 'shareRecProgress' | 'quietUntil' | 'askToRate' | 'theme' | 'background'>>;

export const TOP_MAX = 10;

/** Something you did (not a sync from your account): used to post activity for friends. */
export type LibraryEvent =
  | { type: 'rate'; showId: string; rating: number | null; rewatch?: boolean }
  | { type: 'mark'; showId: string; keys: string[]; before: string[]; rewatch?: boolean; quiet?: boolean }
  /** You finished a rewatch: before and after ratings (stored scale). */
  | { type: 'rewatched'; showId: string; before?: number; after?: number }
  /** Put on a list: your watchlist (listName undefined), a custom list, or your Top 10. `added` false = taken off. */
  | { type: 'listed'; showId: string; listName?: string; top?: boolean; added: boolean };

type Action =
  | { type: 'add'; showId: string }
  | { type: 'remove'; showId: string }
  | { type: 'mark'; showId: string; keys: string[]; at: string | null }
  | { type: 'saveSmartList'; list: SmartList }
  | { type: 'deleteSmartList'; id: string }
  | { type: 'setWatchDate'; showId: string; key: string; at: string | null; round?: number }
  | { type: 'unmark'; showId: string; keys: string[] }
  | { type: 'rate'; showId: string; rating: number | null }
  | { type: 'rateEpisode'; showId: string; key: string; rating: number | null }
  | { type: 'drop'; showId: string; dropped: boolean }
  | { type: 'createList'; list: CustomList }
  | { type: 'renameList'; listId: string; name: string }
  | { type: 'deleteList'; listId: string }
  | { type: 'toggleInList'; listId: string; showId: string }
  | { type: 'setTop'; ids: string[] }
  | { type: 'setName'; name: string }
  | { type: 'setBio'; bio: string }
  | { type: 'setServices'; services: Provider[] }
  | { type: 'setAvatar'; avatar?: AvatarChoice }
  | { type: 'setPinned'; showId?: string }
  | { type: 'hideRec'; showId: string; hidden: boolean }
  | { type: 'rateSeason'; showId: string; season: number; rating: number | null }
  | { type: 'startRewatch'; showId: string }
  | { type: 'stopRewatch'; showId: string }
  | { type: 'finishRewatch'; showId: string }
  | { type: 'rewatchBlind'; showId: string; blind: boolean }
  | { type: 'setPrefs'; prefs: Prefs }
  | { type: 'setFocus'; focus: Focus }
  | { type: 'replace'; state: LibraryState }
  | { type: 'import'; items: Matched[]; opts: ImportOptions };

// v3: starts fresh (earlier versions saved sample progress).
const STORAGE_KEY = 'still-watching.library.v3';

const toFront = (list: string[], id: string) => [id, ...list.filter((x) => x !== id)];
const without = (list: string[], id: string) => list.filter((x) => x !== id);

function reducer(state: LibraryState, action: Action): LibraryState {
  switch (action.type) {
    case 'add':
      if (state.shows.includes(action.showId)) return state;
      return { ...state, shows: [...state.shows, action.showId], recent: toFront(state.recent, action.showId) };
    case 'remove':
      return {
        ...state,
        shows: without(state.shows, action.showId),
        recent: without(state.recent, action.showId),
        pinned: state.pinned === action.showId ? undefined : state.pinned,
      };
    case 'setPinned':
      return { ...state, pinned: action.showId };
    case 'rateSeason': {
      const forShow = { ...(state.seasonRatings?.[action.showId] ?? {}) };
      if (action.rating === null) delete forShow[String(action.season)];
      else forShow[String(action.season)] = cleanStored(action.rating);
      return { ...state, seasonRatings: { ...(state.seasonRatings ?? {}), [action.showId]: forShow } };
    }
    case 'startRewatch': {
      if (state.rewatch?.[action.showId]) return state;
      const round = (state.history?.[action.showId]?.length ?? 0) + 2;
      return {
        ...withRewatch(state, action.showId, { round, startedAt: new Date().toISOString(), watched: [], episodeRatings: {}, blind: true }),
        shows: state.shows.includes(action.showId) ? state.shows : [...state.shows, action.showId],
        dropped: without(state.dropped, action.showId),
      };
    }
    case 'stopRewatch':
      return withRewatch(state, action.showId, undefined);
    case 'rewatchBlind': {
      const rw = state.rewatch?.[action.showId];
      return rw ? withRewatch(state, action.showId, { ...rw, blind: action.blind }) : state;
    }
    case 'finishRewatch': {
      const rw = state.rewatch?.[action.showId];
      if (!rw) return state;
      const id = action.showId;
      const past: PastWatch = { round: rw.round - 1, until: new Date().toISOString(), rating: state.ratings[id], episodeRatings: state.episodeRatings[id] };
      const ratings = { ...state.ratings };
      if (rw.rating !== undefined) ratings[id] = rw.rating;
      const prevWatched = state.watched[id] ?? [];
      return {
        ...withRewatch(state, id, undefined),
        ratings,
        episodeRatings: { ...state.episodeRatings, [id]: { ...(state.episodeRatings[id] ?? {}), ...rw.episodeRatings } },
        watched: { ...state.watched, [id]: [...prevWatched, ...rw.watched.filter((k) => !prevWatched.includes(k))] },
        history: { ...(state.history ?? {}), [id]: [...(state.history?.[id] ?? []), past] },
      };
    }
    case 'setPrefs':
      return { ...state, ...action.prefs };
    case 'hideRec': {
      const rest = (state.hiddenRecs ?? []).filter((id) => id !== action.showId);
      return { ...state, hiddenRecs: action.hidden ? [...rest, action.showId] : rest };
    }
    case 'setFocus':
      return { ...state, focus: action.focus };
    case 'mark': {
      const current = state.watched[action.showId] ?? [];
      const added = action.keys.filter((k) => !current.includes(k));
      const rw = state.rewatch?.[action.showId];
      if (rw) {
        const fresh = action.keys.filter((k) => !rw.watched.includes(k));
        if (!fresh.length) return state;
        return {
          ...withRewatch(noteQuiet(state, action.showId), action.showId, { ...rw, watched: [...rw.watched, ...fresh] }),
          diary: action.at ? [...(state.diary ?? []), ...fresh.map((k) => ({ t: action.showId, k, at: action.at!, r: rw.round }))] : state.diary,
          recent: toFront(state.recent, action.showId),
          dropped: without(state.dropped, action.showId),
        };
      }
      if (added.length === 0) return state;
      return {
        ...noteQuiet(state, action.showId),
        // Logging an episode adds the show to Your Shows and un-drops it.
        shows: state.shows.includes(action.showId) ? state.shows : [...state.shows, action.showId],
        watched: { ...state.watched, [action.showId]: [...current, ...added] },
        diary: action.at ? [...(state.diary ?? []), ...added.map((k) => ({ t: action.showId, k, at: action.at! }))] : state.diary,
        recent: toFront(state.recent, action.showId),
        dropped: without(state.dropped, action.showId),
      };
    }
    case 'unmark': {
      const rw = state.rewatch?.[action.showId];
      const round = rw?.round;
      const diary = state.diary?.filter((e) => !action.keys.some((k) => sameWatch(e, action.showId, k, round)));
      if (rw) return { ...withRewatch(state, action.showId, { ...rw, watched: rw.watched.filter((k) => !action.keys.includes(k)) }), diary };
      const current = state.watched[action.showId] ?? [];
      return { ...state, diary, watched: { ...state.watched, [action.showId]: current.filter((k) => !action.keys.includes(k)) } };
    }
    case 'saveSmartList':
      return { ...state, smartLists: [...(state.smartLists ?? []).filter((l) => l.id !== action.list.id), action.list] };
    case 'deleteSmartList':
      return { ...state, smartLists: (state.smartLists ?? []).filter((l) => l.id !== action.id) };
    case 'setWatchDate': {
      const rest = (state.diary ?? []).filter((e) => !sameWatch(e, action.showId, action.key, action.round));
      return { ...state, diary: action.at ? [...rest, { t: action.showId, k: action.key, at: action.at, ...(action.round && action.round > 1 ? { r: action.round } : {}) }] : rest };
    }
    case 'rate': {
      const rw = state.rewatch?.[action.showId];
      if (rw) return withRewatch(state, action.showId, { ...rw, rating: action.rating === null ? undefined : cleanStored(action.rating) });
      const ratings = { ...state.ratings };
      const ratedAt = { ...(state.ratedAt ?? {}) };
      if (action.rating === null) {
        delete ratings[action.showId];
        delete ratedAt[action.showId];
      } else {
        ratings[action.showId] = cleanStored(action.rating);
        ratedAt[action.showId] = new Date().toISOString();
      }
      return { ...(action.rating === null ? state : noteQuiet(state, action.showId)), ratings, ratedAt };
    }
    case 'rateEpisode': {
      const rw = state.rewatch?.[action.showId];
      if (rw) {
        const eps = { ...rw.episodeRatings };
        if (action.rating === null) delete eps[action.key];
        else eps[action.key] = cleanStored(action.rating);
        return withRewatch(state, action.showId, { ...rw, episodeRatings: eps });
      }
      const forShow = { ...(state.episodeRatings[action.showId] ?? {}) };
      if (action.rating === null) delete forShow[action.key];
      else forShow[action.key] = cleanStored(action.rating);
      const epRatedAt = { ...(state.epRatedAt ?? {}) };
      if (action.rating === null) delete epRatedAt[`${action.showId}|${action.key}`];
      else epRatedAt[`${action.showId}|${action.key}`] = new Date().toISOString();
      return { ...state, episodeRatings: { ...state.episodeRatings, [action.showId]: forShow }, epRatedAt };
    }
    case 'drop':
      return {
        ...state,
        dropped: action.dropped ? [...without(state.dropped, action.showId), action.showId] : without(state.dropped, action.showId),
        // A dropped show leaves Home; resuming brings it back.
        shows: action.dropped
          ? state.shows
          : state.shows.includes(action.showId)
            ? state.shows
            : [...state.shows, action.showId],
      };
    case 'createList':
      return { ...state, lists: [...state.lists, action.list] };
    case 'renameList':
      return { ...state, lists: state.lists.map((l) => (l.id === action.listId ? { ...l, name: action.name } : l)) };
    case 'deleteList':
      return { ...state, lists: state.lists.filter((l) => l.id !== action.listId) };
    case 'toggleInList':
      return {
        ...state,
        lists: state.lists.map((l) =>
          l.id !== action.listId
            ? l
            : { ...l, showIds: l.showIds.includes(action.showId) ? without(l.showIds, action.showId) : [...l.showIds, action.showId] },
        ),
      };
    case 'setTop':
      return { ...state, top: [...new Set(action.ids)].slice(0, TOP_MAX) };
    case 'setName':
      return { ...state, name: action.name.trim().slice(0, 40) };
    case 'setBio':
      return { ...state, bio: action.bio.trim().slice(0, 140) };
    case 'setServices':
      return { ...state, services: action.services };
    case 'setAvatar':
      return { ...state, avatar: action.avatar };
    case 'replace':
      return normalize(action.state);
    case 'import':
      return applyImport(state, action.items, action.opts).state;
  }
}

/** Fill in anything missing (older saves, or data from your account). */
export function normalize(saved: Partial<LibraryState>, starter: string[] = []): LibraryState {
  return {
    shows: saved.shows ?? saved.recent ?? starter,
    watched: saved.watched ?? {},
    recent: saved.recent ?? starter,
    ratings: saved.ratings ?? {},
    episodeRatings: saved.episodeRatings ?? {},
    dropped: saved.dropped ?? [],
    lists: saved.lists ?? [],
    top: saved.top ?? [],
    name: saved.name ?? '',
    bio: saved.bio ?? '',
    services: cleanServices(saved.services ?? []),
    avatar: saved.avatar,
    pinned: saved.pinned,
    focus: saved.focus,
    hiddenRecs: saved.hiddenRecs ?? [],
    recAlerts: saved.recAlerts,
    shareRecProgress: saved.shareRecProgress,
    quietUntil: saved.quietUntil,
    quietTitles: saved.quietTitles ?? [],
    rewatch: saved.rewatch ?? {},
    seasonRatings: saved.seasonRatings ?? {},
    askToRate: saved.askToRate,
    history: saved.history ?? {},
    // Every field must be listed here, or it's dropped when the app reopens.
    diary: saved.diary ?? [],
    ratedAt: saved.ratedAt ?? {},
    epRatedAt: saved.epRatedAt ?? {},
    theme: saved.theme,
    background: saved.background,
    smartLists: saved.smartLists ?? [],
  };
}

/** A brand-new library: empty, so new people start by adding their own shows and movies. */
export const starterLibrary = (): LibraryState => normalize({});

function load(): LibraryState {
  if (typeof window === 'undefined') return starterLibrary();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return starterLibrary();
    return normalize(JSON.parse(raw) as Partial<LibraryState>);
  } catch {
    return starterLibrary();
  }
}

export interface LibraryApi {
  shows: string[];
  recent: string[];
  ratings: Record<string, number>;
  dropped: string[];
  lists: CustomList[];
  top: string[];
  name: string;
  bio: string;
  services: Provider[];
  avatar?: AvatarChoice;
  pinned?: string;
  focus?: Focus;
  /** showId → watched episode keys (movies use "movie") */
  watched: Record<string, string[]>;
  episodeRatings: Record<string, Record<string, number>>;
  episodeRating: (showId: string, key: string) => number | undefined;
  has: (showId: string) => boolean;
  isDropped: (showId: string) => boolean;
  watchedSet: (showId: string) => ReadonlySet<string>;
  addShow: (showId: string) => void;
  removeShow: (showId: string) => void;
  /** quiet: back-filling what you've already seen (no feed posts, no rating prompt). */
  /** Marks watched. One episode/movie gets today's date; several at once are catch-up and stay undated (pass `at` to override). */
  markWatched: (showId: string, key: string | string[], opts?: { quiet?: boolean; at?: string | null }) => void;
  /** When you watched it (first time, or the given rewatch round). */
  watchDate: (showId: string, key: string, round?: number) => string | undefined;
  /** Change or clear when you watched it. */
  setWatchDate: (showId: string, key: string, at: string | null, round?: number) => void;
  unmarkWatched: (showId: string, key: string | string[]) => void;
  rate: (showId: string, rating: number | null) => void;
  rateEpisode: (showId: string, key: string, rating: number | null) => void;
  setDropped: (showId: string, dropped: boolean) => void;
  /** Pin a show to the top of Home (or pass nothing to unpin). */
  setPinned: (showId?: string) => void;
  /** Hide (or un-hide) a friend's suggestion from Home. */
  hideRec: (showId: string, hidden?: boolean) => void;
  hiddenRecs: string[];
  setPrefs: (prefs: Prefs) => void;
  rateSeason: (showId: string, season: number, rating: number | null) => void;
  seasonRating: (showId: string, season: number) => number | undefined;
  /** The rewatch in progress for a title, if any. */
  rewatchOf: (id: string) => Rewatch | undefined;
  startRewatch: (id: string) => void;
  stopRewatch: (id: string) => void;
  finishRewatch: (id: string) => void;
  setRewatchBlind: (id: string, blind: boolean) => void;
  /** Earlier watches' ratings, oldest first. */
  historyOf: (id: string) => PastWatch[];
  /** Every dated watch. */
  diary: DiaryEntry[];
  /** When titles / episodes ("showId|s1e3") were rated. */
  ratedAt: Record<string, string>;
  epRatedAt: Record<string, string>;
  /** Titles you've rewatched or are rewatching. */
  rewatchedIds: string[];
  theme?: string;
  background?: string;
  smartLists: SmartList[];
  saveSmartList: (list: SmartList) => void;
  deleteSmartList: (id: string) => void;
  /** Bring in matched titles from another app, quietly. Returns what it did. */
  importTitles: (items: Matched[], opts: ImportOptions, preview?: boolean) => ImportResult;
  /** Mostly shows, mostly movies, or both. */
  setFocus: (focus: Focus) => void;
  createList: (name: string, firstShowId?: string) => string;
  renameList: (listId: string, name: string) => void;
  deleteList: (listId: string) => void;
  toggleInList: (listId: string, showId: string) => void;
  setTop: (ids: string[]) => void;
  setName: (name: string) => void;
  setBio: (bio: string) => void;
  setServices: (services: Provider[]) => void;
  setAvatar: (avatar?: AvatarChoice) => void;
  /** Everything, for syncing to your account. */
  data: LibraryState;
  /** Swap in a whole library (from your account, or a fresh one on sign-out). */
  replaceAll: (state: LibraryState) => void;
  /** Hear about ratings and watched episodes as you log them. Returns an unsubscribe function. */
  subscribe: (fn: (e: LibraryEvent) => void) => () => void;
}

const LibraryContext = createContext<LibraryApi | null>(null);
const asList = (k: string | string[]) => (Array.isArray(k) ? k : [k]);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const listeners = useRef(new Set<(e: LibraryEvent) => void>());
  const current = useRef(state);
  current.current = state;
  const emit = (e: LibraryEvent) => listeners.current.forEach((fn) => fn(e));

  useEffect(() => {
    try {
      safeSet(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [state]);

  const sets = useMemo(() => {
    const out: Record<string, ReadonlySet<string>> = {};
    for (const [id, keys] of Object.entries(state.watched)) out[id] = new Set(keys);
    // During a rewatch, progress is the rewatch's own (fresh) progress.
    for (const [id, rw] of Object.entries(state.rewatch ?? {})) out[id] = new Set(rw.watched);
    return out;
  }, [state.watched, state.rewatch]);

  // During a rewatch, your rating is the fresh one; the old one is hidden in blind mode.
  const shown = useMemo(() => {
    const rws = Object.entries(state.rewatch ?? {});
    if (!rws.length) return { ratings: state.ratings, episodeRatings: state.episodeRatings };
    const ratings = { ...state.ratings };
    const episodeRatings = { ...state.episodeRatings };
    for (const [id, rw] of rws) {
      const r = rw.rating ?? (rw.blind ? undefined : state.ratings[id]);
      if (r === undefined) delete ratings[id];
      else ratings[id] = r;
      episodeRatings[id] = { ...(rw.blind ? {} : state.episodeRatings[id] ?? {}), ...rw.episodeRatings };
    }
    return { ratings, episodeRatings };
  }, [state.ratings, state.episodeRatings, state.rewatch]);

  const actions = useMemo(
    () => ({
      addShow: (showId: string) => {
        const was = current.current.shows.includes(showId);
        dispatch({ type: 'add', showId });
        if (!was) emit({ type: 'listed', showId, added: true });
      },
      removeShow: (showId: string) => {
        dispatch({ type: 'remove', showId });
        emit({ type: 'listed', showId, added: false });
      },
      markWatched: (showId: string, key: string | string[], opts?: { quiet?: boolean; at?: string | null }) => {
        const before = current.current.rewatch?.[showId]?.watched ?? current.current.watched[showId] ?? [];
        const keys = asList(key);
        const at = opts?.at !== undefined ? opts.at : keys.length === 1 ? new Date().toISOString() : null;
        dispatch({ type: 'mark', showId, keys, at });
        emit({ type: 'mark', showId, keys: asList(key), before, rewatch: Boolean(current.current.rewatch?.[showId]), quiet: opts?.quiet });
      },
      unmarkWatched: (showId: string, key: string | string[]) => dispatch({ type: 'unmark', showId, keys: asList(key) }),
      saveSmartList: (list: SmartList) => dispatch({ type: 'saveSmartList', list }),
      deleteSmartList: (id: string) => dispatch({ type: 'deleteSmartList', id }),
      importTitles: (items: Matched[], opts: ImportOptions, preview?: boolean) => {
        // Counted on the current library; the reducer does the same work, so the numbers match.
        const { result } = applyImport(current.current, items, opts);
        if (preview) return result;
        dispatch({ type: 'import', items, opts });
        return result;
      },
      setWatchDate: (showId: string, key: string, at: string | null, round?: number) => dispatch({ type: 'setWatchDate', showId, key, at, round }),
      rate: (showId: string, rating: number | null) => {
        const rewatch = Boolean(current.current.rewatch?.[showId]);
        dispatch({ type: 'rate', showId, rating });
        emit({ type: 'rate', showId, rating, rewatch });
      },
      rateEpisode: (showId: string, key: string, rating: number | null) => dispatch({ type: 'rateEpisode', showId, key, rating }),
      setDropped: (showId: string, dropped: boolean) => dispatch({ type: 'drop', showId, dropped }),
      setPinned: (showId?: string) => dispatch({ type: 'setPinned', showId }),
      hideRec: (showId: string, hidden = true) => dispatch({ type: 'hideRec', showId, hidden }),
      setPrefs: (prefs: Prefs) => dispatch({ type: 'setPrefs', prefs }),
      startRewatch: (id: string) => dispatch({ type: 'startRewatch', showId: id }),
      rateSeason: (showId: string, season: number, rating: number | null) => dispatch({ type: 'rateSeason', showId, season, rating }),
      stopRewatch: (id: string) => dispatch({ type: 'stopRewatch', showId: id }),
      setRewatchBlind: (id: string, blind: boolean) => dispatch({ type: 'rewatchBlind', showId: id, blind }),
      finishRewatch: (id: string) => {
        const s = current.current;
        const rw = s.rewatch?.[id];
        if (!rw) return;
        dispatch({ type: 'finishRewatch', showId: id });
        emit({ type: 'rewatched', showId: id, before: s.ratings[id], after: rw.rating });
      },
      setFocus: (focus: Focus) => dispatch({ type: 'setFocus', focus }),
      createList: (name: string, firstShowId?: string) => {
        const id = `l-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        dispatch({ type: 'createList', list: { id, name: name.trim() || 'Untitled list', showIds: firstShowId ? [firstShowId] : [], createdAt: Date.now() } });
        if (firstShowId) emit({ type: 'listed', showId: firstShowId, listName: name.trim() || 'Untitled list', added: true });
        return id;
      },
      renameList: (listId: string, name: string) => dispatch({ type: 'renameList', listId, name: name.trim() || 'Untitled list' }),
      deleteList: (listId: string) => dispatch({ type: 'deleteList', listId }),
      toggleInList: (listId: string, showId: string) => {
        const list = current.current.lists.find((l) => l.id === listId);
        dispatch({ type: 'toggleInList', listId, showId });
        if (list) emit({ type: 'listed', showId, listName: list.name, added: !list.showIds.includes(showId) });
      },
      setTop: (ids: string[]) => {
        const before = current.current.top;
        dispatch({ type: 'setTop', ids });
        for (const id of ids.slice(0, TOP_MAX)) if (!before.includes(id)) emit({ type: 'listed', showId: id, top: true, added: true });
        for (const id of before) if (!ids.includes(id)) emit({ type: 'listed', showId: id, top: true, added: false });
      },
      setName: (name: string) => dispatch({ type: 'setName', name }),
      setBio: (bio: string) => dispatch({ type: 'setBio', bio }),
      setServices: (services: Provider[]) => dispatch({ type: 'setServices', services }),
      setAvatar: (avatar?: AvatarChoice) => dispatch({ type: 'setAvatar', avatar }),
      replaceAll: (s: LibraryState) => dispatch({ type: 'replace', state: s }),
      subscribe: (fn: (e: LibraryEvent) => void) => {
        listeners.current.add(fn);
        return () => void listeners.current.delete(fn);
      },
    }),
    [],
  );

  const has = useCallback((id: string) => state.shows.includes(id), [state.shows]);

  const api = useMemo<LibraryApi>(
    () => ({
      shows: state.shows,
      recent: state.recent,
      ratings: shown.ratings,
      dropped: state.dropped,
      lists: state.lists,
      top: state.top,
      name: state.name,
      bio: state.bio,
      services: state.services,
      avatar: state.avatar,
      pinned: state.pinned,
      focus: state.focus,
      hiddenRecs: state.hiddenRecs ?? [],
      data: state,
      watched: state.watched,
      episodeRatings: shown.episodeRatings,
      episodeRating: (showId, key) => shown.episodeRatings[showId]?.[key],
      rewatchOf: (id) => state.rewatch?.[id],
      watchDate: (showId, key, round) => state.diary?.find((e) => sameWatch(e, showId, key, round))?.at,
      seasonRating: (showId, season) => state.seasonRatings?.[showId]?.[String(season)],
      historyOf: (id) => state.history?.[id] ?? [],
      diary: state.diary ?? [],
      ratedAt: state.ratedAt ?? {},
      epRatedAt: state.epRatedAt ?? {},
      rewatchedIds: [...new Set([...Object.keys(state.history ?? {}), ...Object.keys(state.rewatch ?? {})])],
      theme: state.theme,
      background: state.background,
      smartLists: state.smartLists ?? [],
      has,
      isDropped: (id) => state.dropped.includes(id),
      watchedSet: (id) => sets[id] ?? new Set(),
      ...actions,
    }),
    [state, sets, shown, has, actions],
  );

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>');
  return ctx;
}
