import { useEffect } from 'react';
import { PUSH_KINDS, syncPush, type PushKind } from '../lib/push';
import { useAccount } from './account';

/** Keeps this phone's notification registration fresh (see syncPush). Renders nothing. */
export function PushSync() {
  const me = useAccount().userId;
  useEffect(() => {
    if (!me) return;
    let kinds: PushKind[] = PUSH_KINDS.map((k) => k.kind);
    try {
      const saved = JSON.parse(localStorage.getItem('still-watching.pushKinds') ?? 'null');
      if (Array.isArray(saved)) kinds = saved;
    } catch {
      /* use all */
    }
    syncPush(kinds);
  }, [me]);
  return null;
}
