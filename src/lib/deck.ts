/**
 * Flick Pick decks: the ~20 cards everyone swipes through, built from the answers to the setup
 * questions. Titles on the group's watchlists and shared lists come first (they're things you
 * already wanted to see), then popular titles that fit the mood fill the rest.
 */
import { MOVIE_KEY, type Kind, type Show } from '../data/types';
import { parseTitleId, showIdFor } from '../state/catalog';
import type { LibraryState } from '../state/library';
import { discoverFor, genresFor, watchableAtHome, type SearchResult } from './tmdb';

export type PickKind = Kind | 'both';
export type Mood = 'funny' | 'feelgood' | 'thrilling' | 'mindbending' | 'scary' | 'romantic' | 'epic' | 'cozy' | 'true';

export interface PickSettings {
  kind: PickKind;
  moods: Mood[];
  rewatch: boolean;
  short: boolean;
  /** Title and poster for each card, so everyone sees them right away (before full details load). */
  cards?: Record<string, { t?: string; p?: string }>;
}

export const moods: { id: Mood; label: string; emoji: string; genres: { movie: string[]; tv: string[] } }[] = [
  { id: 'funny', label: 'Funny', emoji: '😂', genres: { movie: ['Comedy'], tv: ['Comedy'] } },
  { id: 'feelgood', label: 'Feel-good', emoji: '☀️', genres: { movie: ['Comedy', 'Family', 'Romance', 'Music'], tv: ['Comedy', 'Family', 'Reality'] } },
  { id: 'thrilling', label: 'Thrilling', emoji: '⚡', genres: { movie: ['Thriller', 'Action', 'Crime'], tv: ['Action & Adventure', 'Crime', 'Mystery'] } },
  { id: 'mindbending', label: 'Mind-bending', emoji: '🌀', genres: { movie: ['Science Fiction', 'Mystery', 'Fantasy'], tv: ['Sci-Fi & Fantasy', 'Mystery'] } },
  { id: 'scary', label: 'Scary', emoji: '👻', genres: { movie: ['Horror'], tv: ['Mystery', 'Sci-Fi & Fantasy'] } },
  { id: 'romantic', label: 'Romantic', emoji: '💘', genres: { movie: ['Romance'], tv: ['Drama', 'Soap'] } },
  { id: 'epic', label: 'Epic', emoji: '🏔️', genres: { movie: ['Adventure', 'Fantasy', 'War', 'History'], tv: ['Action & Adventure', 'War & Politics', 'Sci-Fi & Fantasy'] } },
  { id: 'cozy', label: 'Cozy', emoji: '🛋️', genres: { movie: ['Animation', 'Family', 'Comedy'], tv: ['Animation', 'Family', 'Comedy'] } },
  { id: 'true', label: 'True story', emoji: '📰', genres: { movie: ['Documentary', 'History'], tv: ['Documentary'] } },
];

const moodGenres = (ms: Mood[], kind: Kind) => [...new Set(moods.filter((m) => ms.includes(m.id)).flatMap((m) => m.genres[kind]))];

/** "Funny + Cozy · Something new · Short" */
export function describeSettings(s: PickSettings) {
  const what = s.kind === 'both' ? 'Movies & shows' : s.kind === 'movie' ? 'Movies' : 'Shows';
  const mood = s.moods.length ? moods.filter((m) => s.moods.includes(m.id)).map((m) => m.label).join(' + ') : 'Any mood';
  return [what, mood, s.rewatch ? 'Rewatches welcome' : 'Something new', s.short ? 'Short' : undefined].filter(Boolean).join(' · ');
}

const seenBy = (lib: LibraryState, id: string) => {
  const w = lib.watched[id] ?? [];
  return id.startsWith('movie-') ? w.includes(MOVIE_KEY) : w.length > 0;
};

