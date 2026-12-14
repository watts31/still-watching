/**
 * Smart lists and filters (Premium): rules that pick titles from your library and keep the list
 * up to date by themselves. The same rules power the Filter button on any list.
 */
import { MOVIE_KEY, type Show } from '../data/types';
import type { LibraryApi } from '../state/library';
import { toStars } from './rating';
import { isMine } from './services';
import { shortGenre } from './stats';
import { statusOf } from './status';

export type Status = 'want' | 'watching' | 'finished' | 'dropped';
export type SortBy = 'recent' | 'mine' | 'public' | 'newest' | 'oldest' | 'title' | 'shortest';

export interface Rules {
  kind?: 'tv' | 'movie';
  status?: Status[];
  /** Any of these genres. */
  genres?: string[];
  /** Your rating at least (stars), or only titles you haven't rated. */
  mine?: number | 'unrated';
  /** Everyone's rating at least (stars). */
  everyone?: number;
  /** Movie length / show episode length at most (minutes). */
  maxMinutes?: number;
  yearFrom?: number;
  yearTo?: number;
  /** Streaming on one of your services. */
  onServices?: boolean;
  sort?: SortBy;
}

export interface SmartList {
  id: string;
  name: string;
  rules: Rules;
  createdAt: number;
}

export const STATUS_NAMES: Record<Status, string> = { want: 'Want to watch', watching: 'Watching', finished: 'Watched', dropped: 'Dropped' };
export const SORT_NAMES: Record<SortBy, string> = {
  recent: 'Recent',
  mine: 'Your rating',
  public: 'Everyone’s rating',
  newest: 'Newest',
  oldest: 'Oldest',
  title: 'A–Z',
  shortest: 'Shortest',
};

/** Ready-made smart lists: one tap fills in the rules. */
export const PRESETS: { name: string; rules: Rules }[] = [
  { name: 'Ready on My Services', rules: { status: ['want'], onServices: true, sort: 'public' } },
  { name: 'Quick Movie Night', rules: { kind: 'movie', status: ['want'], maxMinutes: 100, sort: 'shortest' } },
  { name: 'Watched, Not Rated', rules: { status: ['finished'], mine: 'unrated', sort: 'recent' } },
  { name: 'My 5-Star Club', rules: { mine: 4.5, sort: 'mine' } },
  { name: 'Acclaimed, Not Started', rules: { status: ['want'], everyone: 4, sort: 'public' } },
  { name: 'Classics to Catch Up On', rules: { status: ['want'], yearTo: 1999, sort: 'oldest' } },
];

/** Everything in your library: following, watched, rated, dropped or on a list. */
export function libraryIds(lib: LibraryApi): string[] {
  return [
    ...new Set([
      ...lib.recent,
      ...lib.shows,
      ...Object.keys(lib.watched).filter((id) => lib.watched[id].length),
      ...Object.keys(lib.ratings),
      ...lib.dropped,
      ...lib.lists.flatMap((l) => l.showIds),
    ]),
  ];
}

const kindOf = (id: string) => (id.startsWith('movie-') ? 'movie' : 'tv');

/** A show's typical episode length, or a movie's runtime. */
export function lengthOf(s: Show | undefined): number | undefined {
  if (!s) return undefined;
  if (s.kind === 'movie') return s.runtimeMin || undefined;
  const r = s.episodes.map((e) => e.runtimeMin).filter(Boolean).sort((a, b) => a - b);
  return r.length ? r[Math.floor(r.length / 2)] : undefined;
}

export function statusIn(lib: LibraryApi, s: Show | undefined, id: string): Status {
  const st = statusOf(s, lib.watchedSet(id), lib.isDropped(id), kindOf(id));
  if (id.startsWith('movie-')) return lib.watchedSet(id).has(MOVIE_KEY) ? 'finished' : 'want';
  return st as Status;
}

/** Which of `ids` match, in the rules' order. */
export function applyRules(ids: string[], rules: Rules, lib: LibraryApi, get: (id: string) => Show | undefined): string[] {
  const out = ids.filter((id) => {
    const s = get(id);
    if (rules.kind && kindOf(id) !== rules.kind) return false;
    if (rules.status?.length && !rules.status.includes(statusIn(lib, s, id))) return false;
    if (rules.genres?.length) {
      const g = new Set((s?.genres ?? []).map(shortGenre));
      if (!rules.genres.some((x) => g.has(x))) return false;
    }
    const mine = lib.ratings[id];
    if (rules.mine === 'unrated' && mine !== undefined) return false;
    if (typeof rules.mine === 'number' && (mine === undefined || toStars(mine) < rules.mine)) return false;
    if (rules.everyone !== undefined && (!s?.rating || s.rating / 2 < rules.everyone)) return false;
    if (rules.maxMinutes !== undefined) {
      const len = lengthOf(s);
      if (len === undefined || len > rules.maxMinutes) return false;
    }
    if (rules.yearFrom !== undefined && (!s?.year || s.year < rules.yearFrom)) return false;
    if (rules.yearTo !== undefined && (!s?.year || s.year > rules.yearTo)) return false;
    if (rules.onServices && !(s?.watch?.stream ?? []).some((p) => isMine(p, lib.services))) return false;
    return true;
  });
  const recent = new Map(lib.recent.map((id, i) => [id, i]));
  const by: Record<SortBy, (a: string, b: string) => number> = {
    recent: (a, b) => (recent.get(a) ?? 1e9) - (recent.get(b) ?? 1e9),
    mine: (a, b) => (lib.ratings[b] ?? 0) - (lib.ratings[a] ?? 0),
    public: (a, b) => (get(b)?.rating ?? 0) - (get(a)?.rating ?? 0),
    newest: (a, b) => (get(b)?.year ?? 0) - (get(a)?.year ?? 0),
    oldest: (a, b) => (get(a)?.year ?? 9999) - (get(b)?.year ?? 9999),
    title: (a, b) => (get(a)?.title ?? '').localeCompare(get(b)?.title ?? ''),
    shortest: (a, b) => (lengthOf(get(a)) ?? 9999) - (lengthOf(get(b)) ?? 9999),
  };
  return rules.sort ? out.sort(by[rules.sort]) : out;
}

/** How many rules are set (for "3 filters"). */
export const ruleCount = (r: Rules) =>
  [r.kind, r.status?.length, r.genres?.length, r.mine, r.everyone, r.maxMinutes, r.yearFrom ?? r.yearTo, r.onServices].filter((x) => x !== undefined && x !== false && x !== 0).length;

/** One readable line, e.g. "Movies · Want to watch · Under 100 min · On your services". */
export function describeRules(r: Rules): string {
  const parts: string[] = [];
  if (r.kind) parts.push(r.kind === 'tv' ? 'Shows' : 'Movies');
  if (r.status?.length) parts.push(r.status.map((s) => STATUS_NAMES[s]).join(' or '));
  if (r.genres?.length) parts.push(r.genres.join(' or '));
  if (r.mine === 'unrated') parts.push('Not rated yet');
  else if (r.mine) parts.push(`You rated ★${r.mine}+`);
  if (r.everyone) parts.push(`Everyone ★${r.everyone}+`);
  if (r.maxMinutes) parts.push(`Under ${r.maxMinutes} min`);
  if (r.yearFrom && r.yearTo) parts.push(`${r.yearFrom}–${r.yearTo}`);
  else if (r.yearTo) parts.push(`Before ${r.yearTo + 1}`);
  else if (r.yearFrom) parts.push(`${r.yearFrom} or later`);
  if (r.onServices) parts.push('On your services');
  return parts.join(' · ') || 'Everything in your library';
}
