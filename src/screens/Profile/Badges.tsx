import { useState } from 'react';
import { BadgeMedal } from '../../components/BadgeMedal';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { howTo, isTiered, tierClass, tierLabel, TIERS, type BadgeState } from '../../lib/badges';

const nextClass = (s: BadgeState) => (s.maxed ? '' : tierClass(s, s.level + 1));

function Pips({ s }: { s: BadgeState }) {
  if (!isTiered(s.badge)) return null;
  return (
    <span className="badge-pips" aria-hidden="true">
      {s.badge.goals.map((_, i) => (
        <span key={i} className={`badge-pip${i < s.level ? ` is-on tier-${i + 1}` : ''}`} />
      ))}
    </span>
  );
}

/** Badges on your profile: highest tiers first, then the ones you're closest to. */
export function Badges({ states, limit, onSeeAll }: { states: BadgeState[]; limit?: number; onSeeAll?: () => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = states.find((s) => s.badge.id === openId);
  const tiersEarned = states.reduce((n, s) => n + s.level, 0);
  const tiersTotal = states.reduce((n, s) => n + s.badge.goals.length, 0);
  const sorted = [...states].sort((a, b) => b.level - a.level || b.toNext - a.toNext);

  return (
    <section className="profile__section" aria-labelledby="badges-title">
      <div className="profile__section-head">
        <h2 id="badges-title" className="t-section-title">
          Badges
        </h2>
        {onSeeAll ? (
          <button type="button" className="section__link" onClick={onSeeAll}>
            {tiersEarned} of {tiersTotal} · See all
          </button>
        ) : (
          <span className="t-caption">
            {tiersEarned} of {tiersTotal} earned
          </span>
        )}
      </div>
      <ul className="badge-grid">
        {(limit ? sorted.slice(0, limit) : sorted).map((s) => {
          const label = tierLabel(s);
          return (
            <li key={s.badge.id}>
              <button
                type="button"
                className={`badge-cell ${tierClass(s)}`}
                aria-label={`${s.badge.name}: ${label ?? 'not earned yet'}${s.nextGoal ? `, ${s.value} of ${s.nextGoal} to the next` : ''}`}
                onClick={() => setOpenId(s.badge.id)}
              >
                <BadgeMedal glyph={s.badge.glyph} tier={tierClass(s)} nextTier={nextClass(s)} progress={s.toNext} maxed={s.maxed} />
                <Pips s={s} />
                <span className="badge-cell__name">{s.badge.name}</span>
                <span className="badge-cell__sub">
                  {s.maxed ? label : `${s.value.toLocaleString()} / ${s.nextGoal!.toLocaleString()}`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {open && (
        <Sheet title={open.badge.name} subtitle={tierLabel(open) ?? 'Not earned yet'} onClose={() => setOpenId(null)}>
          <div className="badge-detail">
            <BadgeMedal glyph={open.badge.glyph} tier={tierClass(open)} nextTier={nextClass(open)} progress={open.toNext} maxed={open.maxed} size={112} />
            {open.nextGoal !== undefined ? (
              <p className="badge-detail__how">
                {isTiered(open.badge) && <span className={`tier-word tier-${open.level + 1}`}>{TIERS[open.level]}: </span>}
                {howTo(open.badge, open.nextGoal)}
              </p>
            ) : (
              <p className="badge-detail__how">{isTiered(open.badge) ? 'Top tier reached' : howTo(open.badge, open.badge.goals[0])}</p>
            )}
            {open.nextGoal !== undefined && (
              <p className="t-caption">
                {open.value.toLocaleString()} of {open.nextGoal.toLocaleString()} so far
              </p>
            )}
          </div>
          {isTiered(open.badge) && (
            <ol className="tier-ladder">
              {open.badge.goals.map((goal, i) => {
                const done = i < open.level;
                const current = i === open.level;
                return (
                  <li key={i} className={`tier-step tier-${i + 1}${done ? ' is-done' : ''}${current ? ' is-current' : ''}`}>
                    <span className="tier-step__dot" aria-hidden="true">
                      {done && <Icon name="check" size={12} strokeWidth={3} />}
                    </span>
                    <span className="tier-step__name">{TIERS[i]}</span>
                    <span className="tier-step__goal">{howTo(open.badge, goal)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </Sheet>
      )}
    </section>
  );
}
