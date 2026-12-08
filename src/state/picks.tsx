/**
 * Flick Pick: swipe together to decide what to watch. Everyone gets the same deck; votes arrive live,
 * so a match ("everyone flicked it") shows up the moment it happens.
 */
import { notify } from '../lib/push';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { PickSettings } from '../lib/deck';
import { supabase } from '../lib/supabase';
import { useAccount } from './account';
import { parseTitleId, useCatalog } from './catalog';
import { toPerson, useFriends, type Person } from './friends';

/** 2 = Flick it, 1 = Ice it (maybe), 0 = Nope */
export type Vote = 0 | 1 | 2;

export interface PickMember {
  person: Person;
  done: boolean;
}

export interface Pick {
  id: string;
  createdBy: string;
  settings: PickSettings;
  deck: string[];
  createdAt: string;
  members: PickMember[];
  /** userId → titleId → vote */
  votes: Record<string, Record<string, Vote>>;
}

export interface Ranked {
  titleId: string;
  score: number;
  flicks: number;
  /** Everyone in the pick flicked it. */
  match: boolean;
}

interface PicksApi {
  ready: boolean;
  /** Last two weeks, newest first. */
  picks: Pick[];
  get: (id: string) => Pick | undefined;
  create: (settings: PickSettings, deck: string[], friendIds: string[]) => Promise<{ id?: string; error?: string }>;
  vote: (id: string, titleId: string, vote: Vote) => void;
  /** Undo: take back your vote on a card. */
  unvote: (id: string, titleId: string) => void;
  finish: (id: string) => void;
  remove: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<PicksApi | null>(null);
const TWO_WEEKS = 14 * 864e5;

/** Rank the deck: most votes first (Flick it = 2, Ice it = 1); ties go to more flicks. */
export function rank(p: Pick): Ranked[] {
  const voters = p.members.map((m) => m.person.id);
  return p.deck
    .map((titleId) => {
      const vs = voters.map((u) => p.votes[u]?.[titleId]).filter((v): v is Vote => v !== undefined);
      return {
        titleId,
        score: vs.reduce<number>((n, v) => n + v, 0),
        flicks: vs.filter((v) => v === 2).length,
        match: voters.length > 0 && voters.every((u) => p.votes[u]?.[titleId] === 2),
      };
    })
    .sort((a, b) => Number(b.match) - Number(a.match) || b.score - a.score || b.flicks - a.flicks);
}

export function PicksProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const fr = useFriends();
  const { ensure } = useCatalog();
  const me = account.userId;
  const [picks, setPicks] = useState<Pick[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!me) return;
    const since = new Date(Date.now() - TWO_WEEKS).toISOString();
    const { data: ps, error } = await supabase.from('picks').select('id, created_by, settings, deck, created_at').gte('created_at', since).order('created_at', { ascending: false });
    if (error) return setReady(true);
    const ids = ((ps ?? []) as { id: string }[]).map((p) => p.id);
    const [mem, votes] = await Promise.all([
      ids.length ? supabase.from('pick_members').select('pick_id, user_id, done').in('pick_id', ids) : Promise.resolve({ data: [] }),
      ids.length ? supabase.from('pick_votes').select('pick_id, user_id, title_id, vote').in('pick_id', ids) : Promise.resolve({ data: [] }),
    ]);
    const members = (mem.data ?? []) as { pick_id: string; user_id: string; done: boolean }[];
    const userIds = [...new Set(members.map((m) => m.user_id))];
    const { data: profiles } = userIds.length ? await supabase.from('profiles').select('id, name').in('id', userIds) : { data: [] };
    const names = new Map(((profiles ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
    const vs = (votes.data ?? []) as { pick_id: string; user_id: string; title_id: string; vote: Vote }[];
    setPicks(
      ((ps ?? []) as { id: string; created_by: string; settings: PickSettings; deck: string[]; created_at: string }[]).map((p) => {
        const v: Pick['votes'] = {};
        for (const x of vs) if (x.pick_id === p.id) (v[x.user_id] ??= {})[x.title_id] = x.vote;
        return {
          id: p.id,
          createdBy: p.created_by,
          settings: p.settings,
          deck: p.deck,
          createdAt: p.created_at,
          members: members.filter((m) => m.pick_id === p.id).map((m) => ({ person: toPerson(m.user_id, m.user_id === me ? 'You' : names.get(m.user_id)), done: m.done })),
          votes: v,
        };
      }),
    );
    setReady(true);
  }, [me]);

  useEffect(() => {
    if (!me) {
      setPicks([]);
      setReady(false);
      return;
    }
    refresh();
    // Live: friends' votes and "done" as they happen.
    const channel = supabase
      .channel('flick-pick')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pick_votes' }, (payload) => {
        const v = payload.new as { pick_id: string; user_id: string; title_id: string; vote: Vote };
        if (!v?.pick_id) return;
        let known = false;
        setPicks((ps) =>
          ps.map((p) => {
            if (p.id !== v.pick_id) return p;
            known = true;
            return { ...p, votes: { ...p.votes, [v.user_id]: { ...(p.votes[v.user_id] ?? {}), [v.title_id]: v.vote } } };
          }),
        );
        if (!known) refresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pick_members' }, (payload) => {
        const m = payload.new as { pick_id: string; user_id: string; done: boolean };
        if (!m?.pick_id) return;
        let known = false;
        setPicks((ps) =>
          ps.map((p) => {
            if (p.id !== m.pick_id) return p;
            known = p.members.some((x) => x.person.id === m.user_id);
            return { ...p, members: p.members.map((x) => (x.person.id === m.user_id ? { ...x, done: m.done } : x)) };
          }),
        );
        if (!known) refresh(); // invited to a new pick
      })
      .subscribe();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [me, refresh]);

