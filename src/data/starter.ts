/**
 * The starter library: real shows (by TMDB id) so the app has something to show
 * before accounts exist. Friends and their activity are still placeholders.
 */
import type { Friend, FriendActivity } from './types';

export interface StarterShow {
  id: string;
  tmdbId: number;
  /** Shown until TMDB answers, so the layout never jumps. */
  title: string;
  /** Placeholder color while artwork loads. */
  tone: string;
  /** Sample progress: watched up to and including this season/episode. Omit = not started. */
  through?: [season: number, episode: number];
  /** In your library (Home), or only referenced by friends. */
  inLibrary: boolean;
}

const tone = (a: string, b: string) => `radial-gradient(90% 75% at 65% 30%, ${a} 0%, ${b} 60%, #07080b 100%)`;

export const starterShows: StarterShow[] = [
  { id: 'tv-95396', tmdbId: 95396, title: 'Severance', tone: tone('#3d4f6b', '#151c28'), through: [2, 4], inLibrary: true },
  { id: 'tv-136315', tmdbId: 136315, title: 'The Bear', tone: tone('#5b4a36', '#211a13'), through: [4, 2], inLibrary: true },
  { id: 'tv-95480', tmdbId: 95480, title: 'Slow Horses', tone: tone('#46523f', '#191d16'), through: [5, 3], inLibrary: true },
  { id: 'tv-136311', tmdbId: 136311, title: 'Shrinking', tone: tone('#5a4a5e', '#1e1820'), through: [2, 6], inLibrary: true },
  { id: 'tv-100088', tmdbId: 100088, title: 'The Last of Us', tone: tone('#4a5340', '#191c15'), through: [2, 3], inLibrary: true },
  { id: 'tv-83867', tmdbId: 83867, title: 'Andor', tone: tone('#5a3e36', '#1f1513'), inLibrary: false },
];

export const friends: Friend[] = [
  { id: 'jess', name: 'Jess', initials: 'JS', avatarColor: 'var(--avatar-1)' },
  { id: 'sam', name: 'Sam', initials: 'SM', avatarColor: 'var(--avatar-2)' },
];

export const activity: FriendActivity[] = [
  { id: 'a1', friendId: 'jess', kind: 'rated', showId: 'tv-136315', detail: '★ 9/10 · “Still stressful. Still perfect.”', hoursAgo: 2 },
  { id: 'a2', friendId: 'sam', kind: 'added', listName: 'Movie Night', detail: 'Added 3 titles to your shared list', hoursAgo: 5 },
  { id: 'a3', friendId: 'jess', kind: 'finished', showId: 'tv-83867', detail: 'Thinks you’d love it', hoursAgo: 26 },
];
