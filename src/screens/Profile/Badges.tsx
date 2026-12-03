import { useState } from 'react';
import { BadgeMedal } from '../../components/BadgeMedal';
import { Sheet } from '../../components/Sheet';
import type { BadgeState } from '../../lib/badges';

/** Badges on your profile: earned ones first, then the rest with how close you are. */
export function Badges({ states }: { states: BadgeState[] }) {
  const [open, setOpen] = useState<BadgeState | null>(null);
  const earned = states.filter((s) => s.earned).length;
  const sorted = [...states].sort((a, b) => Number(b.earned) - Number(a.earned) || b.value / b.badge.target - a.value / a.badge.target);

  return (
    <section className="profile__section" aria-labelledby="badges-title">
      <div className="profile__section-head">
        <h2 id="badges-title" className="t-section-title">
          Badges
        </h2>
        <span className="t-caption">
          {earned} of {states.length}
        </span>
      </div>
      <ul className="badge-grid">
        {sorted.map((s) => (
          <li key={s.badge.id}>
            <button
              type="button"
              className={`badge-cell${s.earned ? ' is-earned' : ''}`}
              aria-label={`${s.badge.name}: ${s.earned ? 'earned' : `${s.value} of ${s.badge.target}`}`}
              onClick={() => setOpen(s)}
            >
              <BadgeMedal glyph={s.badge.glyph} earned={s.earned} progress={s.value / s.badge.target} />
              <span className="badge-cell__name">{s.badge.name}</span>
              <span className="badge-cell__sub">{s.earned ? 'Earned' : `${s.value.toLocaleString()} / ${s.badge.target.toLocaleString()}`}</span>
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <Sheet title={open.badge.name} subtitle={open.earned ? 'Earned' : 'Not yet'} onClose={() => setOpen(null)}>
          <div className="badge-detail">
            <BadgeMedal glyph={open.badge.glyph} earned={open.earned} progress={open.value / open.badge.target} size={112} />
            <p className="badge-detail__how">{open.badge.how}</p>
            {!open.earned && (
              <p className="t-caption">
                {open.value.toLocaleString()} of {open.badge.target.toLocaleString()} so far
              </p>
            )}
          </div>
        </Sheet>
      )}
    </section>
  );
}
