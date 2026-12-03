import type { Episode, Show } from '../data/types';
import { episodeKey } from '../data/types';

export const hasAired = (ep: Episode, now = Date.now()) => Date.parse(ep.airDate) <= now;

/** The next episode you can watch: the first aired one you haven't logged. */
export function nextEpisode(show: Show, watched: ReadonlySet<string>, now = Date.now()): Episode | null {
  return show.episodes.find((ep) => !watched.has(episodeKey(ep)) && hasAired(ep, now)) ?? null;
}

/** The next episode that hasn't aired yet, for "New episode Friday". */
export function nextUpcoming(show: Show, now = Date.now()): Episode | null {
  return show.episodes.find((ep) => !hasAired(ep, now)) ?? null;
}

/** Position of an episode inside its season, e.g. 5 of 10. */
export function seasonPosition(show: Show, ep: Episode) {
  const inSeason = show.episodes.filter((e) => e.season === ep.season);
  return { index: ep.number, total: inSeason.length };
}

/** Share of the show's aired episodes you've watched, 0–1. */
export function showProgress(show: Show, watched: ReadonlySet<string>, now = Date.now()) {
  const aired = show.episodes.filter((ep) => hasAired(ep, now));
  if (aired.length === 0) return 0;
  return aired.filter((ep) => watched.has(episodeKey(ep))).length / aired.length;
}

/** "S2 · E5" */
export const epLabel = (ep: Pick<Episode, 'season' | 'number'>) => `S${ep.season} · E${ep.number}`;

/** "Friday", "Tomorrow", "Dec 14" */
export function airDayLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const days = Math.round((d.setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return new Date(iso).toLocaleDateString('en-US', { weekday: 'long' });
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "2h", "1d" */
export const ago = (hours: number) => (hours < 24 ? `${Math.max(1, Math.round(hours))}h` : `${Math.round(hours / 24)}d`);
