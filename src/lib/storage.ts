/**
 * Keeps the app's on-phone storage from filling up. Browsers give a site about 5 MB; once it's full,
 * every save fails quietly (your sign-in, "seen What's New", settings). Saved copies of shows and
 * movies are the big users, so old ones are cleared to make room. They reload from TMDB as needed.
 */

const TITLE_CACHE = 'still-watching.tmdb.';
const CURRENT_TITLE_CACHE = 'still-watching.tmdb.v6.';
/** Keep the whole app under this, leaving plenty of room for what matters. */
const BUDGET = 2_500_000; // bytes (characters × 2)
/** Saved copies of titles you don't follow to keep at most (yours are always kept if there's room). */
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

/** Titles in your library (following, watched, rated, lists): their saved copies are kept, so Home opens with pictures. */
function yourTitles(): Set<string> {
  try {
    const l = JSON.parse(localStorage.getItem('still-watching.library.v3') ?? '{}') as {
      shows?: string[];
      watched?: Record<string, unknown>;
      ratings?: Record<string, unknown>;
      top?: string[];
      lists?: { showIds?: string[] }[];
    };
    return new Set([
      ...(l.shows ?? []),
      ...Object.keys(l.watched ?? {}),
      ...Object.keys(l.ratings ?? {}),
      ...(l.top ?? []),
      ...(l.lists ?? []).flatMap((x) => x.showIds ?? []),
    ]);
  } catch {
    return new Set();
  }
}

/** Clear out-of-date and oldest saved titles until storage is under `target` bytes. Yours go last. */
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
    const mine = yourTitles();
    const isMine = (k: string) => mine.has(k.slice(CURRENT_TITLE_CACHE.length));
    const current = titles.filter((t) => t.k.startsWith(CURRENT_TITLE_CACHE));
    // Others' oldest first; then (only if still over) your own, oldest first.
    const others = current.filter((t) => !isMine(t.k)).sort((a, b) => a.at - b.at);
    const yours = current.filter((t) => isMine(t.k)).sort((a, b) => a.at - b.at);
    let used = storageUsed();
    let keepOthers = others.length;
    for (const t of others) {
      if (used <= target && keepOthers <= MAX_TITLES) break;
      localStorage.removeItem(t.k);
      used -= t.bytes;
      keepOthers--;
    }
    for (const t of yours) {
      if (used <= target) break;
      localStorage.removeItem(t.k);
      used -= t.bytes;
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
