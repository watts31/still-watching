interface RatingTrioProps {
  mine?: number;
  everyone?: number;
  onRate: () => void;
}

/** You · Friends · Everyone. Your rating is the only one in the accent color. */
export function RatingTrio({ mine, everyone, onRate }: RatingTrioProps) {
  return (
    <div className="trio">
      <button type="button" className="trio__cell trio__cell--you" onClick={onRate} aria-label={mine ? `Your rating: ${mine} out of 10. Change it` : 'Rate this show'}>
        <span className="t-eyebrow trio__label">You</span>
        {mine ? (
          <span className="t-stat trio__mine">
            {mine}
            <span className="trio__unit">/10</span>
          </span>
        ) : (
          <span className="trio__rate">★ Rate</span>
        )}
      </button>
      <div className="trio__cell">
        <span className="t-eyebrow trio__label">Friends</span>
        <span className="t-stat trio__empty" title="Friends arrive with accounts">
          —
        </span>
      </div>
      <div className="trio__cell">
        <span className="t-eyebrow trio__label">Everyone</span>
        <span className="t-stat">{everyone ? everyone.toFixed(1) : '—'}</span>
      </div>
    </div>
  );
}
