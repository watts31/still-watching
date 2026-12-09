import { titleHold } from '../../components/TitleActions';
import { useEffect, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { ago } from '../../lib/progress';
import { fmtStars, toStars } from '../../lib/rating';
import { navigate } from '../../lib/router';
import { parseTitleId, useCatalog } from '../../state/catalog';
import type { ActivityItem } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { useChat } from '../../state/chat';
import { showToast } from '../../lib/toast';
import { MOVIE_KEY } from '../../data/types';
import { ThoughtText } from '../../components/ThoughtText';
import { epLabelFromKey } from '../../lib/progress';

const verb: Record<ActivityItem['kind'], string> = {
  rated: 'rated',
  watched: 'watched',
  finished: 'finished',
  started: 'started',
  top10: 'put in their Top 10',
  added: 'added',
  rewatched: 'rewatched',
  thought: 'shared thoughts on',
};

/** Adds only matter to you if you've rated or watched the title. */
export function relevantToMe(a: ActivityItem, lib: ReturnType<typeof useLibrary>) {
  if (a.kind !== 'added') return true;
  return Boolean(lib.ratings[a.titleId]) || lib.watchedSet(a.titleId).size > 0;
}

/** Friend activity: "Jess rated The Bear ★4.5 · 2h". Tap to open the title. */
export function FeedList({ items, hideName = false }: { items: ActivityItem[]; hideName?: boolean }) {
  const { get, ensure } = useCatalog();
  const lib = useLibrary();
  const chat = useChat();
  const [opening, setOpening] = useState<number | null>(null);
  useEffect(() => {
    for (const a of items) {
      const p = parseTitleId(a.titleId);
      if (p) ensure(p);
    }
  }, [items, ensure]);

  /** "You rated it ★4.5 · " / "You've seen it · " */
  const mine = (titleId: string) => {
    const r = lib.ratings[titleId];
    if (r) return <span className="feed-mine">You rated it ★ {fmtStars(toStars(r))} · </span>;
    const w = lib.watchedSet(titleId);
    if (w.has(MOVIE_KEY) || w.size > 0) return <span className="feed-mine">You’ve seen it · </span>;
    return null;
  };

  /** Have you seen what a thought is about? (Then its spoilers aren't spoilers to you.) */
  const seenIt = (titleId: string, ep?: string) => {
    const w = lib.watchedSet(titleId);
    if (ep) return w.has(ep);
    return w.has(MOVIE_KEY) || Boolean(lib.ratings[titleId]);
  };

  return (
    <ul className="friend-list">
      {items.map((a) => {
        const show = get(a.titleId);
        const title = show?.title || a.title;
        const hours = (Date.now() - Date.parse(a.at)) / 36e5;
        return (
          <li key={a.id}>
            <button type="button" className="friend-row" {...titleHold(a.titleId)} onClick={() => navigate({ name: 'show', id: a.titleId })}>
              <Avatar person={a.person} />
              <div className="friend-row__text">
                <span className="friend-row__line">
                  {!hideName && <strong>{a.person.name} </strong>}
                  {a.kind === 'top10' ? (hideName ? 'Put' : 'put') : hideName ? verb[a.kind].replace(/^./, (c) => c.toUpperCase()) : verb[a.kind]} <strong>{title}</strong>
                  {a.kind === 'added' && <> to {a.listName ? <strong>{a.listName}</strong> : 'their watchlist'}</>}
                  {a.kind === 'top10' && <> in their Top 10</>}
                  {a.kind === 'thought' && a.ep && <> · {epLabelFromKey(a.ep)}</>}
                </span>
                <span className="t-caption">
                  {a.kind === 'rated' && a.rating ? `★ ${fmtStars(toStars(a.rating))} · ` : ''}
                  {a.kind === 'rewatched' && a.rating ? `${a.prevRating ? `★ ${fmtStars(toStars(a.prevRating))} → ` : ''}★ ${fmtStars(toStars(a.rating))} · ` : ''}
                  {(a.kind === 'added' || a.kind === 'top10') && !hideName && mine(a.titleId)}
                  {ago(hours)} ago
                </span>
              </div>
              {show && <Artwork art={show.artwork} kind="poster" size="w154" className="friend-row__thumb" />}
            </button>
            {a.kind === 'thought' && a.text && (
              <div className="feed-thought">
                <ThoughtText body={a.text} spoiler={Boolean(a.spoiler)} seen={seenIt(a.titleId, a.ep)} clamp />
              </div>
            )}
            {(a.kind === 'added' || a.kind === 'top10') && !hideName && (lib.ratings[a.titleId] || lib.watchedSet(a.titleId).size > 0) && (
              <button
                type="button"
                className="pill-btn feed-chat"
                disabled={opening === a.id}
                onClick={async () => {
                  setOpening(a.id);
                  const res = await chat.openDirect(a.person.id);
                  setOpening(null);
                  if (res.id) navigate({ name: 'chat', id: res.id });
                  else showToast(res.error ?? 'Couldn’t open the chat');
                }}
              >
                Chat
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
