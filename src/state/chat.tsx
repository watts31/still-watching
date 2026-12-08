/**
 * Chat with friends: one-on-one and groups, live. Messages can be tagged with a show or movie
 * (and how far you are); friends who haven't seen that far see the message blurred until they tap.
 */
import { notify } from '../lib/push';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAccount } from './account';
import { toPerson, useFriends, type Person } from './friends';

export interface SpoilerTag {
  titleId: string;
  season?: number;
  episode?: number;
  spoiler: boolean;
}

export interface Message {
  /** Server id; negative while sending. */
  id: number;
  conversationId: string;
  sender: string;
  body: string;
  tag?: SpoilerTag;
  at: string;
  failed?: boolean;
}

export interface Conversation {
  id: string;
  name?: string;
  isDirect: boolean;
  /** Set when the chat is about one show or movie. */
  titleId?: string;
  /** You tucked it away under "Finished". */
  archived: boolean;
  members: Person[];
  lastMessageAt: string;
  lastReadAt: string;
  last?: Message;
  unread: number;
}

interface ChatApi {
  ready: boolean;
  conversations: Conversation[];
  unreadTotal: number;
  get: (id: string) => Conversation | undefined;
  /** "Jess" for a one-on-one, the group's name, or "Jess, Sam & Alex". */
  titleOf: (c: Conversation) => string;
  messages: (id: string) => Message[] | undefined;
  load: (id: string) => Promise<void>;
  send: (id: string, body: string, tag?: SpoilerTag) => Promise<void>;
  markRead: (id: string) => void;
  /** Left the chat screen: new messages count as unread again. */
  close: (id: string) => void;
  openDirect: (friendId: string) => Promise<{ id?: string; error?: string }>;
  /** The chat about this title with exactly these friends: reuse it, or start it. */
  openTitle: (titleId: string, friendIds: string[]) => Promise<{ id?: string; error?: string }>;
  setArchived: (id: string, archived: boolean) => void;
  /** Who's in it besides you, as a stable key ("id1,id2"). Chats with the same people share a key. */
  keyOf: (c: Conversation) => string;
  createGroup: (name: string, friendIds: string[]) => Promise<{ id?: string; error?: string }>;
  rename: (id: string, name: string) => Promise<void>;
  leave: (id: string) => Promise<string | null>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<ChatApi | null>(null);

interface Row {
  id: number;
  conversation_id: string;
  sender: string;
  body: string;
  title_id: string | null;
  season: number | null;
  episode: number | null;
  spoiler: boolean | null;
  created_at: string;
}
const COLS = 'id, conversation_id, sender, body, title_id, season, episode, spoiler, created_at';

const toMessage = (r: Row): Message => ({
  id: r.id,
  conversationId: r.conversation_id,
  sender: r.sender,
  body: r.body,
  tag: r.title_id ? { titleId: r.title_id, season: r.season ?? undefined, episode: r.episode ?? undefined, spoiler: Boolean(r.spoiler) } : undefined,
  at: r.created_at,
});

export function ChatProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const fr = useFriends();
  const me = account.userId;
  const [convs, setConvs] = useState<Omit<Conversation, 'unread' | 'last'>[]>([]);
  const [msgs, setMsgs] = useState<Record<string, Message[]>>({});
  const [ready, setReady] = useState(false);
  const openChat = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!me) return;
    // Newer columns (title_id, archived) may not exist yet if 08_title_chats.sql hasn't run: fall back.
    let { data: cs, error } = await supabase.from('conversations').select('id, name, is_direct, title_id, last_message_at').order('last_message_at', { ascending: false });
    if (error) ({ data: cs, error } = await supabase.from('conversations').select('id, name, is_direct, last_message_at').order('last_message_at', { ascending: false }));
    if (error) return setReady(true);
    const ids = ((cs ?? []) as { id: string }[]).map((c) => c.id);
    const members0 = async () => {
      if (!ids.length) return { data: [] as unknown[] };
      const r = await supabase.from('conversation_members').select('conversation_id, user_id, last_read_at, archived').in('conversation_id', ids);
      return r.error ? supabase.from('conversation_members').select('conversation_id, user_id, last_read_at').in('conversation_id', ids) : r;
    };
    const [mem, recent] = await Promise.all([
      members0(),
      ids.length ? supabase.from('messages').select(COLS).in('conversation_id', ids).order('created_at', { ascending: false }).limit(300) : Promise.resolve({ data: [] }),
    ]);
    const members = (mem.data ?? []) as unknown as { conversation_id: string; user_id: string; last_read_at: string; archived?: boolean }[];
    const userIds = [...new Set(members.map((m) => m.user_id))];
    const { data: profiles } = userIds.length ? await supabase.from('profiles').select('id, name').in('id', userIds) : { data: [] };
    const names = new Map(((profiles ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));

    setConvs(
      ((cs ?? []) as unknown as { id: string; name: string | null; is_direct: boolean; title_id?: string | null; last_message_at: string }[]).map((c) => {
        const ms = members.filter((m) => m.conversation_id === c.id);
        return {
          id: c.id,
          name: c.name ?? undefined,
          isDirect: c.is_direct,
          titleId: c.title_id ?? undefined,
          archived: Boolean(ms.find((m) => m.user_id === me)?.archived),
          members: ms.map((m) => toPerson(m.user_id, m.user_id === me ? 'You' : names.get(m.user_id))),
          lastMessageAt: c.last_message_at,
          lastReadAt: ms.find((m) => m.user_id === me)?.last_read_at ?? c.last_message_at,
        };
      }),
    );
    // Keep what's loaded for open chats; fill in recent messages for the rest.
    const byConv: Record<string, Message[]> = {};
    for (const r of [...((recent.data ?? []) as Row[])].reverse()) (byConv[r.conversation_id] ??= []).push(toMessage(r));
    setMsgs((old) => {
      const next = { ...byConv };
      for (const [id, list] of Object.entries(old)) {
        const byId = new Map<number, Message>();
        for (const m of list) if (m.id > 0) byId.set(m.id, m);
        for (const m of byConv[id] ?? []) byId.set(m.id, m);
        const merged = [...byId.values()].sort((x, y) => x.at.localeCompare(y.at));
        next[id] = [...merged, ...list.filter((m) => m.id < 0)]; // still-sending ones stay at the end
      }
      return next;
    });
    setReady(true);
  }, [me]);

  // Load, then listen for new messages live; refresh when coming back to the app.
  useEffect(() => {
    if (!me) {
      setConvs([]);
      setMsgs({});
      setReady(false);
      return;
    }
    refresh();
    const channel = supabase
      .channel('chat-messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload: { new: Row }) => {
        const m = toMessage(payload.new);
        let known = true;
        setMsgs((old) => {
          const list = old[m.conversationId];
          if (!list) known = false;
          if (list?.some((x) => x.id === m.id)) return old;
          // My own message coming back: replace the "sending" copy.
          const pending = m.sender === me ? list?.findIndex((x) => x.id < 0 && x.body === m.body) ?? -1 : -1;
          const base = list ? (pending >= 0 ? list.filter((_, i) => i !== pending) : list) : [];
          return { ...old, [m.conversationId]: [...base, m] };
        });
        setConvs((cs) => {
          if (!cs.some((c) => c.id === m.conversationId)) known = false;
          return cs.map((c) =>
            c.id === m.conversationId ? { ...c, lastMessageAt: m.at, lastReadAt: openChat.current === c.id || m.sender === me ? m.at : c.lastReadAt } : c,
          );
        });
        if (!known) refresh(); // a new chat someone started with you
        if (openChat.current === m.conversationId && m.sender !== me) {
          supabase.from('conversation_members').update({ last_read_at: m.at }).eq('conversation_id', m.conversationId).eq('user_id', me).then(() => {});
        }
      })
      .subscribe();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [me, refresh]);

  // New friend accepted: they may have already started a chat.
  const friendCount = fr.friends.length;
  useEffect(() => {
    if (me && friendCount) refresh();
  }, [friendCount]); // eslint-disable-line react-hooks/exhaustive-deps

  const api = useMemo<ChatApi>(() => {
    const conversations: Conversation[] = convs
      .map((c) => {
        const list = msgs[c.id] ?? [];
        return { ...c, last: list[list.length - 1], unread: list.filter((m) => m.sender !== me && m.at > c.lastReadAt).length };
      })
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    const others = (c: Conversation) => c.members.filter((m) => m.id !== me);
    const keyOf = (c: Conversation) => others(c).map((p) => p.id).sort().join(',');
    const api: ChatApi = {
      ready,
      conversations,
      unreadTotal: conversations.reduce((n, c) => n + c.unread, 0),
      get: (id) => conversations.find((c) => c.id === id),
      titleOf: (c) => {
        if (c.name) return c.name;
        const names = others(c).map((p) => (c.isDirect ? p.name : p.name.split(' ')[0]));
        if (!names.length) return 'Just you';
        return names.length <= 2 ? names.join(' & ') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
      },
      messages: (id) => msgs[id],
      load: async (id) => {
        openChat.current = id;
        const { data } = await supabase.from('messages').select(COLS).eq('conversation_id', id).order('created_at', { ascending: false }).limit(150);
        const loaded = [...((data ?? []) as Row[])].reverse().map(toMessage);
        setMsgs((old) => ({ ...old, [id]: [...loaded, ...(old[id] ?? []).filter((m) => m.id < 0)] }));
      },
      send: async (id, body, tag) => {
        const text = body.trim().slice(0, 2000);
        if (!text || !me) return;
        const temp: Message = { id: -Date.now(), conversationId: id, sender: me, body: text, tag, at: new Date().toISOString() };
        setMsgs((old) => ({ ...old, [id]: [...(old[id] ?? []), temp] }));
        setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, lastMessageAt: temp.at, lastReadAt: temp.at } : c)));
        const { data, error } = await supabase
          .from('messages')
          .insert({ conversation_id: id, body: text, title_id: tag?.titleId ?? null, season: tag?.season ?? null, episode: tag?.episode ?? null, spoiler: tag?.spoiler ?? false })
          .select(COLS)
          .single();
        setMsgs((old) => {
          const list = old[id] ?? [];
          if (error || !data) return { ...old, [id]: list.map((m) => (m.id === temp.id ? { ...m, failed: true } : m)) };
          const real = toMessage(data as Row);
          notify('message', { id: String(real.id) });
          const without = list.filter((m) => m.id !== temp.id && m.id !== real.id);
          return { ...old, [id]: [...without, real] };
        });
      },
      markRead: (id) => {
        openChat.current = id;
        const now = new Date().toISOString();
        setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, lastReadAt: now } : c)));
        if (me) supabase.from('conversation_members').update({ last_read_at: now }).eq('conversation_id', id).eq('user_id', me).then(() => {});
      },
      close: (id) => {
        if (openChat.current === id) openChat.current = null;
      },
      openDirect: async (friendId) => {
        const { data, error } = await supabase.rpc('direct_chat', { friend: friendId });
        if (error || !data) return { error: 'Couldn’t open the chat. Try again.' };
        await refresh();
        return { id: data as string };
      },
      openTitle: async (titleId, friendIds) => {
        const want = [...friendIds].sort().join(',');
        const found = conversations.find((c) => c.titleId === titleId && keyOf(c) === want);
        if (found) {
          if (found.archived) api.setArchived(found.id, false);
          return { id: found.id };
        }
        const { data, error } = await supabase.from('conversations').insert({ name: null, is_direct: false, title_id: titleId }).select('id').single();
        if (error || !data) return { error: 'Couldn’t start the chat. Try again.' };
        const id = (data as { id: string }).id;
        if (friendIds.length) await supabase.from('conversation_members').insert(friendIds.map((u) => ({ conversation_id: id, user_id: u })));
        await refresh();
        return { id };
      },
      setArchived: (id, archived) => {
        setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, archived } : c)));
        if (me) supabase.from('conversation_members').update({ archived }).eq('conversation_id', id).eq('user_id', me).then(() => {});
      },
      keyOf,
      createGroup: async (name, friendIds) => {
        const { data, error } = await supabase.from('conversations').insert({ name: name.trim() || null, is_direct: false }).select('id').single();
        if (error || !data) return { error: 'Couldn’t start the chat. Try again.' };
        const id = (data as { id: string }).id;
        if (friendIds.length) await supabase.from('conversation_members').insert(friendIds.map((u) => ({ conversation_id: id, user_id: u })));
        await refresh();
        return { id };
      },
      rename: async (id, name) => {
        setConvs((cs) => cs.map((c) => (c.id === id ? { ...c, name: name.trim() || undefined } : c)));
        await supabase.from('conversations').update({ name: name.trim() || null }).eq('id', id);
      },
      leave: async (id) => {
        setConvs((cs) => cs.filter((c) => c.id !== id));
        const { error } = await supabase.from('conversation_members').delete().eq('conversation_id', id).eq('user_id', me!);
        if (error) await refresh();
        return error ? 'Couldn’t leave the chat. Try again.' : null;
      },
      refresh,
    };
    return api;
  }, [convs, msgs, ready, me, refresh]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useChat() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useChat must be used inside ChatProvider');
  return ctx;
}
