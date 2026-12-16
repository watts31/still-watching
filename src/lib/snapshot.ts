/**
 * Last-seen copies of server data (friends, activity, recommendations), so Home draws instantly
 * on open and swaps in fresh data a moment later. Tied to the account that saved them.
 */
import { safeSet } from './storage';

const key = (name: string) => `still-watching.snap.${name}`;

export function readSnap<T>(name: string): { user: string; data: T } | null {
  try {
    const raw = localStorage.getItem(key(name));
    return raw ? (JSON.parse(raw) as { user: string; data: T }) : null;
  } catch {
    return null;
  }
}

export function writeSnap<T>(name: string, user: string, data: T) {
  safeSet(key(name), JSON.stringify({ user, data }));
}

export function clearSnap(name: string) {
  try {
    localStorage.removeItem(key(name));
  } catch {
    /* ignore */
  }
}
