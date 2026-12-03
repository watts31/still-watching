import { useEffect, useMemo, useState } from 'react';
import { badgeStates } from '../lib/badges';
import { profileStats } from '../lib/stats';
import { showToast } from '../lib/toast';
import { useCatalog } from './catalog';
import { useLibrary } from './library';

const SEEN_KEY = 'still-watching.badges.seen';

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

  const earned = useMemo(
    () => badgeStates(profileStats(lib, get), lib).filter((s) => s.earned).map((s) => s.badge),
    [lib, get],
  );

  useEffect(() => {
    if (!settled) return;
    let seen: string[] | null = null;
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null') as string[] | null;
    } catch {
      /* ignore */
    }
    const fresh = seen ? earned.filter((b) => !seen!.includes(b.id)) : [];
    if (!seen || fresh.length) {
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...(seen ?? []), ...earned.map((b) => b.id)])]));
      } catch {
        /* ignore */
      }
    }
    if (fresh.length === 1) showToast(`Badge unlocked: ${fresh[0].name}`);
    else if (fresh.length > 1) showToast(`${fresh.length} badges unlocked`);
  }, [earned, settled]);
}
