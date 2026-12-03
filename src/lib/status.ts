/**
 * The four built-in lists, worked out from what you've logged, so you never have to file anything by hand.
 *   Watching       a show you've started with more to see (or caught up, new episodes coming)
 *   Want to Watch  a show or movie you've added but not started
 *   Watched        a movie you've seen, or a show you've seen to the very end
 *   Dropped        a show you chose to stop
 */
import { episodeKey, MOVIE_KEY, type Kind, type Show } from '../data/types';
import { hasAired } from './progress';

export type ListStatus = 'watching' | 'want' | 'finished' | 'dropped';

export const statusLists: { id: ListStatus; name: string }[] = [
  { id: 'watching', name: 'Watching' },
  { id: 'want', name: 'Want to Watch' },
  { id: 'finished', name: 'Watched' },
  { id: 'dropped', name: 'Dropped' },
];

export const isStatusList = (id: string): id is ListStatus => statusLists.some((l) => l.id === id);

export function statusOf(show: Show | undefined, watched: ReadonlySet<string>, dropped: boolean, kind: Kind = show?.kind ?? 'tv'): ListStatus {
  if (kind === 'movie') return watched.has(MOVIE_KEY) ? 'finished' : 'want';
  if (dropped) return 'dropped';
  if (watched.size === 0) return 'want';
  if (!show?.loaded) return 'watching';
  const aired = show.episodes.filter((e) => hasAired(e));
  const allSeen = aired.length > 0 && aired.every((e) => watched.has(episodeKey(e)));
  return allSeen && show.ended ? 'finished' : 'watching';
}
