import { titleHold } from '../../components/TitleActions';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Artwork } from '../../components/Artwork';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import type { Show } from '../../data/types';
import { fmtStars, toStars } from '../../lib/rating';
import { navigate } from '../../lib/router';
import { topCandidates } from '../../lib/stats';
import { useCatalog } from '../../state/catalog';
import { TOP_MAX, useLibrary } from '../../state/library';

const ROW = 68; // px, every edit row is this tall so dragging can work out positions

const move = (ids: string[], from: number, to: number) => {
  const next = [...ids];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};

/** Your all-time Top 10: a ranked poster row, with an edit mode to add, remove and drag to reorder. */
export function TopTen({ onFillFromRatings }: { onFillFromRatings?: () => void }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const titles = lib.top.map((id) => get(id)).filter((s): s is Show => Boolean(s));

  return (
    <section className="profile__section top10" aria-labelledby="top10-title">
      <div className="profile__section-head">
        <h2 id="top10-title" className="t-section-title">
          Your Top 10
        </h2>
        {(lib.top.length > 0 || editing) && (
          <button type="button" className="section__link" onClick={() => setEditing((e) => !e)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </div>

      {editing ? (
        <>
          <RankEditor ids={lib.top} onChange={lib.setTop} />
          {lib.top.length < TOP_MAX && (
            <button type="button" className="top10__add-row" onClick={() => setAdding(true)}>
              <span className="top10__add-icon">
                <Icon name="plus" size={18} strokeWidth={2.2} />
              </span>
              Add a title
              <span className="t-caption">
                {lib.top.length} of {TOP_MAX}
              </span>
            </button>
          )}
        </>
      ) : titles.length === 0 ? (
        <div className="top10__empty">
          <p>Your all-time favorite shows and movies, ranked. Friends will see them on your profile.</p>
          <div className="top10__empty-actions">
            {onFillFromRatings && (
              <Button variant="primary" onClick={onFillFromRatings}>
                Use My Top Rated
              </Button>
            )}
            <Button
              variant="secondary"
              icon={<Icon name="plus" size={18} strokeWidth={2.2} />}
              onClick={() => {
                setEditing(true);
                setAdding(true);
              }}
            >
              Choose
            </Button>
          </div>
        </div>
      ) : (
        <ol className="top10__rail">
          {titles.map((t, i) => (
            <li key={t.id} className="top10__item">
              <button type="button" className="top10__open" {...titleHold(t.id)} onClick={() => navigate({ name: 'show', id: t.id })} aria-label={`${i + 1}. ${t.title}`}>
                <span className="top10__rank" aria-hidden="true">
                  {i + 1}
                </span>
                <Artwork art={t.artwork} kind="poster" size="w342" alt="" className="top10__poster" />
              </button>
            </li>
          ))}
        </ol>
      )}

      {adding && <AddSheet onClose={() => setAdding(false)} />}
    </section>
  );
}

function RankEditor({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const { get } = useCatalog();
  const lib = useLibrary();
  const [drag, setDrag] = useState<{ from: number; dy: number } | null>(null);
  const startY = useRef(0);

  const target = drag ? Math.min(ids.length - 1, Math.max(0, drag.from + Math.round(drag.dy / ROW))) : -1;
  const offset = (i: number) => {
    if (!drag || i === drag.from) return 0;
    if (drag.from < target && i > drag.from && i <= target) return -ROW;
    if (drag.from > target && i >= target && i < drag.from) return ROW;
    return 0;
  };

  const onDown = (e: PointerEvent<HTMLButtonElement>, i: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    startY.current = e.clientY;
    setDrag({ from: i, dy: 0 });
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (drag) setDrag({ from: drag.from, dy: e.clientY - startY.current });
  };
  const onUp = () => {
    if (drag && target !== drag.from) onChange(move(ids, drag.from, target));
    setDrag(null);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
    if (to < 0 || to >= ids.length) return;
    e.preventDefault();
    onChange(move(ids, i, to));
  };

  if (ids.length === 0) return <p className="top10__hint">Add up to {TOP_MAX} shows and movies, then drag to rank them.</p>;

  return (
    <ol className={`rank-list${drag ? ' is-dragging' : ''}`} style={{ height: ids.length * ROW }}>
      {ids.map((id, i) => {
        const t = get(id);
        const mine = lib.ratings[id];
        const dragging = drag?.from === i;
        // While dragging, the number shows the spot each row will land in.
        const rank = !drag ? i + 1 : dragging ? target + 1 : i + 1 + Math.sign(offset(i));
        return (
          <li
            key={id}
            className={`rank-row${dragging ? ' is-lifted' : ''}`}
            style={{ transform: `translateY(${i * ROW + (dragging ? drag.dy : offset(i))}px)` }}
          >
            <span className="rank-row__num">{rank}</span>
            <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w92" alt="" className="rank-row__poster" />
            <span className="rank-row__text">
              <span className="t-row-title">{t?.title || ' '}</span>
              <span className="t-caption">
                {[t?.kind === 'movie' ? 'Movie' : 'Show', t?.year, mine ? `★ ${fmtStars(toStars(mine))}` : undefined].filter(Boolean).join(' · ')}
              </span>
            </span>
            <button type="button" className="rank-row__remove" aria-label={`Remove ${t?.title ?? 'title'}`} onClick={() => onChange(ids.filter((x) => x !== id))}>
              <Icon name="close" size={16} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className="rank-row__handle"
              aria-label={`Move ${t?.title ?? 'title'}, rank ${i + 1}. Use arrow keys.`}
              onPointerDown={(e) => onDown(e, i)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <Icon name="grip" size={20} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function AddSheet({ onClose }: { onClose: () => void }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  // Fixed when the sheet opens, so rows don't jump as you add.
  const [candidates] = useState(() => topCandidates(lib));
  const full = lib.top.length >= TOP_MAX;

  return (
    <Sheet title="Add to Top 10" subtitle={`${lib.top.length} of ${TOP_MAX} picked`} onClose={onClose}>
      {candidates.length === 0 ? (
        <p className="top10__hint">Add or rate some shows and movies first, then pick your favorites here.</p>
      ) : (
        <ul className="pick-titles">
          {candidates.map((id) => {
            const t = get(id);
            if (!t) return null;
            const on = lib.top.includes(id);
            const mine = lib.ratings[id];
            return (
              <li key={id}>
                <button
                  type="button"
                  className="pick-title"
                  role="checkbox"
                  aria-checked={on}
                  disabled={!on && full}
                  onClick={() => lib.setTop(on ? lib.top.filter((x) => x !== id) : [...lib.top, id])}
                >
                  <Artwork art={t.artwork} kind="poster" size="w92" alt="" className="rank-row__poster" />
                  <span className="rank-row__text">
                    <span className="t-row-title">{t.title || ' '}</span>
                    <span className="t-caption">
                      {[t.kind === 'movie' ? 'Movie' : 'Show', t.year, mine ? `★ ${fmtStars(toStars(mine))}` : undefined].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className={`pick-title__check${on ? ' is-on' : ''}`} aria-hidden="true">
                    {on && <Icon name="check" size={16} strokeWidth={2.6} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
