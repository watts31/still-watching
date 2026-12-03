/**
 * Sample data so the app works before TMDB and accounts are connected.
 * Every title, name and number here is a placeholder.
 */
import type { Episode, Friend, FriendActivity, Show } from './types';
import { episodeKey } from './types';

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (n: number) => new Date(Date.now() + n * DAY).toISOString();

/** Builds a season. Episodes after `aired` get future air dates, one week apart. */
function season(num: number, titles: string[], runtimeMin: number, aired = titles.length): Episode[] {
  return titles.map((title, i) => ({
    season: num,
    number: i + 1,
    title,
    runtimeMin,
    airDate: i < aired ? daysFromNow(-7 * (aired - i)) : daysFromNow(2 + 7 * (i - aired)),
  }));
}

export const shows: Show[] = [
  {
    id: 'night-ferry',
    title: 'Night Ferry',
    genres: ['Drama', 'Thriller'],
    services: ['Netflix'],
    episodes: [
      ...season(1, ['Departure', 'Deadweight', 'Low Tide', 'Signal Fire', 'Undertow', 'The Pier', 'Last Call', 'Landfall'], 52),
      ...season(2, ['Return Trip', 'Ballast', 'Low Tide', 'Harbor Lights', 'The Crossing', 'Fog Bank', 'Mooring', 'Wake', 'Breakwater', 'Open Water'], 54, 5),
    ],
    artwork: {
      tone: 'radial-gradient(90% 70% at 72% 28%, #4a5f86 0%, #22304a 38%, #0e131d 72%, #07080b 100%)',
    },
  },
  {
    id: 'long-shift',
    title: 'The Long Shift',
    genres: ['Drama'],
    services: ['Max'],
    episodes: season(1, ['Intake', 'Graveyard', 'Code Blue', 'Rounds', 'Overtime', 'Discharge', 'Handoff', 'Daybreak'], 48),
    artwork: { tone: 'radial-gradient(80% 90% at 70% 30%, #6b3b3f 0%, #2a1a1e 60%, #120d0f 100%)' },
  },
  {
    id: 'glasshouse',
    title: 'Glasshouse',
    genres: ['Mystery', 'Drama'],
    services: ['Max'],
    episodes: season(1, ['Seedlings', 'Cuttings', 'Root Rot', 'Pollen', 'Graft', 'Bloom', 'Frost', 'Harvest'], 45, 7),
    artwork: { tone: 'radial-gradient(80% 90% at 30% 35%, #3e6a57 0%, #1a2a23 60%, #0c1210 100%)' },
  },
  {
    id: 'low-orbit',
    title: 'Low Orbit',
    genres: ['Sci-Fi', 'Comedy'],
    services: ['Hulu'],
    episodes: season(1, ['Liftoff', 'Microgravity', 'Space Junk', 'Splashdown', 'Re-entry', 'Ground Control'], 30),
    artwork: { tone: 'radial-gradient(80% 90% at 60% 25%, #4b4680 0%, #1e1c35 60%, #0d0c16 100%)' },
  },
  {
    id: 'saltwater',
    title: 'Saltwater',
    genres: ['Drama'],
    services: ['Prime Video'],
    episodes: season(1, ['Brine', 'Current', 'Riptide', 'Shoal'], 50),
    artwork: { tone: 'radial-gradient(90% 70% at 40% 25%, #2f5a78 0%, #13242f 70%, #080f14 100%)' },
  },
];

export const friends: Friend[] = [
  { id: 'jess', name: 'Jess', initials: 'JS', avatarColor: 'var(--avatar-1)' },
  { id: 'sam', name: 'Sam', initials: 'SM', avatarColor: 'var(--avatar-2)' },
];

export const activity: FriendActivity[] = [
  { id: 'a1', friendId: 'jess', kind: 'rated', showId: 'glasshouse', detail: '★ 9/10 · “That finale.”', hoursAgo: 2 },
  { id: 'a2', friendId: 'sam', kind: 'added', listName: 'Movie Night', detail: 'Added 3 titles to your shared list', hoursAgo: 5 },
  { id: 'a3', friendId: 'jess', kind: 'finished', showId: 'saltwater', detail: 'You’re 4 episodes behind', hoursAgo: 26 },
];

/** Where you are in each show when the app first opens. */
const watchedThrough = (showId: string, s: number, e: number) => {
  const show = shows.find((x) => x.id === showId)!;
  return show.episodes
    .filter((ep) => ep.season < s || (ep.season === s && ep.number <= e))
    .map(episodeKey);
};

export const initialWatched: Record<string, string[]> = {
  'night-ferry': watchedThrough('night-ferry', 2, 4),
  'long-shift': watchedThrough('long-shift', 1, 2),
  glasshouse: watchedThrough('glasshouse', 1, 6),
  'low-orbit': watchedThrough('low-orbit', 1, 1),
};

/** Most recent first: decides which show leads Home. */
export const initialRecent: string[] = ['night-ferry', 'long-shift', 'glasshouse', 'low-orbit'];
