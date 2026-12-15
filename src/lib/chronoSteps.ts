/**
 * What a Chrono Collection step covers, and how far you are through it.
 * Movies are one watch. Shows, seasons and episodes are the episodes that have aired.
 */
import type { ChronoStep } from '../data/chrono';
import { MOVIE_KEY, episodeKey, type Show } from '../data/types';
import { hasAired } from './progress';

export interface StepState {
  /** Watch keys this step covers (aired only). Empty while a show is still loading. */
  keys: string[];
  /** How many of those you've watched. */
  seen: number;
  done: boolean;
  /** Show details haven't arrived yet. */
  loading: boolean;
  /** Nothing in this step has aired yet. */
  upcoming: boolean;
  /** Minutes for the whole step, and for what's left. */
  minutes: number;
  minutesLeft: number;
  /** "Season 2", "S1 · E5 · The Name", or "" for a movie or whole show. */
  part: string;
  isTv: boolean;
}

export function stepState(step: ChronoStep, title: Show | undefined, watched: ReadonlySet<string>, now = Date.now()): StepState {
  const isTv = step.id.startsWith('tv-');
  if (!isTv) {
    const done = watched.has(MOVIE_KEY);
    const min = title?.runtimeMin ?? 0;
    return { keys: [MOVIE_KEY], seen: done ? 1 : 0, done, loading: false, upcoming: false, minutes: min, minutesLeft: done ? 0 : min, part: '', isTv };
  }
  const eps = (title?.episodes ?? []).filter((e) => (step.season == null || e.season === step.season) && (step.episode == null || e.number === step.episode));
  const one = step.episode != null ? eps[0] : undefined;
  const part = step.episode != null ? `S${step.season} · E${step.episode}${one?.title ? ` · ${one.title}` : ''}` : step.season != null ? `Season ${step.season}` : '';
  const loading = !title?.loaded || !eps.length;
  const aired = eps.filter((e) => hasAired(e, now));
  const keys = aired.map(episodeKey);
  const seen = keys.filter((k) => watched.has(k)).length;
  const left = aired.filter((e) => !watched.has(episodeKey(e)));
  return {
    keys,
    seen,
    done: keys.length > 0 && seen === keys.length,
    loading,
    upcoming: !loading && !aired.length,
    minutes: aired.reduce((m, e) => m + (e.runtimeMin || 0), 0),
    minutesLeft: left.reduce((m, e) => m + (e.runtimeMin || 0), 0),
    part,
    isTv,
  };
}

/** "11 films", "9 films · 6 TV", for the collection's subtitle. */
export function countLabel(steps: ChronoStep[]) {
  const films = steps.filter((s) => !s.id.startsWith('tv-')).length;
  const tv = steps.length - films;
  if (!tv) return `${films} film${films === 1 ? '' : 's'}`;
  if (!films) return `${tv} part${tv === 1 ? '' : 's'}`;
  return `${films} film${films === 1 ? '' : 's'} · ${tv} TV`;
}
