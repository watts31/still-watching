/**
 * Keeps the app's on-phone storage from filling up. Browsers give a site about 5 MB; once it's full,
 * every save fails quietly (your sign-in, "seen What's New", settings). Saved copies of shows and
 * movies are the big users, so old ones are cleared to make room. They reload from TMDB as needed.
 */

const TITLE_CACHE = 'still-watching.tmdb.';
const CURRENT_TITLE_CACHE = 'still-watching.tmdb.v6.';
/** Keep the whole app under this, leaving plenty of room for what matters. */
const BUDGET = 2_500_000; // bytes (characters × 2)
/** Saved title copies to keep at most. */
const MAX_TITLES = 80;

const size = (k: string, v: string | null) => (k.length + (v?.length ?? 0)) * 2;

export function storageUsed(): number {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) total += size(k, localStorage.getItem(k));
    }
  } catch {
    /* ignore */
  }
  return total;
}

/** Clear out-of-date and oldest saved titles until storage is under `target` bytes. */
export function freeSpace(target = BUDGET): number {
  try {
    const titles: { k: string; at: number; bytes: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(TITLE_CACHE)) continue;
      const v = localStorage.getItem(k);
      let at = 0;
      if (k.startsWith(CURRENT_TITLE_CACHE)) {
        try {
          at = (JSON.parse(v ?? '{}') as { at?: number }).at ?? 0;
        } catch {
          /* unreadable: oldest */
        }
      }
      titles.push({ k, at, bytes: size(k, v) });
    }
    // Copies from older app versions are never read again: always remove them.
    titles.filter((t) => !t.k.startsWith(CURRENT_TITLE_CACHE)).forEach((t) => localStorage.removeItem(t.k));
    const current = titles.filter((t) => t.k.startsWith(CURRENT_TITLE_CACHE)).sort((a, b) => a.at - b.at);
    let used = storageUsed();
    let keep = current.length;
    for (const t of current) {
      if (used <= target && keep <= MAX_TITLES) break;
      localStorage.removeItem(t.k);
      used -= t.bytes;
      keep--;
    }
    return used;
  } catch {
    return storageUsed();
  }
}

/** Save something important; if storage is full, make room and try again. */
export function safeSet(k: string, v: string): boolean {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    freeSpace(BUDGET / 2);
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  }
}
