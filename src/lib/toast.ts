/** A tiny app-wide toast: call showToast('...') from anywhere; <Toaster /> displays it. */
import { useSyncExternalStore } from 'react';

interface ToastState {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

let current: ToastState | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showToast(text: string, ms = 2200, action?: ToastState['action']) {
  current = { id: Date.now(), text, action };
  emit();
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    emit();
  }, ms);
}

export function useToast() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}

/** For things that aren't built yet, so taps never feel dead. */
export const comingSoon = (what: string) => showToast(`${what} ${what.endsWith('s') ? 'are' : 'is'} coming next`);

export function hideToast() {
  clearTimeout(timer);
  current = null;
  emit();
}
