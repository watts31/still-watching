/**
 * In-app alerts (the bell on Home). Built from data the app already has: friend requests, new
 * friends, Swap List recommendations, Flick Picks, shared-list adds, episodes out today, and
 * friends rating things you recommended. "Seen" is remembered on this phone.
 */
import { useEffect, useMemo, useState } from 'react';
import { navigate, type Route } from '../lib/router';
import { fmtStars, toStars } from '../lib/rating';
import { useAccount } from './account';
import { useCatalog } from './catalog';
import { useFriends, type Person } from './friends';
import { useLibrary } from './library';
import { rank, usePicks } from './picks';
import { useSharedLists } from './sharedLists';
import { useSwaps } from './swaps';

export interface Alert {
  id: string;
  at: string;
  text: string;
  icon: 'friends' | 'send' | 'spark' | 'lists' | 'play' | 'star';
  person?: Person;
  titleId?: string;
  go: Route;
}

const SEEN_KEY = 'still-watching.alertsSeenAt';
const FIRST_KEY = 'still-watching.alertsFirstSeen';
const CLEARED_KEY = 'still-watching.alertsClearedAt';
const HIDDEN_KEY = 'still-watching.alertsHidden';
const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* fine */
  }
};
const first = (p: Person) => p.name.split(' ')[0];
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function useAlerts() {
  const me = useAccount().userId;
  const fr = useFriends();
  const swaps = useSwaps();
  const picks = usePicks();
  const shared = useSharedLists();
  const lib = useLibrary();
  const { get } = useCatalog();
  const [seenAt, setSeenAt] = useState<string>(() => read(SEEN_KEY, ''));
  // Things with no timestamp of their own (requests, new friends) get the time we first noticed them.
  const [clearedAt, setClearedAt] = useState<string>(() => read(CLEARED_KEY, ''));
  const [hidden, setHidden] = useState<string[]>(() => read(HIDDEN_KEY, []));
  const [firstSeen, setFirstSeen] = useState<Record<string, string>>(() => read(FIRST_KEY, {}));

  const raw = useMemo(() => {
    const out: (Omit<Alert, 'at'> & { at?: string })[] = [];
    const name = (id: string) => get(id)?.title;

    for (const p of fr.incoming) out.push({ id: `req:${p.id}`, text: `${p.name} sent you a friend request`, icon: 'friends', person: p, go: { name: 'friends' } });
    for (const p of fr.friends) out.push({ id: `friend:${p.id}`, text: `You and ${first(p)} are now friends`, icon: 'friends', person: p, go: { name: 'friend', id: p.id } });

    for (const r of swaps.forMe()) {
      const p = fr.person(r.from);
      const t = name(r.titleId);
      if (p && t) out.push({ id: `rec:${r.id}`, at: r.at, text: `${first(p)} recommended ${t}${r.note ? `: “${r.note}”` : ''}`, icon: 'send', person: p, titleId: r.titleId, go: { name: 'swap', id: r.from } });
    }

    for (const pk of picks.picks) {
      if (pk.createdBy !== me) {
        const p = fr.person(pk.createdBy);
        if (p) out.push({ id: `pick:${pk.id}`, at: pk.createdAt, text: `${first(p)} started a Flick Pick with you`, icon: 'spark', person: p, go: { name: 'pick', id: pk.id } });
      }
      const top = rank(pk)[0];
      if (top?.match && pk.members.length > 1) {
        const t = name(top.titleId);
        if (t) out.push({ id: `match:${pk.id}:${top.titleId}`, text: `It’s a match: ${t}`, icon: 'spark', titleId: top.titleId, go: { name: 'pick', id: pk.id } });
      }
    }

    for (const l of shared.lists)
      for (const it of l.items.slice(0, 5)) {
        if (!it.addedBy || it.addedBy === me) continue;
        const p = fr.person(it.addedBy);
        const t = name(it.titleId);
        if (p && t) out.push({ id: `shared:${l.id}:${it.titleId}`, at: it.addedAt, text: `${first(p)} added ${t} to ${l.name}`, icon: 'lists', person: p, titleId: it.titleId, go: { name: 'shared', id: l.id } });
      }

    const today = localDay();
    for (const id of lib.shows) {
      if (!id.startsWith('tv-')) continue;
      const s = get(id);
      const ep = s?.episodes.find((e) => e.airDate === today);
      if (s && ep) out.push({ id: `ep:${id}:${ep.season}:${ep.number}`, at: `${today}T00:00:00`, text: `New episode of ${s.title} today: S${ep.season} E${ep.number}`, icon: 'play', titleId: id, go: { name: 'show', id } });
    }

    // Friends watching what you suggested: started, finished, then rated. Both sides can turn this off.
    if (lib.data.recAlerts !== false)
      for (const f of fr.friends) {
        const theirs = fr.libraryOf(f.id);
        if (!theirs || theirs.shareRecProgress === false) continue;
        for (const r of swaps.fromMe(f.id)) {
          const t = name(r.titleId);
          if (!t || theirs.quietTitles?.includes(r.titleId)) continue;
          const rating = theirs.ratings[r.titleId];
          const w = theirs.watched[r.titleId] ?? [];
          const isMovie = r.titleId.startsWith('movie-');
          const eps = get(r.titleId)?.episodes ?? [];
          const aired = eps.filter((e) => e.airDate && e.airDate <= today);
          const done = isMovie ? w.includes('movie') : aired.length > 0 && aired.every((e) => w.includes(`s${e.season}e${e.number}`));
          const ongoing = aired.length < eps.length;
          const base = { person: f, titleId: r.titleId, go: { name: 'swap', id: f.id } as Route };
          if (rating) out.push({ ...base, id: `rated:${f.id}:${r.titleId}:${rating}`, text: `${first(f)} rated ${t} ★${fmtStars(toStars(rating))} (you suggested it)`, icon: 'star' });
          else if (done) out.push({ ...base, id: `done:${f.id}:${r.titleId}`, text: isMovie ? `${first(f)} watched ${t}, your suggestion` : ongoing ? `${first(f)} caught up on ${t}, your suggestion` : `${first(f)} finished ${t}, your suggestion`, icon: 'play' });
          else if (w.length) out.push({ ...base, id: `started:${f.id}:${r.titleId}`, text: `${first(f)} started watching ${t}, your suggestion`, icon: 'play' });
        }
      }
    return out;
  }, [fr, swaps, picks.picks, shared.lists, lib.shows, lib.data.recAlerts, get, me]);

  // Stamp anything new without a time of its own.
  useEffect(() => {
    const missing = raw.filter((a) => !a.at && !firstSeen[a.id]);
    if (!missing.length) return;
    // The very first time (no history yet), don't flood the bell with old friendships.
    const now = Object.keys(firstSeen).length || seenAt ? new Date().toISOString() : new Date(0).toISOString();
    const next = { ...firstSeen };
    for (const a of missing) next[a.id] = now;
    const keep = Object.fromEntries(Object.entries(next).slice(-400));
    setFirstSeen(keep);
    write(FIRST_KEY, keep);
  }, [raw]); // eslint-disable-line react-hooks/exhaustive-deps

  const alerts: Alert[] = raw
    .map((a) => ({ ...a, at: a.at ?? firstSeen[a.id] ?? new Date().toISOString() }))
    .filter((a) => Date.now() - Date.parse(a.at) < 30 * 864e5 || a.id.startsWith('req:'))
    .filter((a) => a.at > clearedAt && !hidden.includes(a.id))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 40);
  const unread = alerts.filter((a) => a.at > seenAt).length;

  return {
    alerts,
    unread,
    seenAt,
    markSeen: () => {
      const now = new Date().toISOString();
      setSeenAt(now);
      write(SEEN_KEY, now);
    },
    open: (a: Alert) => navigate(a.go),
    /** Clear everything showing now; anything newer still comes in. */
    clearAll: () => {
      const now = new Date().toISOString();
      setClearedAt(now);
      write(CLEARED_KEY, now);
      setSeenAt(now);
      write(SEEN_KEY, now);
    },
    dismiss: (id: string) => {
      const next = [...new Set([...hidden, id])].slice(-300);
      setHidden(next);
      write(HIDDEN_KEY, next);
    },
  };
}
