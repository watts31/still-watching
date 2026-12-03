import { useEffect, useMemo, useState } from 'react';
import { badges, badgeStates, earnedKeys, isTiered, TIERS } from '../lib/badges';
import { profileStats } from '../lib/stats';
import { showToast } from '../lib/toast';
import { useCatalog } from './catalog';
import { useLibrary } from './library';

// v2: badges have tiers now; starting a new record keeps old unlocks from popping up again.
const SEEN_KEY = 'still-watching.badges.seen.v2';

/** Pops a toast when you earn a badge. The first time it runs, badges you already have are recorded quietly. */
export function useBadgeUnlocks() {
  const lib = useLibrary();
  const { get } = useCatalog();
  // Wait until everything you've watched has loaded (or 6s pass), so badges you already have
  // don't pop up as new while the details trickle in.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 6000);
    return () => clearTimeout(t);
  }, []);
  const settled = waited || Object.keys(lib.watched).every((id) => !lib.watched[id].length || get(id)?.loaded);

  const earned = useMemo(() => earnedKeys(badgeStates(profileStats(lib, get), lib)), [lib, get]);

  useEffect(() => {
    if (!settled) return;
    let seen: string[] | null = null;
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null') as string[] | null;
    } catch {
      /* ignore */
    }
    const fresh = seen ? earned.filter((k) => !seen!.includes(k)) : [];
    if (!seen || fresh.length) {
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...(seen ?? []), ...earned])]));
      } catch {
        /* ignore */
      }
    }
    if (fresh.length === 1) showToast(unlockText(fresh[0]));
    else if (fresh.length > 1) showToast(`${fresh.length} badges unlocked`);
  }, [earned, settled]);
}

/** "movies:2" → "Silver Movie Buff unlocked" */
function unlockText(key: string) {
  const [id, level] = key.split(':');
  const b = badges.find((x) => x.id === id);
  if (!b) return 'Badge unlocked';
  return isTiered(b) ? `${TIERS[Number(level) - 1]} ${b.name} unlocked` : `Badge unlocked: ${b.name}`;
}
