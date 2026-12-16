/**
 * Friends: requests, invite links, what friends are watching (activity), and their ratings.
 * Everything here needs an account; signed out, it's simply empty.
 * Your own activity (rated, watched, started, finished) is posted as you log it.
 */
import { clearSnap, readSnap, writeSnap } from '../lib/snapshot';
import { notify } from '../lib/push';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MOVIE_KEY } from '../data/types';
import { appUrl, supabase } from '../lib/supabase';
import { showToast } from '../lib/toast';
import { statusOf } from '../lib/status';
import { useAccount } from './account';
import { kindOf, useCatalog } from './catalog';
import { isQuiet, normalize, useLibrary, type LibraryEvent, type LibraryState } from './library';

export interface Person {
  id: string;
  name: string;
  initials: string;
  avatarColor: string;
  /** Their @handle, once they've picked one. */
  username?: string;
}

/** Someone your friends know. */
export interface Suggestion {
  person: Person;
  mutual: number;
  /** One friend you share, by name. */
  via: string;
}

/** Usernames must be 3–20 lowercase letters, numbers, dots or underscores. */
export const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
export const cleanUsername = (u: string) => u.trim().toLowerCase().replace(/^@/, '');

export type ActivityKind = 'rated' | 'watched' | 'finished' | 'started' | 'top10' | 'added' | 'rewatched' | 'thought';

export interface ActivityItem {
  id: number;
  person: Person;
  kind: ActivityKind;
  titleId: string;
  title: string;
  /** 1–10 */
  rating?: number;
  /** For 'added': which list ("Weekend"); none = their watchlist. */
  listName?: string;
  /** For 'rewatched': their rating before the rewatch (1–10). */
  prevRating?: number;
  /** For 'thought': what they wrote, which episode ('' = the whole title), and whether it has spoilers. */
  text?: string;
  ep?: string;
  spoiler?: boolean;
  at: string;
}

/** A friend's shared thought on a title. */
export interface FriendThought {
  person: Person;
  titleId: string;
  ep: string;
  body: string;
  spoiler: boolean;
  at: string;
}

export interface FriendRating {
  person: Person;
  /** 1–10 */
  rating: number;
}

