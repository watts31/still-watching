/**
 * A Chrono Collection: a franchise in story order, with your progress through it.
 * Steps can be movies, whole shows, seasons or single episodes. Marking a step here marks it
 * watched everywhere in the app (same as on the title's own page).
 */
import { useEffect } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { PremiumTag, openPremium } from '../../components/Premium';
import { chronoById, type ChronoCollection } from '../../data/chrono';
import { countLabel, stepState, type StepState } from '../../lib/chronoSteps';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

/** Each step's progress, how many are done, and the first one that isn't. */
export function useChronoProgress(c: ChronoCollection | undefined) {
  const lib = useLibrary();
  const { get, ensure } = useCatalog();
  useEffect(() => {
    for (const s of c?.steps ?? []) {
      const p = parseTitleId(s.id);
      if (p) ensure(p);
    }
  }, [c, ensure]);
  const states: StepState[] = c ? c.steps.map((s) => stepState(s, get(s.id), lib.watchedSet(s.id))) : [];
  const done = states.filter((x) => x.done).length;
  const next = states.findIndex((x) => !x.done && !x.upcoming);
  return { states, done, next: next < 0 ? null : next };
}

const hours = (min: number) => (min >= 90 ? `about ${Math.round(min / 60)} hours` : `${min} min`);

export function ChronoPage({ id }: { id: string }) {
  const c = chronoById(id);
  const lib = useLibrary();
  const account = useAccount();
  const { get } = useCatalog();
  const { states, done, next } = useChronoProgress(c);

  if (!c) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">Collection not found</h1>
      </main>
    );
  }

  const allowed = account.premium || account.isAdmin;
  const total = c.steps.length;
  const minutes = states.reduce((m, s) => m + s.minutes, 0);
  const left = states.reduce((m, s) => m + s.minutesLeft, 0);
  const hero = get(c.steps[next ?? total - 1].id);
  const nameOf = (i: number) => {
    const s = c.steps[i];
    const t = get(s.id)?.title ?? s.title;
    return states[i].part ? `${t}, ${states[i].part.split(' · ').slice(0, 2).join(' ')}` : t;
  };

  const toggle = (i: number) => {
    if (!allowed) return openPremium();
    const s = c.steps[i];
    const st = states[i];
    if (st.loading || st.upcoming) return;
    const watched = lib.watchedSet(s.id);
    if (st.done) {
      const keys = st.keys.filter((k) => watched.has(k));
      const dates = keys.map((k) => lib.watchDate(s.id, k));
      lib.unmarkWatched(s.id, keys);
      showToast(`Unmarked ${nameOf(i)}`, 3000, {
        label: 'Undo',
        run: () => {
          // Back exactly as it was, watch dates included.
          lib.markWatched(s.id, keys, { quiet: true, at: null });
          keys.forEach((k, n) => dates[n] && lib.setWatchDate(s.id, k, dates[n]!));
        },
      });
    } else {
      // Only what's still unwatched, so unmarking later can't touch more than this.
      const keys = st.keys.filter((k) => !watched.has(k));
      // The check itself is the feedback (tap again to undo), leaving room for the usual "Rate it?" prompt.
      lib.markWatched(s.id, keys.length === 1 ? keys[0] : keys);
      if (done + 1 === total) showToast(`That’s all ${total}, in story order`, 3500);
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
            {c.tagline} · {countLabel(c.steps)}
            {minutes ? ` · ${hours(minutes)}` : ''}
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
          const st = states[i];
          const isNext = i === next;
          const partial = st.isTv && !st.done && st.seen > 0 && st.keys.length > 1;
          const meta = [
            st.part,
            `${st.isTv && (s.season != null || s.episode != null) ? 'Aired' : 'Released'} ${s.year}`,
            st.isTv && st.keys.length > 1 ? (partial ? `${st.seen} of ${st.keys.length} episodes` : `${st.keys.length} episodes`) : '',
            st.upcoming ? 'Not out yet' : '',
            s.note ?? '',
          ].filter(Boolean);
          return (
            <li key={i} className={`chrono-step${st.done ? ' is-seen' : ''}${isNext ? ' is-next' : ''}${st.isTv ? ' is-tv' : ''}`}>
              <span className="chrono-step__n" aria-hidden="true">
                {i + 1}
              </span>
              <button type="button" className="chrono-step__main" onClick={() => navigate({ name: 'show', id: s.id })}>
                <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" className="chrono-step__poster" />
                <span className="chrono-step__text">
                  {isNext && <span className="chrono-step__up">{done ? 'Up next' : 'Start here'}</span>}
                  <span className="chrono-step__title">{t?.title ?? s.title}</span>
                  <span className="chrono-step__meta">{meta.join(' · ')}</span>
                  {partial && (
                    <span className="chrono-step__mini" aria-hidden="true">
                      <i style={{ width: `${(st.seen / st.keys.length) * 100}%` }} />
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                className={`chrono-step__check${partial ? ' is-partial' : ''}`}
                aria-pressed={st.done}
                disabled={st.loading || st.upcoming}
                aria-label={st.done ? `Watched ${nameOf(i)}. Tap to unmark` : `Mark ${nameOf(i)} watched`}
                onClick={() => toggle(i)}
              >
                <Icon name="check" size={18} strokeWidth={3} />
              </button>
            </li>
          );
        })}
      </ol>

      <p className="chrono__source t-caption">{c.source} Marking something here marks it watched everywhere.</p>
    </main>
  );
}
