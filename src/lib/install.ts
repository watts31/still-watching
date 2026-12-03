/**
 * "Add to Home Screen". Chrome (Android, desktop) lets the app offer its own install button:
 * it hands us an install prompt we can show when it makes sense. iPhones don't, so we show a tip there.
 */
import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep it for our own button
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });
}

/** Already running as an installed app (opened from the home screen icon). */
export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export const isIOS = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const snapshot = () => `${Boolean(deferred)}|${installed}`;

export function useInstall() {
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return {
    /** Chrome will show its install dialog if we ask. */
    canPrompt: Boolean(deferred),
    /** In the app already (or just installed it): nothing to offer. */
    installed: installed || isStandalone(),
    /** iPhone in Safari: show the Share → Add to Home Screen tip. */
    iosTip: isIOS() && !isStandalone(),
    install: async () => {
      if (!deferred) return false;
      const e = deferred;
      deferred = null;
      notify();
      await e.prompt();
      const { outcome } = await e.userChoice;
      return outcome === 'accepted';
    },
  };
}
