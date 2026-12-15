/**
 * A Chrono Collection: a franchise in story order, with your progress through it.
 * Marking a step here marks it watched everywhere in the app (same as on the movie's page).
 */
import { useEffect } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { PremiumTag, openPremium } from '../../components/Premium';
import { chronoById, type ChronoCollection } from '../../data/chrono';
import { MOVIE_KEY } from '../../data/types';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

/** Which steps you've watched, and the first one you haven't. */
export function useChronoProgress(c: ChronoCollection | undefined) {
  const lib = useLibrary();
  const seen = c ? c.steps.map((s) => !!lib.watched[s.id]?.includes(MOVIE_KEY)) : [];
  const done = seen.filter(Boolean).length;
  const next = seen.indexOf(false);
  return { seen, done, next: next < 0 ? null : next };
}

const hours = (min: number) => (min >= 90 ? `about ${Math.round(min / 60)} hours` : `${min} min`);

export function ChronoPage({ id }: { id: string }) {
  const c = chronoById(id);
  const lib = useLibrary();
  const account = useAccount();
  const { get, ensure } = useCatalog();
  const { seen, done, next } = useChronoProgress(c);

  useEffect(() => {
    for (const s of c?.steps ?? []) {
      const p = parseTitleId(s.id);
      if (p) ensure(p);
    }
  }, [c, ensure]);

  if (!c) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">Collection not found</h1>
      </main>
    );
  }

  const allowed = account.premium || account.isAdmin;
  const total = c.steps.length;
  const minutes = c.steps.reduce((m, s) => m + (get(s.id)?.runtimeMin ?? 0), 0);
  const left = c.steps.reduce((m, s, i) => m + (seen[i] ? 0 : get(s.id)?.runtimeMin ?? 0), 0);
  const hero = get(c.steps[next ?? total - 1].id);

  const toggle = (i: number) => {
    if (!allowed) return openPremium();
    const s = c.steps[i];
    const name = get(s.id)?.title ?? s.title;
    if (seen[i]) {
      lib.unmarkWatched(s.id, MOVIE_KEY);
      showToast(`Unmarked ${name}`, 3000, { label: 'Undo', run: () => lib.markWatched(s.id, MOVIE_KEY) });
    } else {
      lib.markWatched(s.id, MOVIE_KEY);
      showToast(done + 1 === total ? `That’s the whole saga, in story order` : `Marked ${name} watched`, 3000, {
        label: 'Undo',
        run: () => lib.unmarkWatched(s.id, MOVIE_KEY),
      });
    }
  };

  return (
    <main className="screen chrono">
      <header className="chrono__hero">
        <Artwork art={hero?.artwork ?? { tone: '#1a1c22' }} kind="backdrop" size="w1280" className="chrono__backdrop" priority />
        <button type="button" className="icon-btn chrono__back" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <div className="chrono__head">
          <span className="chrono__kicker">
            <Icon name="calendar" size={14} strokeWidth={2.4} /> Chrono Collection
          </span>
          <h1 className="chrono__title">{c.name}</h1>
          <p className="chrono__tagline">
            {c.tagline} · {total} films{minutes ? ` · ${hours(minutes)}` : ''}
          </p>
        </div>
      </header>

      <section className="chrono__progress" aria-label="Your progress">
        <div className="chrono__bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <i style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <p className="chrono__count">
          <b>
            {done} of {total}
          </b>{' '}
          watched{done < total && left ? ` · ${hours(left)} to go` : ''}
          {done === total && ' · Complete'}
        </p>
      </section>

      {!allowed && (
        <button type="button" className="chrono__locked" onClick={openPremium}>
          <PremiumTag />
          <span>Track your way through in story order with Premium.</span>
        </button>
      )}

      <p className="chrono__why">{c.why}</p>

      <ol className="chrono__steps">
        {c.steps.map((s, i) => {
          const t = get(s.id);
          const isNext = i === next;
          return (
            <li key={s.id} className={`chrono-step${seen[i] ? ' is-seen' : ''}${isNext ? ' is-next' : ''}`}>
              <span className="chrono-step__n" aria-hidden="true">
                {i + 1}
              </span>
              <button type="button" className="chrono-step__main" onClick={() => navigate({ name: 'show', id: s.id })}>
                <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" className="chrono-step__poster" />
                <span className="chrono-step__text">
                  {isNext && <span className="chrono-step__up">{done ? 'Up next' : 'Start here'}</span>}
                  <span className="chrono-step__title">{t?.title ?? s.title}</span>
                  <span className="chrono-step__meta">
                    Released {s.year}
                    {s.note ? ` · ${s.note}` : ''}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="chrono-step__check"
                aria-pressed={seen[i]}
                aria-label={seen[i] ? `Watched ${t?.title ?? s.title}. Tap to unmark` : `Mark ${t?.title ?? s.title} watched`}
                onClick={() => toggle(i)}
              >
                <Icon name="check" size={18} strokeWidth={3} />
              </button>
            </li>
          );
        })}
      </ol>

      <p className="chrono__source t-caption">{c.source} Marking a film here marks it watched everywhere.</p>
    </main>
  );
}
