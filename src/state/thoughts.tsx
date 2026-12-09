/**
 * Thoughts: your notes on a movie, show or episode. "Only me" by default; "Friends" lets friends read it.
 *
 * Kept on this phone (so they work signed out and offline) and in their own table online
 * (18_thoughts.sql), never in your library, because friends can read your library.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAccount } from './account';

export type Visibility = 'me' | 'friends';

export interface Thought {
  titleId: string;
  /** Episode key ("s1e3"), or '' for the whole movie or show. */
  ep: string;
  /** The title's name, so friends' feeds can show it. */
  title: string;
  body: string;
  visibility: Visibility;
  spoiler: boolean;
  /** ISO time */
  at: string;
}

interface Stored extends Thought {
  /** Not saved online yet. */
  dirty?: boolean;
  /** Deleted here; delete online next time we can. */
  deleted?: boolean;
}

interface Cache {
  /** Whose thoughts these are (undefined: written while signed out). */
  owner?: string;
  items: Record<string, Stored>;
}

const KEY = 'still-watching.thoughts.v1';
export const MAX_THOUGHT = 2000;
const keyOf = (titleId: string, ep = '') => `${titleId}|${ep}`;

const read = (): Cache => {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Cache | null;
    return c && c.items ? c : { items: {} };
  } catch {
    return { items: {} };
  }
};
const write = (c: Cache) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* storage full or blocked: still works for this visit */
  }
};

interface Row {
  title_id: string;
  ep: string;
  title: string;
  body: string;
  visibility: Visibility;
  spoiler: boolean;
  updated_at: string;
}
const fromRow = (r: Row): Thought => ({ titleId: r.title_id, ep: r.ep, title: r.title, body: r.body, visibility: r.visibility, spoiler: r.spoiler, at: r.updated_at });

interface ThoughtsApi {
  get: (titleId: string, ep?: string) => Thought | undefined;
  /** Every thought you've written on this title (the title itself and its episodes). */
  allFor: (titleId: string) => Thought[];
  save: (t: Omit<Thought, 'at'>) => void;
  remove: (titleId: string, ep?: string) => void;
}

const Ctx = createContext<ThoughtsApi | null>(null);

export function ThoughtsProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const me = account.userId;
  const [cache, setCache] = useState<Cache>(read);
  const ref = useRef(cache);
  const update = useCallback((fn: (c: Cache) => Cache) => {
    const next = fn(ref.current);
    ref.current = next;
    write(next);
    setCache(next);
  }, []);

  /** Send anything not saved online yet. */
  const pushDirty = useCallback(async () => {
    if (!me) return;
    for (const [k, t] of Object.entries(ref.current.items)) {
      if (!t.dirty) continue;
      const { error } = t.deleted
        ? await supabase.from('thoughts').delete().eq('user_id', me).eq('title_id', t.titleId).eq('ep', t.ep)
        : await supabase
            .from('thoughts')
            .upsert({ user_id: me, title_id: t.titleId, ep: t.ep, title: t.title.slice(0, 200), body: t.body, visibility: t.visibility, spoiler: t.spoiler, updated_at: t.at });
      if (error) return; // table not set up yet, or offline: try again later
      update((c) => {
        const cur = c.items[k];
        if (!cur || cur.at !== t.at) return c; // changed again meanwhile
        const items = { ...c.items };
        if (cur.deleted) delete items[k];
        else items[k] = { ...cur, dirty: false };
        return { ...c, items };
      });
    }
  }, [me, update]);

  // Signed in: take ownership (or start fresh if this phone had someone else's), then sync both ways.
  useEffect(() => {
    if (account.session === undefined) return;
    if (!me) {
      // Signed out: don't leave your private notes on the phone.
      if (ref.current.owner) update(() => ({ items: {} }));
      return;
    }
    if (ref.current.owner && ref.current.owner !== me) update(() => ({ owner: me, items: {} }));
    else if (!ref.current.owner) update((c) => ({ owner: me, items: Object.fromEntries(Object.entries(c.items).map(([k, t]) => [k, { ...t, dirty: true }])) }));
    let alive = true;
    const pull = async () => {
      const { data, error } = await supabase.from('thoughts').select('title_id, ep, title, body, visibility, spoiler, updated_at').eq('user_id', me);
      if (!alive || error) return;
      const server = new Map(((data ?? []) as Row[]).map((r) => [keyOf(r.title_id, r.ep), fromRow(r)]));
      update((c) => {
        const items: Record<string, Stored> = {};
        for (const [k, t] of server) items[k] = t;
        for (const [k, t] of Object.entries(c.items)) {
          const s = server.get(k);
          // Keep local changes that are newer than what's online; drop clean ones deleted elsewhere.
          if (t.dirty && (!s || Date.parse(t.at) >= Date.parse(s.at))) items[k] = t;
        }
        return { owner: me, items };
      });
      pushDirty();
    };
    pull();
    const onVisible = () => document.visibilityState === 'visible' && pull();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [me, account.session, update, pushDirty]);

  const save = useCallback(
    (t: Omit<Thought, 'at'>) => {
      const body = t.body.trim().slice(0, MAX_THOUGHT);
      const k = keyOf(t.titleId, t.ep);
      if (!body) {
        if (ref.current.items[k]) update((c) => ({ ...c, items: { ...c.items, [k]: { ...c.items[k], deleted: true, dirty: true, at: new Date().toISOString() } } }));
      } else {
        update((c) => ({ ...c, items: { ...c.items, [k]: { ...t, body, at: new Date().toISOString(), dirty: true } } }));
      }
      pushDirty();
    },
    [update, pushDirty],
  );

  const remove = useCallback(
    (titleId: string, ep = '') => {
      const k = keyOf(titleId, ep);
      if (!ref.current.items[k]) return;
      update((c) => ({ ...c, items: { ...c.items, [k]: { ...c.items[k], deleted: true, dirty: true, at: new Date().toISOString() } } }));
      pushDirty();
    },
    [update, pushDirty],
  );

  const api = useMemo<ThoughtsApi>(() => {
    const live = (t?: Stored) => (t && !t.deleted ? t : undefined);
    return {
      get: (titleId, ep = '') => live(cache.items[keyOf(titleId, ep)]),
      allFor: (titleId) => Object.values(cache.items).filter((t) => t.titleId === titleId && !t.deleted),
      save,
      remove,
    };
  }, [cache, save, remove]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useThoughts() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useThoughts must be used inside ThoughtsProvider');
  return ctx;
}
