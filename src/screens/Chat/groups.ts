import { MOVIE_KEY, type Show } from '../../data/types';
import { useAccount } from '../../state/account';
import { useChat, type Conversation } from '../../state/chat';
import { useFriends, type Person } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { furthest } from './chatUtils';

/** Everyone you chat with, grouped by who's in it: their general chat plus one chat per title. */
export interface ChatGroup {
  key: string;
  people: Person[];
  name: string;
  general?: Conversation;
  titles: Conversation[];
  finished: Conversation[];
  unread: number;
  latest: string;
}

export function useChatGroups(): ChatGroup[] {
  const chat = useChat();
  const me = useAccount().userId;
  const fr = useFriends();
  const byKey = new Map<string, ChatGroup>();
  for (const c of chat.conversations) {
    // One-on-one chats with someone you blocked are hidden.
    if (c.members.length <= 2 && c.members.some((m) => m.id !== me && fr.isBlocked(m.id))) continue;
    const key = chat.keyOf(c);
    let g = byKey.get(key);
    if (!g) {
      const people = c.members.filter((m) => m.id !== me);
      g = { key, people, name: '', titles: [], finished: [], unread: 0, latest: '' };
      byKey.set(key, g);
    }
    if (!c.titleId) {
      if (!g.general || c.isDirect) g.general = c; // the one-on-one wins over an unnamed group with the same person
    } else if (c.archived && !c.unread) g.finished.push(c);
    else g.titles.push(c);
    if (!c.archived || c.unread) {
      g.unread += c.unread;
      if (c.lastMessageAt > g.latest) g.latest = c.lastMessageAt;
    }
  }
  for (const g of byKey.values()) {
    if (!g.latest) g.latest = [g.general, ...g.finished].reduce((a, c) => (c && c.lastMessageAt > a ? c.lastMessageAt : a), '');
    const first = g.people.map((p) => p.name.split(' ')[0]);
    g.name =
      g.people.length === 1 ? g.people[0].name : g.general?.name ?? (first.length ? (first.length <= 2 ? first.join(' & ') : `${first.slice(0, -1).join(', ')} & ${first[first.length - 1]}`) : 'Just you');
    // New messages first, then most recent.
    g.titles.sort((a, b) => Number(b.unread > 0) - Number(a.unread > 0) || b.lastMessageAt.localeCompare(a.lastMessageAt));
  }
  return [...byKey.values()].sort((a, b) => b.latest.localeCompare(a.latest));
}

/** "You S2 E3 · Jess S2 E5" for a show; "Seen by You and Jess" for a movie. */
export function useProgressLine() {
  const lib = useLibrary();
  const fr = useFriends();
  const me = useAccount().userId;
  return (title: Show | undefined, titleId: string, people: Person[]) => {
    const watchedOf = (id: string) => new Set(id === me ? lib.watchedSet(titleId) : (fr.libraryOf(id)?.watched[titleId] ?? []));
    const everyone = [{ id: me ?? 'me', first: 'You' }, ...people.filter((p) => p.id !== me).map((p) => ({ id: p.id, first: p.name.split(' ')[0] }))];
    if (titleId.startsWith('movie-')) {
      const seen = everyone.filter((p) => watchedOf(p.id).has(MOVIE_KEY)).map((p) => p.first);
      if (!seen.length) return 'Nobody’s seen it yet';
      if (seen.length === everyone.length) return everyone.length === 2 ? 'You’ve both seen it' : 'Everyone’s seen it';
      return `Seen by ${seen.length <= 2 ? seen.join(' and ') : `${seen.slice(0, -1).join(', ')} and ${seen[seen.length - 1]}`}`;
    }
    return everyone
      .slice(0, 4)
      .map((p) => {
        const f = furthest(title, watchedOf(p.id));
        return `${p.first} ${f ? `S${f.season} E${f.episode}` : 'not started'}`;
      })
      .join(' · ');
  };
}
