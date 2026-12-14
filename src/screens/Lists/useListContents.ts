import { applyRules, describeRules, libraryIds, type SmartList } from '../../lib/smartRules';
import { isStatusList, statusLists, statusOf } from '../../lib/status';
import { isMine } from '../../lib/services';
import { kindOf, useCatalog } from '../../state/catalog';
import { useFriends } from '../../state/friends';
import { useLibrary, type CustomList } from '../../state/library';

export interface ListContents {
  id: string;
  name: string;
  showIds: string[];
  /** Your own list (can be renamed, edited, deleted). */
  custom?: CustomList;
  /** Filled in automatically ("Made for you"). */
  smart?: boolean;
  /** One line about it, for smart lists. */
  blurb?: string;
  /** Your own rule-based smart list (Premium). */
  rules?: SmartList;
}

export const SMART = [
  { id: 'smart-rated', name: 'Your 4+ Stars', icon: 'star' as const, blurb: 'Everything you rated ★4 or higher, best first.' },
  { id: 'smart-friends', name: 'Friends Loved', icon: 'friends' as const, blurb: 'Rated ★4 or higher by your friends, most-loved first.' },
  { id: 'smart-services', name: 'On Your Services', icon: 'play' as const, blurb: 'Titles you want to watch that are streaming on your services right now.' },
];
export const isSmartList = (id: string) => SMART.some((s) => s.id === id);

/** The shows and movies in a built-in list (worked out from your progress), a smart list, or a custom list. */
export function useAllLists() {
  const lib = useLibrary();
  const catalog = useCatalog();
  const fr = useFriends();
  // Most recently active first, then everything else you follow or dropped.
  const candidates = [...new Set([...lib.recent, ...lib.shows, ...lib.dropped])].filter((id) => lib.shows.includes(id) || lib.isDropped(id));

  const builtIn: ListContents[] = statusLists.map((l) => ({
    id: l.id,
    name: l.name,
    showIds: candidates.filter((id) => statusOf(catalog.get(id), lib.watchedSet(id), lib.isDropped(id), kindOf(id)) === l.id),
  }));
  const custom: ListContents[] = lib.lists.map((l) => ({ id: l.id, name: l.name, showIds: l.showIds, custom: l }));

  // Made for you.
  const rated = Object.entries(lib.ratings)
    .filter(([, r]) => r >= 8)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  const loved = new Map<string, { n: number; sum: number }>();
  for (const f of fr.friends)
    for (const [id, r] of Object.entries(fr.libraryOf(f.id)?.ratings ?? {}))
      if (r >= 8) {
        const cur = loved.get(id) ?? { n: 0, sum: 0 };
        loved.set(id, { n: cur.n + 1, sum: cur.sum + r });
      }
  const friendsLoved = [...loved.entries()].sort((a, b) => b[1].n - a[1].n || b[1].sum - a[1].sum).map(([id]) => id);
  const want = builtIn.find((l) => l.id === 'want')?.showIds ?? [];
  const onServices = lib.services.length ? want.filter((id) => (catalog.get(id)?.watch?.stream ?? []).some((p) => isMine(p, lib.services))) : [];
  const smartIds: Record<string, string[]> = { 'smart-rated': rated, 'smart-friends': friendsLoved, 'smart-services': onServices };
  const smart: ListContents[] = SMART.map((s) => ({ id: s.id, name: s.name, showIds: smartIds[s.id], smart: true, blurb: s.blurb }));
  // Your own smart lists (Premium): worked out from their rules every time.
  const pool = libraryIds(lib);
  const ruled: ListContents[] = lib.smartLists.map((l) => ({ id: l.id, name: l.name, showIds: applyRules(pool, l.rules, lib, catalog.get), smart: true, blurb: describeRules(l.rules), rules: l }));

  const find = (id: string) =>
    isStatusList(id) ? builtIn.find((l) => l.id === id) : isSmartList(id) ? smart.find((l) => l.id === id) : id.startsWith('rule-') ? ruled.find((l) => l.id === id) : custom.find((l) => l.id === id);
  return { builtIn, custom, smart, ruled, find };
}
