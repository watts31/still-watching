import { isStatusList, statusLists, statusOf } from '../../lib/status';
import { kindOf, useCatalog } from '../../state/catalog';
import { useLibrary, type CustomList } from '../../state/library';

export interface ListContents {
  id: string;
  name: string;
  showIds: string[];
  /** Your own list (can be renamed, edited, deleted). */
  custom?: CustomList;
}

/** The shows and movies in a built-in list (worked out from your progress) or a custom list. */
export function useAllLists() {
  const lib = useLibrary();
  const catalog = useCatalog();
  // Most recently active first, then everything else you follow or dropped.
  const candidates = [...new Set([...lib.recent, ...lib.shows, ...lib.dropped])].filter((id) => lib.shows.includes(id) || lib.isDropped(id));

  const builtIn: ListContents[] = statusLists.map((l) => ({
    id: l.id,
    name: l.name,
    showIds: candidates.filter((id) => statusOf(catalog.get(id), lib.watchedSet(id), lib.isDropped(id), kindOf(id)) === l.id),
  }));
  const custom: ListContents[] = lib.lists.map((l) => ({ id: l.id, name: l.name, showIds: l.showIds, custom: l }));

  const find = (id: string) => (isStatusList(id) ? builtIn.find((l) => l.id === id) : custom.find((l) => l.id === id));
  return { builtIn, custom, find };
}