interface FriendsApi {
  ready: boolean;
  friends: Person[];
  incoming: Person[];
  outgoing: Person[];
  feed: ActivityItem[];
  /** A friend's whole library (ratings, watching, Top 10). */
  libraryOf: (id: string) => LibraryState | undefined;
  person: (id: string) => Person | undefined;
  ratingsFor: (titleId: string) => FriendRating[];
  /** Friends' shared thoughts on a title (and its episodes), newest first. */
  thoughtsFor: (titleId: string) => FriendThought[];
  /** Does this friend have Premium (for their badge)? */
  isPremium: (userId: string) => boolean;
  search: (q: string) => Promise<Person[]>;
  request: (id: string) => Promise<string | null>;
  accept: (id: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
  inviteLink: () => Promise<string | null>;
  /** Who sent an invite: their name, `null` if the code doesn't exist, or an error (lookup failed). */
  inviteInfo: (code: string) => Promise<{ name: string | null; error?: string }>;
  acceptInvite: (code: string) => Promise<{ name?: string; error?: string }>;
  refresh: () => Promise<void>;
  /** False until 10_usernames.sql has been run in Supabase. */
  usernamesReady: boolean;
  myUsername?: string;
  discoverable: boolean;
  suggestable: boolean;
  setUsername: (u: string) => Promise<string | null>;
  isTaken: (u: string) => Promise<boolean>;
  setPrivacy: (p: { discoverable?: boolean; suggestable?: boolean }) => Promise<string | null>;
  suggestions: Suggestion[];
  dismissSuggestion: (id: string) => void;
  /** People you've blocked (only you can see this). */
  blocked: Person[];
  isBlocked: (id: string) => boolean;
  /** Block: removes the friendship and stops requests and one-on-one messages between you. */
  block: (id: string) => Promise<string | null>;
  unblock: (id: string) => Promise<string | null>;
  /** Send a report to the app's owner. */
  report: (id: string, what: 'photo' | 'name' | 'bio' | 'message' | 'other', reason?: string) => Promise<string | null>;
}

const FriendsContext = createContext<FriendsApi | null>(null);

const COLORS = ['var(--avatar-1)', 'var(--avatar-2)', 'var(--avatar-3)', 'var(--avatar-4)'];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function toPerson(id: string, name?: string | null, username?: string | null): Person {
  // No name set: show their @username instead (so nobody is just "New friend").
  const n = name?.trim() || (username ? `@${username}` : 'New friend');
  const initials =
    n
      .replace(/^@/, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?';
  return { id, name: n, initials, avatarColor: COLORS[hash(id) % COLORS.length], username: username ?? undefined };
}

/** Friends' recent activity. Works before and after the list_name column exists (05_activity_added.sql). */
async function loadActivity(ids: string[]) {
  const q = (cols: string) => supabase.from('activity').select(cols).in('user_id', ids).order('created_at', { ascending: false }).limit(80);
  const full = await q('id, user_id, kind, title_id, title, rating, list_name, prev_rating, created_at');
  if (!full.error) return full;
  const res = await q('id, user_id, kind, title_id, title, rating, list_name, created_at');
  return res.error ? q('id, user_id, kind, title_id, title, rating, created_at') : res;
}

const PENDING_INVITE = 'still-watching.invite';
export const rememberInvite = (code: string) => {
  try {
    localStorage.setItem(PENDING_INVITE, code);
  } catch {
    /* ignore */
  }
};

/** What's kept from last time so Home can draw before the server answers. */
interface FriendsSnap {
  rows: Row[];
  people: Record<string, Person>;
  feed: ActivityItem[];
  thoughts: FriendThought[];
  premiumIds: string[];
  blockedIds: string[];
}

interface Row {
  requester: string;
  addressee: string;
  status: 'pending' | 'accepted';
}

export function FriendsProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const lib = useLibrary();
  const { get } = useCatalog();
  const me = account.userId;
  const meNow = useRef(me);
  meNow.current = me;
  // Start from what you saw last time (drawn instantly), then refresh from the server.
  const [snap] = useState(() => readSnap<FriendsSnap>('friends'));
  const [rows, setRows] = useState<Row[]>(() => snap?.data.rows ?? []);
  const [people, setPeople] = useState<Record<string, Person>>(() => snap?.data.people ?? {});
  const [libs, setLibs] = useState<Record<string, LibraryState>>({});
  const [feed, setFeed] = useState<ActivityItem[]>(() => snap?.data.feed ?? []);
  const [thoughts, setThoughts] = useState<FriendThought[]>(() => snap?.data.thoughts ?? []);
  const [premiumIds, setPremiumIds] = useState<string[]>(() => snap?.data.premiumIds ?? []);
  const [ready, setReady] = useState(() => !!snap);
  const premiumRef = useRef<string[]>(snap?.data.premiumIds ?? []);
  const [mine, setMine] = useState<{ ready: boolean; username?: string; discoverable: boolean; suggestable: boolean }>({ ready: false, discoverable: true, suggestable: true });
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>(() => snap?.data.blockedIds ?? []);
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('still-watching.dismissedSuggestions') ?? '[]');
    } catch {
      return [];
    }
  });

  // Your username and privacy settings, plus people you may know (needs 10_usernames.sql).
  const loadMine = useCallback(async () => {
    if (!me) return;
    const { data, error } = await supabase.from('profiles').select('username, discoverable, suggestable').eq('id', me).maybeSingle();
    if (error) return setMine({ ready: false, discoverable: true, suggestable: true });
    const d = (data ?? {}) as { username?: string | null; discoverable?: boolean; suggestable?: boolean };
    setMine({ ready: true, username: d.username ?? undefined, discoverable: d.discoverable ?? true, suggestable: d.suggestable ?? true });
    // People You May Know was removed: it showed friends-of-friends to people who didn't know them.
    setSuggestions([]);
  }, [me]);

  const refresh = useCallback(async () => {
    if (!me) return;
    loadMine();
    const [{ data: fr }, bl] = await Promise.all([supabase.from('friendships').select('requester, addressee, status'), supabase.from('blocks').select('blocked')]);
    const blockedIds = bl.error ? [] : ((bl.data ?? []) as { blocked: string }[]).map((b) => b.blocked);
    const list = (fr ?? []) as Row[];
    const other = (r: Row) => (r.requester === me ? r.addressee : r.requester);
    const ids = [...new Set([...list.map(other), ...blockedIds])];
    const friendIds = list.filter((r) => r.status === 'accepted').map(other);

    const [profiles, libraries, activity, shared] = await Promise.all([
      ids.length
        ? supabase
            .from('profiles')
            .select('id, name, username')
            .in('id', ids)
            .then((r) => (r.error ? supabase.from('profiles').select('id, name').in('id', ids) : r))
        : Promise.resolve({ data: [] }),
      friendIds.length ? supabase.from('libraries').select('user_id, data').in('user_id', friendIds) : Promise.resolve({ data: [] }),
      friendIds.length ? loadActivity(friendIds) : Promise.resolve({ data: [] }),
      // Friends' shared thoughts (18_thoughts.sql). Missing table: just none.
      friendIds.length
        ? supabase
            .from('thoughts')
            .select('user_id, title_id, ep, title, body, spoiler, updated_at')
            .in('user_id', friendIds)
            .eq('visibility', 'friends')
            .order('updated_at', { ascending: false })
            .limit(150)
        : Promise.resolve({ data: [], error: null }),
    ]);
    const ppl: Record<string, Person> = {};
    for (const id of ids) ppl[id] = toPerson(id);
    for (const p of (profiles.data ?? []) as unknown as { id: string; name: string; username?: string | null }[]) ppl[p.id] = toPerson(p.id, p.name, p.username);
    const lb: Record<string, LibraryState> = {};
    for (const l of (libraries.data ?? []) as { user_id: string; data: Partial<LibraryState> }[]) lb[l.user_id] = normalize(l.data);
    const items: ActivityItem[] = ((activity.data ?? []) as unknown as { id: number; user_id: string; kind: ActivityKind; title_id: string; title: string; rating: number | null; list_name?: string | null; prev_rating?: number | null; created_at: string }[]).map(
      (a) => ({ id: a.id, person: ppl[a.user_id] ?? toPerson(a.user_id), kind: a.kind, titleId: a.title_id, title: a.title, rating: a.rating ?? undefined, listName: a.list_name ?? undefined, prevRating: a.prev_rating ?? undefined, at: a.created_at }),
    );
    const sharedRows = (shared.error ? [] : (shared.data ?? [])) as { user_id: string; title_id: string; ep: string; title: string; body: string; spoiler: boolean; updated_at: string }[];
    const ft: FriendThought[] = sharedRows.map((t) => ({ person: ppl[t.user_id] ?? toPerson(t.user_id), titleId: t.title_id, ep: t.ep, body: t.body, spoiler: t.spoiler, at: t.updated_at }));
    // Thoughts show up in the feed too, mixed in by time.
    // Signed out or switched accounts while this was loading: throw it away.
    if (meNow.current !== me) return;
    const thoughtItems: ActivityItem[] = sharedRows.map((t, i) => ({
      id: -(i + 1),
      person: ppl[t.user_id] ?? toPerson(t.user_id),
      kind: 'thought',
      titleId: t.title_id,
      title: t.title,
      text: t.body,
      ep: t.ep,
      spoiler: t.spoiler,
      at: t.updated_at,
    }));
    items.push(...thoughtItems);
    items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    setThoughts(ft);
    // Friends with Premium (21_premium.sql). Missing function: just no badges.
    supabase.rpc('premium_friends').then(({ data, error }) => {
      const ids = error ? [] : ((data ?? []) as unknown[]).map((x) => (typeof x === 'string' ? x : String((x as Record<string, unknown>).premium_friends ?? '')));
      premiumRef.current = ids;
      setPremiumIds(ids);
    });
    setRows(list);
    setBlockedIds(blockedIds);
    setPeople(ppl);
    setLibs(lb);
    setFeed(items);
    setReady(true);
    writeSnap<FriendsSnap>('friends', me, { rows: list, people: ppl, feed: items.slice(0, 80), thoughts: ft.slice(0, 60), premiumIds: premiumRef.current, blockedIds });
  }, [me]);

  // Load when signed in; refresh when you come back to the app.
  useEffect(() => {
    // Still checking who's signed in: keep showing last time's copy.
    if (account.session === undefined) return;
    // Signed out, or a different account: drop the old copy.
    if (snap && snap.user !== me) clearSnap('friends');
    if (!me) {
      setRows([]);
      setPeople({});
      setLibs({});
      setFeed([]);
      setThoughts([]);
      setReady(false);
      return;
    }
    if (snap && snap.user !== me) {
      setRows([]);
      setPeople({});
      setFeed([]);
      setThoughts([]);
      setReady(false);
    }
    refresh();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [me, refresh, account.session === undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opened someone's invite link before signing in: accept it now.
  const acceptInvite = useCallback(
    async (code: string) => {
      const { data, error } = await supabase.rpc('accept_invite', { invite_code: code });
      if (error) return { error: /not found/i.test(error.message) ? 'That invite link isn’t valid anymore.' : `Couldn’t accept the invite: ${error.message}` };
      try {
        localStorage.removeItem(PENDING_INVITE);
      } catch {
        /* ignore */
      }
      await refresh();
      const id = data as string;
      const { data: p } = await supabase.from('profiles').select('id, name').eq('id', id).maybeSingle();
      return { name: toPerson(id, (p as { name?: string } | null)?.name).name };
    },
    [refresh],
  );

  useEffect(() => {
    if (!me) return;
    let code: string | null = null;
    try {
      code = localStorage.getItem(PENDING_INVITE);
    } catch {
      /* ignore */
    }
    if (code) acceptInvite(code).then((r) => showToast(r.error ?? `You and ${r.name ?? 'your friend'} are now friends`));
  }, [me, acceptInvite]);

  // Post your activity for friends. Ratings wait a few seconds so adjusting one posts it once.
  const getRef = useRef(get);
  getRef.current = get;
  const libRef = useRef(lib.data);
  libRef.current = lib.data;
  const pendingRatings = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const subscribe = lib.subscribe; // stable
  useEffect(() => {
    if (!me) return;
    const post = (kind: ActivityKind, titleId: string, rating?: number, listName?: string) => {
      if (isQuiet(libRef.current)) return; // Quiet mode: nothing goes to friends' feeds
      const title = getRef.current(titleId)?.title ?? '';
      const row = { kind, title_id: titleId, title, rating: rating ?? null, ...(listName ? { list_name: listName } : {}) };
      supabase
        .from('activity')
        .insert(row)
        .then(({ error }) => {
          // Before 14_decimal_ratings.sql the feed only takes whole numbers: post the nearest one.
          if (error && rating !== undefined && rating % 1) supabase.from('activity').insert({ ...row, rating: Math.round(rating) }).then(() => {});
        });
    };
    const timers = pendingRatings.current;
    const off = subscribe((e: LibraryEvent) => {
      // Rewatches stay off the feed until you finish; then one post with before → after.
      if (e.type === 'rewatched') {
        if (isQuiet(libRef.current) || e.after === undefined) return;
        const title = getRef.current(e.showId)?.title ?? '';
        supabase.from('activity').insert({ kind: 'rewatched', title_id: e.showId, title, rating: e.after, prev_rating: e.before ?? null }).then(() => {});
        return;
      }
      if ((e.type === 'mark' || e.type === 'rate') && e.rewatch) return;
      if (e.type === 'mark' && e.quiet) return; // back-filling old watches: don't flood friends' feeds
      if (e.type === 'listed') {
        const key = `${e.showId}|${e.top ? 'top' : e.listName ?? 'watchlist'}`;
        clearTimeout(timers.get(key));
        timers.delete(key);
        if (!e.added) return; // taken off within a few seconds: never posted
        timers.set(key, setTimeout(() => (timers.delete(key), e.top ? post('top10', e.showId) : post('added', e.showId, undefined, e.listName)), 6000));
        return;
      }
      if (e.type === 'rate') {
        clearTimeout(timers.get(e.showId));
        if (e.rating === null) return void timers.delete(e.showId);
        const rating = e.rating;
        timers.set(e.showId, setTimeout(() => (timers.delete(e.showId), post('rated', e.showId, rating)), 6000));
        return;
      }
      const added = e.keys.filter((k) => !e.before.includes(k));
      if (!added.length) return;
      if (kindOf(e.showId) === 'movie') {
        if (added.includes(MOVIE_KEY)) post('watched', e.showId);
        return;
      }
      if (e.before.length === 0) post('started', e.showId);
      const show = getRef.current(e.showId);
      const after = new Set([...e.before, ...added]);
      const wasDone = show?.loaded && statusOf(show, new Set(e.before), false) === 'finished';
      if (show?.loaded && !wasDone && statusOf(show, after, false) === 'finished') post('finished', e.showId);
    });
    return () => {
      off();
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, [me, subscribe]);

  const api = useMemo<FriendsApi>(() => {
    const other = (r: Row) => (r.requester === me ? r.addressee : r.requester);
    const pick = (f: (r: Row) => boolean) => rows.filter(f).map((r) => people[other(r)] ?? toPerson(other(r)));
    const friends = pick((r) => r.status === 'accepted').sort((a, b) => a.name.localeCompare(b.name));
    const incoming = pick((r) => r.status === 'pending' && r.addressee === me);
    const outgoing = pick((r) => r.status === 'pending' && r.requester === me);
    const done = (error: { message: string } | null) => (error ? 'Couldn’t update. Check your connection and try again.' : null);
    return {
      ready,
      friends,
      incoming,
      outgoing,
      feed: feed.filter((a) => !blockedIds.includes(a.person.id)),
      libraryOf: (id) => libs[id],
      person: (id) => people[id],
      ratingsFor: (titleId) =>
        friends.flatMap((p) => {
          const r = libs[p.id]?.ratings[titleId];
          return r ? [{ person: p, rating: r }] : [];
        }),
      isPremium: (userId) => premiumIds.includes(userId),
      thoughtsFor: (titleId) => thoughts.filter((t) => t.titleId === titleId && !blockedIds.includes(t.person.id)),
      search: async (q) => {
        const term = q.trim().replace(/[%,()]/g, '');
        if (term.replace(/^@/, '').length < 2 || !me) return [];
        const r = await supabase.rpc('search_people', { q: term });
        if (!r.error) return ((r.data ?? []) as { id: string; name: string; username: string | null }[]).map((p) => toPerson(p.id, p.name, p.username));
        // Before 10_usernames.sql: search by name.
        const { data } = await supabase.from('profiles').select('id, name').ilike('name', `%${term.replace(/_/g, '')}%`).neq('id', me).limit(20);
        return ((data ?? []) as { id: string; name: string }[]).filter((p) => p.name).map((p) => toPerson(p.id, p.name));
      },
      request: async (id) => {
        // They already asked you: just accept.
        if (incoming.some((p) => p.id === id)) {
          const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('requester', id).eq('addressee', me!);
          await refresh();
          return done(error);
        }
        const { error } = await supabase.from('friendships').insert({ addressee: id });
        if (!error) notify('request', { id });
        await refresh();
        return done(error);
      },
      accept: async (id) => {
        const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('requester', id).eq('addressee', me!);
        await refresh();
        return done(error);
      },
      remove: async (id) => {
        const { error } = await supabase.from('friendships').delete().or(`and(requester.eq.${me},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${me})`);
        await refresh();
        return done(error);
      },
      inviteLink: async () => {
        const { data, error } = await supabase.rpc('my_invite_code');
        return error || !data ? null : `${appUrl()}#/invite/${data as string}`;
      },
      inviteInfo: async (code) => {
        const { data, error } = await supabase.rpc('invite_info', { invite_code: code });
        if (error) return { name: null, error: `${error.message}${'code' in error && error.code ? ` (${String(error.code)})` : ''}` };
        return { name: (data as string | null) ?? null };
      },
      acceptInvite,
      refresh,
      usernamesReady: mine.ready,
      myUsername: mine.username,
      discoverable: mine.discoverable,
      suggestable: mine.suggestable,
      isTaken: async (u) => {
        const name = cleanUsername(u);
        const { data } = await supabase.from('profiles').select('id').eq('username', name).neq('id', me!).limit(1);
        return ((data ?? []) as unknown[]).length > 0;
      },
      setUsername: async (u) => {
        const name = cleanUsername(u);
        const { data: who } = await supabase.auth.getUser();
        if (who.user?.is_anonymous) return 'Save your account first, then you can pick a username.';
        if (!USERNAME_RE.test(name)) return 'Use 3–20 letters, numbers, dots or underscores.';
        const { error } = await supabase.from('profiles').update({ username: name }).eq('id', me!);
        if (error) return (error as { code?: string }).code === '23505' ? 'That username is taken.' : 'Couldn’t save. Try again.';
        setMine((m) => ({ ...m, username: name }));
        return null;
      },
      setPrivacy: async (p) => {
        setMine((m) => ({ ...m, ...p }));
        const { error } = await supabase.from('profiles').update(p).eq('id', me!);
        if (error) await loadMine();
        return error ? 'Couldn’t save. Try again.' : null;
      },
      suggestions: suggestions.filter((sg) => !dismissed.includes(sg.person.id) && !rows.some((r) => r.requester === sg.person.id || r.addressee === sg.person.id)),
      blocked: blockedIds.map((id) => people[id] ?? toPerson(id)),
      isBlocked: (id) => blockedIds.includes(id),
      block: async (id) => {
        const { error } = await supabase.from('blocks').insert({ blocked: id });
        if (error && !/duplicate/i.test(error.message)) return /relation|does not exist|schema cache/i.test(error.message) ? 'Blocking isn’t set up yet (13_blocking.sql).' : 'Couldn’t block. Try again.';
        await supabase.from('friendships').delete().or(`and(requester.eq.${me},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${me})`);
        setBlockedIds((b) => [...new Set([...b, id])]);
        await refresh();
        return null;
      },
      unblock: async (id) => {
        const { error } = await supabase.from('blocks').delete().eq('blocker', me!).eq('blocked', id);
        if (error) return 'Couldn’t unblock. Try again.';
        setBlockedIds((b) => b.filter((x) => x !== id));
        return null;
      },
      report: async (id, what, reason) => {
        const { error } = await supabase.from('reports').insert({ reported_user: id, what, reason: reason?.slice(0, 500) || null });
        return error ? 'Couldn’t send the report. Try again.' : null;
      },
      dismissSuggestion: (id) => {
        const next = [...new Set([...dismissed, id])].slice(-200);
        setDismissed(next);
        try {
          localStorage.setItem('still-watching.dismissedSuggestions', JSON.stringify(next));
        } catch {
          /* fine */
        }
      },
    };
  }, [me, rows, people, libs, feed, thoughts, premiumIds, ready, refresh, acceptInvite, mine, suggestions, dismissed, loadMine, blockedIds]);

  return <FriendsContext.Provider value={api}>{children}</FriendsContext.Provider>;
}

export function useFriends() {
  const ctx = useContext(FriendsContext);
  if (!ctx) throw new Error('useFriends must be used inside FriendsProvider');
  return ctx;
}
