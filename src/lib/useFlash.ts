import { useCallback, useEffect, useRef, useState } from 'react';

/** A short-lived "true" for tap feedback (the ✓ filling in) while the data updates underneath. */
export function useFlash(ms = 450): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const trigger = useCallback(() => {
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), ms);
  }, [ms]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [on, trigger];
}
