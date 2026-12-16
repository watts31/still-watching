/**
 * Swap Lists: shows and movies friends recommend to each other. One per friend, split into
 * "For you" (what they suggested) and "For them" (what you suggested). Needs sign-in.
 */
import { clearSnap, readSnap, writeSnap } from '../lib/snapshot';
import { notify } from '../lib/push';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAccount } from './account';
import { parseTitleId, useCatalog } from './catalog';
import { useFriends } from './friends';

export interface Rec {
  id: string;
  from: string;
  to: string;
  titleId: string;
  note?: string;
  at: string;
}

interface SwapsApi {
  ready: boolean;
  /** False until 09_swaps.sql has been run in Supabase. */
  available: boolean;
  /** What Supabase said when Swap Lists couldn't load (to help set-up). */
  problem?: string;
  recs: Rec[];
  /** Recommendations friends sent you (newest first), optionally from one friend. */
  forMe: (friendId?: string) => Rec[];
  /** What you recommended to one friend. */
  fromMe: (friendId: string) => Rec[];
  send: (titleId: string, to: string[], note?: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<SwapsApi | null>(null);
const oops = 'Couldn’t send it. Check your connection and try again.';

export function SwapsProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const me = account.userId;
  const meNow = useRef(me);
  meNow.current = me;
  const fr = useFriends();
  const { ensure, get } = useCatalog();
  // Start from last time's copy so Home draws instantly; the server's answer replaces it.
  const [snap] = useState(() => readSnap<Rec[]>('recs'));
  const [recs, setRecs] = useState<Rec[]>(() => snap?.data ?? []);
  const [ready, setReady] = useState(() => !!snap);
  const [available, setAvailable] = useState(true);
  const [problem, setProblem] = useState<string>();

  const refresh = useCallback(async () => {
    if (!me) return;
    const { data, error } = await supabase
      .from('recommendations')
      .select('id, from_user, to_user, title_id, note, created_at')
      .order('created_at', { ascending: false });
    if (error) {
      setAvailable(false);
      setProblem((error as { message?: string }).message);
      return setReady(true);
    }
    if (meNow.current !== me) return; // signed out while loading
    setAvailable(true);
    setProblem(undefined);
    const list = ((data ?? []) as { id: string; from_user: string; to_user: string; title_id: string; note: string | null; created_at: string }[]).map((r) => ({
        id: r.id,
        from: r.from_user,
        to: r.to_user,
        titleId: r.title_id,
        note: r.note ?? undefined,
        at: r.created_at,
      }));
    setRecs(list);
    writeSnap('recs', me, list.slice(0, 100));
    setReady(true);
  }, [me]);

  useEffect(() => {
    if (account.session === undefined) return; // still checking who's signed in
    if (snap && snap.user !== me) {
      clearSnap('recs');
      setRecs([]);
      setReady(false);
    }
    if (!me) {
      setRecs([]);
      setReady(false);
      return;
    }
    refresh();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [me, refresh, account.session === undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  const friendCount = fr.friends.length;
  useEffect(() => {
    if (me && friendCount) refresh();
  }, [friendCount]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    for (const r of recs) {
      const p = parseTitleId(r.titleId);
      if (p) ensure(p);
    }
  }, [recs, ensure]);

  const api = useMemo<SwapsApi>(() => {
    const friendIds = new Set(fr.friends.map((f) => f.id));
    // Only show swaps with people who are still friends.
    const live = recs.filter((r) => (r.from === me ? friendIds.has(r.to) : friendIds.has(r.from)));
    return {
      ready,
      available,
      problem,
      recs: live,
      forMe: (friendId) => live.filter((r) => r.to === me && (!friendId || r.from === friendId)),
      fromMe: (friendId) => live.filter((r) => r.from === me && r.to === friendId),
      send: async (titleId, to, note) => {
        const fresh = to.filter((u) => !recs.some((r) => r.from === me && r.to === u && r.titleId === titleId));
        if (!fresh.length) return null;
        const { data: sent, error } = await supabase
          .from('recommendations')
          .insert(fresh.map((u) => ({ from_user: me, to_user: u, title_id: titleId, note: note?.trim().slice(0, 140) || null })))
          .select('id');
        if (!error && sent?.length) notify('suggestion', { ids: (sent as { id: string }[]).map((r) => r.id), title: get(titleId)?.title });
        await refresh();
        return error ? (available ? oops : 'Swap Lists aren’t set up yet.') : null;
      },
      remove: async (id) => {
        setRecs((rs) => rs.filter((r) => r.id !== id));
        const { error } = await supabase.from('recommendations').delete().eq('id', id);
        if (error) await refresh();
        return error ? 'Couldn’t remove it. Try again.' : null;
      },
      refresh,
    };
  }, [recs, ready, available, problem, me, fr.friends, refresh]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSwaps() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSwaps must be used inside <SwapsProvider>');
  return ctx;
}
