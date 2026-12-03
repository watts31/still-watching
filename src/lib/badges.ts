/** Badges you earn from what you log. Worked out from your library, so nothing extra is stored but which ones you've seen. */
import type { LibraryApi } from '../state/library';
import { TOP_MAX } from '../state/library';
import type { ProfileStats } from './stats';

export type BadgeGlyph = 'play' | 'stack' | 'clock' | 'flag' | 'trophy' | 'film' | 'reel' | 'star' | 'quote' | 'list' | 'crown' | 'compass' | 'door';

export interface Badge {
  id: string;
  name: string;
  /** How to earn it. */
  how: string;
  glyph: BadgeGlyph;
  target: number;
  progress: (s: ProfileStats, lib: LibraryApi) => number;
}

const episodeRatings = (lib: LibraryApi) => Object.values(lib.episodeRatings).reduce((n, r) => n + Object.keys(r).length, 0);

export const badges: Badge[] = [
  { id: 'first-ep', name: 'Pressed Play', how: 'Log your first episode', glyph: 'play', target: 1, progress: (s) => s.episodes },
  { id: 'eps-100', name: 'Marathoner', how: 'Watch 100 episodes', glyph: 'stack', target: 100, progress: (s) => s.episodes },
  { id: 'eps-500', name: 'Couch Legend', how: 'Watch 500 episodes', glyph: 'stack', target: 500, progress: (s) => s.episodes },
  { id: 'hours-100', name: 'Century Club', how: 'Watch 100 hours', glyph: 'clock', target: 100, progress: (s) => Math.floor(s.minutes / 60) },
  { id: 'finish-1', name: 'Finisher', how: 'Finish a show to the very end', glyph: 'flag', target: 1, progress: (s) => s.showsFinished },
  { id: 'finish-10', name: 'Completionist', how: 'Finish 10 shows', glyph: 'trophy', target: 10, progress: (s) => s.showsFinished },
  { id: 'movies-10', name: 'Movie Buff', how: 'Watch 10 movies', glyph: 'film', target: 10, progress: (s) => s.movies },
  { id: 'movies-50', name: 'Cinephile', how: 'Watch 50 movies', glyph: 'reel', target: 50, progress: (s) => s.movies },
  { id: 'rate-10', name: 'Critic', how: 'Rate 10 shows or movies', glyph: 'star', target: 10, progress: (s) => s.ratingTotal },
  { id: 'rate-eps-25', name: 'Episode Critic', how: 'Rate 25 episodes', glyph: 'quote', target: 25, progress: (_s, lib) => episodeRatings(lib) },
  { id: 'lists-3', name: 'Curator', how: 'Make 3 lists of your own', glyph: 'list', target: 3, progress: (_s, lib) => lib.lists.length },
  { id: 'top-10', name: 'All-Timers', how: 'Fill your Top 10', glyph: 'crown', target: TOP_MAX, progress: (_s, lib) => lib.top.length },
  { id: 'genres-8', name: 'Genre Hopper', how: 'Watch something in 8 different genres', glyph: 'compass', target: 8, progress: (s) => s.genreTotal },
  { id: 'drop-1', name: 'Life’s Too Short', how: 'Drop a show you’re not enjoying', glyph: 'door', target: 1, progress: (_s, lib) => lib.dropped.length },
];

export interface BadgeState {
  badge: Badge;
  value: number;
  earned: boolean;
}

export const badgeStates = (s: ProfileStats, lib: LibraryApi): BadgeState[] =>
  badges.map((badge) => {
    const value = Math.min(badge.target, badge.progress(s, lib));
    return { badge, value, earned: value >= badge.target };
  });
