import { useEffect } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { ago } from '../../lib/progress';
import { fmtStars, toStars } from '../../lib/rating';
import { navigate } from '../../lib/router';
import { parseTitleId, useCatalog } from '../../state/catalog';
import type { ActivityItem } from '../../state/friends';

const verb: Record<ActivityItem['kind'], string> = {
  rated: 'rated',
  watched: 'watched',
  finished: 'finished',
  started: 'started',
  top10: 'added to their Top 10',
};

/** Friend activity: "Jess rated The Bear ★4.5 · 2h". Tap to open the title. */
export function FeedList({ items, hideName = false }: { items: ActivityItem[]; hideName?: boolean }) {
  const { get, ensure } = useCatalog();
  useEffect(() => {
    for (const a of items) {
      const p = parseTitleId(a.titleId);
      if (p) ensure(p);
    }
  }, [items, ensure]);

  return (
    <ul className="friend-list">
      {items.map((a) => {
        const show = get(a.titleId);
        const title = show?.title || a.title;
        const hours = (Date.now() - Date.parse(a.at)) / 36e5;
        return (
          <li key={a.id}>
            <button type="button" className="friend-row" onClick={() => navigate({ name: 'show', id: a.titleId })}>
              <Avatar person={a.person} />
              <div className="friend-row__text">
                <span className="friend-row__line">
                  {!hideName && <strong>{a.person.name} </strong>}
                  {hideName ? verb[a.kind].replace(/^./, (c) => c.toUpperCase()) : verb[a.kind]} <strong>{title}</strong>
                </span>
                <span className="t-caption">
                  {a.kind === 'rated' && a.rating ? `★ ${fmtStars(toStars(a.rating))} · ` : ''}
                  {ago(hours)} ago
                </span>
              </div>
              {show && <Artwork art={show.artwork} kind="poster" size="w154" className="friend-row__thumb" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