  const friendCount = fr.friends.length;
  useEffect(() => {
    if (me && friendCount) refresh();
  }, [friendCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load posters and details for every card.
  useEffect(() => {
    for (const p of picks)
      for (const t of p.deck) {
        const parsed = parseTitleId(t);
        const card = p.settings.cards?.[t];
        if (parsed) ensure({ ...parsed, title: card?.t, posterPath: card?.p });
      }
  }, [picks, ensure]);

  const api = useMemo<PicksApi>(
    () => ({
      ready,
      picks,
      get: (id) => picks.find((p) => p.id === id),
      create: async (settings, deck, friendIds) => {
        const { data, error } = await supabase.from('picks').insert({ settings, deck }).select('id').single();
        if (error || !data) return { error: 'Couldn’t start the pick. Try again.' };
        const id = (data as { id: string }).id;
        if (friendIds.length) {
          await supabase.from('pick_members').insert(friendIds.map((u) => ({ pick_id: id, user_id: u })));
          notify('pick', { id });
        }
        await refresh();
        return { id };
      },
      vote: (id, titleId, vote) => {
        if (!me) return;
        // Instant on your screen; saved in the background.
        setPicks((ps) => ps.map((p) => (p.id === id ? { ...p, votes: { ...p.votes, [me]: { ...(p.votes[me] ?? {}), [titleId]: vote } } } : p)));
        supabase.from('pick_votes').upsert({ pick_id: id, user_id: me, title_id: titleId, vote }, { onConflict: 'pick_id,user_id,title_id' }).then(() => {});
      },
      unvote: (id, titleId) => {
        if (!me) return;
        setPicks((ps) =>
          ps.map((p) => {
            if (p.id !== id) return p;
            const mine = { ...(p.votes[me] ?? {}) };
            delete mine[titleId];
            return { ...p, votes: { ...p.votes, [me]: mine } };
          }),
        );
        supabase.from('pick_votes').delete().eq('pick_id', id).eq('user_id', me).eq('title_id', titleId).then(() => {});
      },
      finish: (id) => {
        if (!me) return;
        setPicks((ps) => ps.map((p) => (p.id === id ? { ...p, members: p.members.map((m) => (m.person.id === me ? { ...m, done: true } : m)) } : p)));
        supabase.from('pick_members').update({ done: true }).eq('pick_id', id).eq('user_id', me).then(() => {});
      },
      remove: async (id) => {
        setPicks((ps) => ps.filter((p) => p.id !== id));
        const p = picks.find((x) => x.id === id);
        if (p?.createdBy === me) await supabase.from('picks').delete().eq('id', id);
        else await supabase.from('pick_members').delete().eq('pick_id', id).eq('user_id', me!);
      },
      refresh,
    }),
    [picks, ready, me, refresh],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function usePicks() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePicks must be used inside PicksProvider');
  return ctx;
}
