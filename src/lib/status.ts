/**
 * The four built-in lists, worked out from what you've logged, so you never have to file shows by hand.
 *   Want to Watch  in your shows, nothing watched yet
 *   Watching       started, more to see (or caught up and new episodes are coming)
 *   Finished       every episode watched and the show has ended
 *   Dropped        you chose to stop
 */
import { episodeKey, type Show } from '../data/types';
import { hasAired } from './progress';

export type ListStatus = 'watching' | 'want' | 'finished' | 'dropped';

export const statusLists: { id: ListStatus; name: string }[] = [
  { id: 'watching', name: 'Watching' },
  { id: 'want', name: 'Want to Watch' },
  { id: 'finished', name: 'Finished' },
  { id: 'dropped', name: 'Dropped' },
];

export const isStatusList = (id: string): id is ListStatus => statusLists.some((l) => l.id === id);

export function statusOf(show: Show | undefined, watched: ReadonlySet<string>, dropped: boolean): ListStatus {
  if (dropped) return 'dropped';
  if (watched.size === 0) return 'want';
  if (!show?.loaded) return 'watching';
  const aired = show.episodes.filter((e) => hasAired(e));
  const allSeen = aired.length > 0 && aired.every((e) => watched.has(episodeKey(e)));
  return allSeen && show.ended ? 'finished' : 'watching';
}
