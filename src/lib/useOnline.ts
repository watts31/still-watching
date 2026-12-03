import { useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

/** False when the phone has no connection. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