/** Does a loaded title fit the mood and time answers? Unloaded titles get the benefit of the doubt. */
function fits(show: Show | undefined, s: PickSettings) {
  if (!show?.loaded) return true;
  if (s.moods.length) {
    const want = moodGenres(s.moods, show.kind);
    if (!show.genres.some((g) => want.includes(g))) return false;
  }
  if (s.short) {
    const min = show.kind === 'movie' ? show.runtimeMin : show.episodes[0]?.runtimeMin;
    if (min && min > (show.kind === 'movie' ? 105 : 35)) return false;
  }
  return true;
}

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export interface DeckInput {
  settings: PickSettings;
  /** Everyone in the pick, you included. */
  libraries: LibraryState[];
  /** Titles on shared lists that everyone in the pick is on. */
  sharedTitles: string[];
  get: (id: string) => Show | undefined;
  /** Popular titles to show for a SearchResult: hand them to the catalog so posters load. */
  seed?: (r: SearchResult) => void;
}

/** Watchable at home now? Uses what's already loaded when it can, otherwise asks TMDB. */
async function atHome(id: string, show: Show | undefined): Promise<boolean> {
  const today = new Date().toISOString().slice(0, 10);
  if (show?.loaded) {
    if (show.kind === 'tv') return show.episodes.some((e) => e.airDate && e.airDate <= today);
    const w = show.watch;
    if (w) return Boolean(w.stream.length || w.free.length || w.rent.length || w.buy.length);
  }
  const p = parseTitleId(id);
  return p ? watchableAtHome(p.kind, p.tmdbId) : true;
}

export async function buildDeck({ settings: s, libraries, sharedTitles, get, seed }: DeckInput, size = 20): Promise<string[]> {
  const kinds: Kind[] = s.kind === 'both' ? ['movie', 'tv'] : [s.kind];
  const okKind = (id: string) => kinds.includes(id.startsWith('movie-') ? 'movie' : 'tv');
  const seenByAll = (id: string) => libraries.length > 0 && libraries.every((l) => seenBy(l, id));
  const lovedBySomeone = (id: string) => libraries.some((l) => (l.ratings[id] ?? 0) >= 8);
  const allowed = (id: string) => okKind(id) && (s.rewatch ? !seenByAll(id) || lovedBySomeone(id) : !libraries.some((l) => seenBy(l, id)));

  // 1. Things you already want to watch: on watchlists (added, not started) and shared lists. More people = higher.
  const saves = new Map<string, number>();
  const bump = (id: string, n = 1) => saves.set(id, (saves.get(id) ?? 0) + n);
  for (const l of libraries) for (const id of l.shows) if (!(l.watched[id]?.length) && !l.dropped.includes(id)) bump(id);
  for (const id of sharedTitles) bump(id, 2);
  if (s.rewatch) for (const l of libraries) for (const [id, r] of Object.entries(l.ratings)) if (r >= 8) bump(id);
  const ranked = shuffle([...saves.keys()].filter((id) => allowed(id) && fits(get(id), s)))
    .sort((a, b) => (saves.get(b) ?? 0) - (saves.get(a) ?? 0))
    .slice(0, size * 2);
  // Skip anything you can't watch at home yet (still in theaters, or not out).
  const home = await Promise.all(ranked.map((id) => atHome(id, get(id))));
  const fromLists = ranked.filter((_, i) => home[i]).slice(0, Math.ceil(size * 0.6));

  // 2. Fill with popular titles that fit the mood (and time), skipping what doesn't fit the rewatch answer.
  const deck = [...fromLists];
  const perKind = await Promise.all(
    kinds.map(async (k) => {
      const all = s.moods.length ? await genresFor(k).catch(() => []) : [];
      const want = moodGenres(s.moods, k);
      const ids = all.filter((g) => want.includes(g.name)).map((g) => g.id);
      const maxRuntime = s.short ? (k === 'movie' ? 105 : 35) : undefined;
      const pages = await Promise.all([1, 2].map((page) => discoverFor(k, { genreIds: ids, maxRuntime, page }).catch(() => [] as SearchResult[])));
      return shuffle(pages.flat().slice(0, 40));
    }),
  );
  // Alternate movie / show when picking both.
  for (let i = 0; deck.length < size && perKind.some((l) => i < l.length); i++) {
    for (const list of perKind) {
      const r = list[i];
      if (!r || deck.length >= size) continue;
      const id = showIdFor(r.tmdbId, r.kind);
      if (deck.includes(id) || !allowed(id)) continue;
      seed?.(r);
      deck.push(id);
    }
  }
  // Mix list picks in with the rest so the best ones aren't all up front.
  return shuffle(deck);
}
