import { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Sheet } from '../../components/Sheet';
import { fmtPublic, fmtStars, toStars } from '../../lib/rating';
import { navigate } from '../../lib/router';
import type { FriendRating } from '../../state/friends';

interface RatingTrioProps {
  /** Your stored rating, 1–10. */
  mine?: number;
  /** TMDB average, 0–10. */
  everyone?: number;
  /** Friends who rated it. */
  friends?: FriendRating[];
  title?: string;
  onRate: () => void;
}

/** You · Friends · Everyone. Your rating is the only one in the accent color. */
export function RatingTrio({ mine, everyone, friends = [], title, onRate }: RatingTrioProps) {
  const [open, setOpen] = useState(false);
  const avg = friends.length ? friends.reduce((n, f) => n + f.rating, 0) / friends.length : 0;
  return (
    <>
    <div className="trio">
      <button type="button" className="trio__cell trio__cell--you" onClick={onRate} aria-label={mine ? `Your rating: ${fmtStars(toStars(mine))} stars. Change it` : 'Rate this show'}>
        <span className="t-eyebrow trio__label">You</span>
        {mine ? (
          <span className="t-stat trio__mine">
            <span className="trio__star">★</span>
            {fmtStars(toStars(mine))}
          </span>
        ) : (
          <span className="trio__rate">★ Rate</span>
        )}
      </button>
      {friends.length ? (
        <button type="button" className="trio__cell" onClick={() => setOpen(true)} aria-label={`Friends rated it ${fmtStars(toStars(avg))} stars on average. See who`}>
          <span className="t-eyebrow trio__label">Friends</span>
          <span className="t-stat">
            <span className="trio__star trio__star--friends">★</span>
            {fmtStars(Math.round(toStars(avg) * 10) / 10)}
          </span>
          <span className="trio__count">{friends.length === 1 ? friends[0].person.name.split(' ')[0] : `${friends.length} friends`}</span>
        </button>
      ) : (
        <div className="trio__cell">
          <span className="t-eyebrow trio__label">Friends</span>
          <span className="t-stat trio__empty">—</span>
        </div>
      )}
      <div className="trio__cell">
        <span className="t-eyebrow trio__label">Everyone</span>
        <span className="t-stat">
          {everyone ? (
            <>
              <span className="trio__star trio__star--muted">★</span>
              {fmtPublic(everyone)}
            </>
          ) : (
            '—'
          )}
        </span>
      </div>
    </div>
    {open && (
      <Sheet title="Friends’ ratings" subtitle={title} onClose={() => setOpen(false)}>
        <ul className="person-list">
          {[...friends].sort((a, b) => b.rating - a.rating).map((f) => (
            <li key={f.person.id} className="person-row">
              <button type="button" className="person-row__main" onClick={() => navigate({ name: 'friend', id: f.person.id })}>
                <Avatar person={f.person} size={40} />
                <span className="person-row__text">
                  <span className="t-row-title">{f.person.name}</span>
                </span>
              </button>
              <span className="person-row__rating">★ {fmtStars(toStars(f.rating))}</span>
            </li>
          ))}
        </ul>
      </Sheet>
    )}
    </>
  );
}
