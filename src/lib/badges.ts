/**
 * Badges you earn from what you log. Most have four tiers (Bronze → Silver → Gold → Platinum),
 * each with a higher goal. Worked out from your library: only "which ones you've seen" is stored.
 */
import type { LibraryApi } from '../state/library';
import { TOP_MAX } from '../state/library';
import type { ProfileStats } from './stats';

export type BadgeGlyph = 'play' | 'stack' | 'clock' | 'flag' | 'film' | 'star' | 'quote' | 'list' | 'crown' | 'compass' | 'door';

export const TIERS = ['Bronze', 'Silver', 'Gold', 'Platinum'] as const;
export type TierName = (typeof TIERS)[number];

export interface Badge {
  id: string;
  name: string;
  glyph: BadgeGlyph;
  /** One goal per tier, lowest first. One-off badges have a single goal. */
  goals: number[];
  /** "Watch {n} episodes" */
  how: string;
  progress: (s: ProfileStats, lib: LibraryApi) => number;
}

const episodeRatings = (lib: LibraryApi) => Object.values(lib.episodeRatings).reduce((n, r) => n + Object.keys(r).length, 0);

export const badges: Badge[] = [
  { id: 'episodes', name: 'Marathoner', glyph: 'stack', goals: [25, 100, 500, 1000], how: 'Watch {n} episodes', progress: (s) => s.episodes },
  { id: 'hours', name: 'Screen Time', glyph: 'clock', goals: [10, 100, 500, 1000], how: 'Watch {n} hours', progress: (s) => Math.floor(s.minutes / 60) },
  { id: 'finished', name: 'Finisher', glyph: 'flag', goals: [1, 5, 25, 50], how: 'Finish {n} shows to the very end', progress: (s) => s.showsFinished },
  { id: 'movies', name: 'Movie Buff', glyph: 'film', goals: [5, 25, 100, 250], how: 'Watch {n} movies', progress: (s) => s.movies },
  { id: 'rated', name: 'Critic', glyph: 'star', goals: [5, 25, 100, 250], how: 'Rate {n} shows or movies', progress: (s) => s.ratingTotal },
  { id: 'ep-rated', name: 'Episode Critic', glyph: 'quote', goals: [10, 50, 200, 500], how: 'Rate {n} episodes', progress: (_s, lib) => episodeRatings(lib) },
  { id: 'genres', name: 'Genre Hopper', glyph: 'compass', goals: [4, 8, 12, 16], how: 'Watch something in {n} different genres', progress: (s) => s.genreTotal },
  { id: 'lists', name: 'Curator', glyph: 'list', goals: [1, 3, 10, 25], how: 'Make {n} lists of your own', progress: (_s, lib) => lib.lists.length },
  { id: 'first-ep', name: 'Pressed Play', glyph: 'play', goals: [1], how: 'Log your first episode', progress: (s) => s.episodes },
  { id: 'top-10', name: 'All-Timers', glyph: 'crown', goals: [TOP_MAX], how: 'Fill your Top 10', progress: (_s, lib) => lib.top.length },
  { id: 'dropped', name: 'Life’s Too Short', glyph: 'door', goals: [1], how: 'Drop a show you’re not enjoying', progress: (_s, lib) => lib.dropped.length },
];

export const howTo = (badge: Badge, goal: number) => badge.how.replace('{n}', goal.toLocaleString());

export interface BadgeState {
  badge: Badge;
  value: number;
  /** Tiers earned: 0 = none yet, 1 = Bronze … 4 = Platinum. One-off badges are 0 or 1. */
  level: number;
  /** The goal you're working toward, or undefined once maxed. */
  nextGoal?: number;
  /** Progress toward the next goal, 0–1 (1 when maxed). */
  toNext: number;
  maxed: boolean;
}

export const isTiered = (b: Badge) => b.goals.length > 1;

/** "Gold", or "Earned" for one-off badges, or undefined if not earned yet. */
export const tierLabel = (s: BadgeState) => (s.level === 0 ? undefined : isTiered(s.badge) ? TIERS[s.level - 1] : 'Earned');

/** CSS class for the color: tier-1 … tier-4. One-off badges use the app's accent. */
export const tierClass = (s: Pick<BadgeState, 'badge' | 'level'>, level = s.level) =>
  level === 0 ? '' : isTiered(s.badge) ? `tier-${level}` : 'tier-one';

export function badgeStates(s: ProfileStats, lib: LibraryApi): BadgeState[] {
  return badges.map((badge) => {
    const value = badge.progress(s, lib);
    const level = badge.goals.filter((g) => value >= g).length;
    const maxed = level === badge.goals.length;
    const nextGoal = maxed ? undefined : badge.goals[level];
    const prevGoal = level === 0 ? 0 : badge.goals[level - 1];
    const toNext = maxed ? 1 : Math.max(0, Math.min(1, (value - prevGoal) / (nextGoal! - prevGoal)));
    return { badge, value, level, nextGoal, toNext, maxed };
  });
}

/** Ids for every tier earned, e.g. "movies:2", to spot new unlocks. */
export const earnedKeys = (states: BadgeState[]) => states.flatMap((s) => Array.from({ length: s.level }, (_, i) => `${s.badge.id}:${i + 1}`));
