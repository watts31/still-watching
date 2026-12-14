/**
 * Saved copies of show and movie details, so pages open instantly and libraries of any size work.
 * Kept in the browser's database storage (IndexedDB: room for hundreds of MB), not the small
 * 5 MB space used for your sign-in and settings. Old copies from that space move over once.
 */
import type { Show } from '../data/types';

export interface CacheEntry {
  at: number;
  show: Show;
}

const DB = 'still-watching';
const STORE = 'titles';
const OLD_PREFIX = 'still-watching.tmdb.v6.';

const mem = new Map<string, CacheEntry>();
let db: IDBDatabase | null = null;

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null); // no IndexedDB (rare private modes): memory only for this visit
    }
  });
}

/** Ready once saved copies are loaded into memory. */
export const ready: Promise<void> = (async () => {
  db = await open();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db!.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).openCursor();
        req.onsuccess = () => {
          const c = req.result;
          if (!c) return resolve();
          mem.set(String(c.key), c.value as CacheEntry);
          c.continue();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  // Move copies saved the old way, and free that small space.
  try {
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith('still-watching.tmdb.')) old.push(k);
    }
    for (const k of old) {
      if (k.startsWith(OLD_PREFIX) && !mem.has(k.slice(OLD_PREFIX.length))) {
        try {
          const e = JSON.parse(localStorage.getItem(k) ?? 'null') as CacheEntry | null;
          if (e?.show) put(k.slice(OLD_PREFIX.length), e);
        } catch {
          /* unreadable: just drop it */
        }
      }
      localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
})();

function put(id: string, e: CacheEntry) {
  mem.set(id, e);
  if (!db) return;
  try {
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(e, id);
  } catch {
    /* full or closed: still in memory for this visit */
  }
}

export const readTitle = (id: string) => mem.get(id) ?? null;
export const writeTitle = (id: string, show: Show) => put(id, { at: Date.now(), show });
