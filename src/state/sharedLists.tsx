/**
 * Shared lists: lists you and friends all add to (like "Movie Night"). Saved in your account,
 * so they need sign-in. Changes show up for everyone the next time they open the app or the list.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAccount } from './account';
import { parseTitleId, useCatalog } from './catalog';
import { toPerson, useFriends, type Person } from './friends';

export interface SharedItem {
  titleId: string;
  addedBy?: string;
  addedAt: string;
}

export interface SharedList {
  id: string;
  name: string;
  ownerId: string;
  members: Person[];
  /** Newest first. */
  items: SharedItem[];
}

interface SharedListsApi {
  ready: boolean;
  lists: SharedList[];
  get: (id: string) => SharedList | undefined;
  create: (name: string, memberIds: string[], titleIds?: string | string[]) => Promise<{ id?: string; error?: string }>;
  rename: (id: string, name: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
  leave: (id: string) => Promise<string | null>;
  addMembers: (id: string, userIds: string[]) => Promise<string | null>;
  removeMember: (id: string, userId: string) => Promise<string | null>;
  toggleItem: (id: string, titleId: string) => Promise<string | null>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<SharedListsApi | null>(null);
const oops = 'Couldn’t update the list. Check your connection and try again.';

export function SharedListsProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const fr = useFriends();
  const { ensure, get: getTitle } = useCatalog();
  const me = account.userId;
  const [lists, setLists] = useState<SharedList[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!me) return;
    const { data: ls, error } = await supabase.from('shared_lists').select('id, name, owner, created_at').order('created_at', { ascending: true });
    if (error) return setReady(true);
    const ids = ((ls ?? []) as { id: string }[]).map((l) => l.id);
    const [members, items] = await Promise.all([
      ids.length ? supabase.from('shared_list_members').select('list_id, user_id').in('list_id', ids) : Promise.resolve({ data: [] }),
      ids.length
        ? supabase.from('shared_list_items').select('list_id, title_id, added_by, added_at').in('list_id', ids).order('added_at', { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);
    const mem = (members.data ?? []) as { list_id: string; user_id: string }[];
    const userIds = [...new Set(mem.map((m) => m.user_id))];
    const { data: profiles } = userIds.length ? await supabase.from('profiles').select('id, name').in('id', userIds) : { data: [] };
    const names = new Map(((profiles ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
    const its = (items.data ?? []) as { list_id: string; title_id: string; added_by: string | null; added_at: string }[];
    setLists(
      ((ls ?? []) as { id: string; name: string; owner: string }[]).map((l) => ({
        id: l.id,
        name: l.name,
        ownerId: l.owner,
        members: mem.filter((m) => m.list_id === l.id).map((m) => (m.user_id === me ? toPerson(me, 'You') : toPerson(m.user_id, names.get(m.user_id)))),
        items: its.filter((i) => i.list_id === l.id).map((i) => ({ titleId: i.title_id, addedBy: i.added_by ?? undefined, addedAt: i.added_at })),
      })),
    );
    setReady(true);
  }, [me]);

  useEffect(() => {
    if (!me) {
      setLists([]);
      setReady(false);
      return;
    }
    refresh();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [me, refresh]);

  // Friend list changed (accepted someone): their shared lists may appear.
  const friendCount = fr.friends.length;
  useEffect(() => {
    if (me && friendCount) refresh();
  }, [friendCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load posters and titles for everything on shared lists.
  useEffect(() => {
    for (const l of lists)
      for (const it of l.items) {
        const p = parseTitleId(it.titleId);
        if (p) ensure(p);
      }
  }, [lists, ensure]);

  const api = useMemo<SharedListsApi>(() => {
    const patch = (id: string, f: (l: SharedList) => SharedList) => setLists((ls) => ls.map((l) => (l.id === id ? f(l) : l)));
    return {
      ready,
      lists,
      get: (id) => lists.find((l) => l.id === id),
      create: async (name, memberIds, titleIds) => {
        const { data, error } = await supabase.from('shared_lists').insert({ name: name.trim().slice(0, 60) || 'Untitled list' }).select('id').single();
        if (error || !data) return { error: oops };
        const id = (data as { id: string }).id;
        if (memberIds.length) await supabase.from('shared_list_members').insert(memberIds.map((u) => ({ list_id: id, user_id: u })));
        const titles = titleIds === undefined ? [] : Array.isArray(titleIds) ? titleIds : [titleIds];
        if (titles.length) await supabase.from('shared_list_items').insert(titles.map((t) => ({ list_id: id, title_id: t })));
        await refresh();
        return { id };
      },
      rename: async (id, name) => {
        patch(id, (l) => ({ ...l, name }));
        const { error } = await supabase.from('shared_lists').update({ name: name.trim().slice(0, 60) }).eq('id', id);
        if (error) await refresh();
        return error ? oops : null;
      },
      remove: async (id) => {
        setLists((ls) => ls.filter((l) => l.id !== id));
        const { error } = await supabase.from('shared_lists').delete().eq('id', id);
        if (error) await refresh();
        return error ? oops : null;
      },
      leave: async (id) => {
        setLists((ls) => ls.filter((l) => l.id !== id));
        const { error } = await supabase.from('shared_list_members').delete().eq('list_id', id).eq('user_id', me!);
        if (error) await refresh();
        return error ? oops : null;
      },
      addMembers: async (id, userIds) => {
        if (!userIds.length) return null;
        const { error } = await supabase.from('shared_list_members').insert(userIds.map((u) => ({ list_id: id, user_id: u })));
        await refresh();
        return error ? oops : null;
      },
      removeMember: async (id, userId) => {
        patch(id, (l) => ({ ...l, members: l.members.filter((m) => m.id !== userId) }));
        const { error } = await supabase.from('shared_list_members').delete().eq('list_id', id).eq('user_id', userId);
        if (error) await refresh();
        return error ? oops : null;
      },
      toggleItem: async (id, titleId) => {
        const list = lists.find((l) => l.id === id);
        const has = list?.items.some((i) => i.titleId === titleId);
        // Update right away (snappy), then save; put it back if saving fails.
        patch(id, (l) => ({
          ...l,
          items: has ? l.items.filter((i) => i.titleId !== titleId) : [{ titleId, addedBy: me, addedAt: new Date().toISOString() }, ...l.items],
        }));
        const { error } = has
          ? await supabase.from('shared_list_items').delete().eq('list_id', id).eq('title_id', titleId)
          : await supabase.from('shared_list_items').insert({ list_id: id, title_id: titleId });
        if (error) await refresh();
        else if (!has) supabase.from('activity').insert({ kind: 'added', title_id: titleId, title: getTitle(titleId)?.title ?? '', list_name: list?.name.slice(0, 60) }).then(() => {});
        return error ? oops : null;
      },
      refresh,
    };
  }, [lists, ready, me, refresh, getTitle]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSharedLists() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSharedLists must be used inside SharedListsProvider');
  return ctx;
}
