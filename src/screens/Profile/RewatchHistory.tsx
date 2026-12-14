/**
 * Rewatch History (Premium): every rewatch in one place, and your biggest swings, where your
 * rating changed most from one watch to the next. Rewatches in progress keep old ratings hidden
 * when you chose that, so this page never spoils your own blind rewatch.
 */
import type { ReactNode } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { PremiumTag, openPremium, usePremium } from '../../components/Premium';
import { titleHold } from '../../components/TitleActions';
import type { Show } from '../../data/types';
import { fmtStars, toStars } from '../../lib/rating';
import { navigate } from '../../lib/router';
import { useCatalog } from '../../state/catalog';
import { useLibrary, type LibraryApi } from '../../state/library';

export interface Round {
  round: number;
  /** Stored rating (1–10), if you rated that watch. */
  rating?: number;
  /** When that watch's ratings were replaced by the next (ISO); missing for the latest. */
  until?: string;
}
export interface TitleRewatches {
  id: string;
  rounds: Round[];
  /** Last rated round minus the one before it, in stars. */
  swing?: number;
  /** Rewatching right now: which round. */
  inProgress?: number;
}

/** Everything you've rewatched (or are rewatching), with each round's rating. */
export function rewatchData(lib: LibraryApi): TitleRewatches[] {
  return lib.rewatchedIds.map((id) => {
    const past = lib.historyOf(id).map((p) => ({ round: p.round, rating: p.rating, until: p.until }));
    const rw = lib.rewatchOf(id);
    // The latest finished watch's rating lives in your ratings until a rewatch finishes; while a
    // rewatch is in progress it stays out of this page (it may be hidden from you on purpose).
    const rounds: Round[] = rw ? past : [...past, { round: past.length + 1, rating: lib.ratings[id] }];
    const rated = rounds.filter((r) => r.rating !== undefined);
    const swing = rated.length >= 2 ? toStars(rated[rated.length - 1].rating!) - toStars(rated[rated.length - 2].rating!) : undefined;
    return { id, rounds, swing, inProgress: rw?.round };
  });
}

const fmtSwing = (s: number) => `${s > 0 ? '+' : s < 0 ? '−' : '±'}${Math.abs(s).toFixed(1)}`;
const when = (iso?: string) => (iso ? new Date(iso).toLocaleDateString([], { month: 'short', year: 'numeric' }) : 'Now');

export function RewatchHistory() {
  const lib = useLibrary();
  const premium = usePremium();
  const { get } = useCatalog();
  const data = rewatchData(lib);

  if (!premium) {
    return (
      <section className="settings__section rwh-locked">
        <PremiumTag />
        <p className="t-section-title">Every rewatch, side by side</p>
        <p className="t-caption">See how your ratings changed from one watch to the next, and which titles swung the most. Part of Premium.</p>
        <button type="button" className="admin-btn is-primary" onClick={openPremium}>
          About Premium
        </button>
      </section>
    );
  }

  const swings = data.filter((d) => d.swing !== undefined && d.swing !== 0).sort((a, b) => Math.abs(b.swing!) - Math.abs(a.swing!));
  const now = data.filter((d) => d.inProgress);
  const done = data.filter((d) => d.rounds.length >= 2).sort((a, b) => Date.parse(b.rounds[b.rounds.length - 2]?.until ?? '0') - Date.parse(a.rounds[a.rounds.length - 2]?.until ?? '0'));
  const finished = data.reduce((n, d) => n + lib.historyOf(d.id).length, 0);
  const top = swings[0];

  if (!data.length) {
    return (
      <section className="settings__section rwh-empty">
        <Icon name="rewatch" size={28} strokeWidth={1.8} />
        <p className="t-section-title">No rewatches yet</p>
        <p className="t-caption">Start one from any title’s ⋯ menu. Your old ratings stay hidden until you finish, then you’ll see them here side by side.</p>
      </section>
    );
  }

  return (
    <div className="rwh">
      <section className="rwh__tiles">
        <div className="admin-stat">
          <strong>{finished}</strong>
          <span>Rewatches finished</span>
        </div>
        <div className="admin-stat">
          <strong>{now.length}</strong>
          <span>Rewatching now</span>
        </div>
        {top && (
          <div className="admin-stat rwh__top">
            <strong className={top.swing! > 0 ? 'is-up' : 'is-down'}>{fmtSwing(top.swing!)}</strong>
            <span>Biggest swing · {get(top.id)?.title ?? '…'}</span>
          </div>
        )}
      </section>

      {swings.length > 0 && (
        <Group title="Biggest Swings" hint="How much your rating moved on your latest rewatch">
          {swings.slice(0, 10).map((d) => (
            <TitleRow key={d.id} id={d.id} show={get(d.id)}>
              <span className="rwh__rounds">
                {d.rounds
                  .filter((r) => r.rating !== undefined)
                  .slice(-2)
                  .map((r) => `★ ${fmtStars(toStars(r.rating!))}`)
                  .join('  →  ')}
              </span>
              <span className={`rwh__swing ${d.swing! > 0 ? 'is-up' : 'is-down'}`}>{fmtSwing(d.swing!)}</span>
            </TitleRow>
          ))}
        </Group>
      )}

      {now.length > 0 && (
        <Group title="Rewatching Now">
          {now.map((d) => {
            const rw = lib.rewatchOf(d.id)!;
            return (
              <TitleRow key={d.id} id={d.id} show={get(d.id)}>
                <span className="rwh__rounds">
                  Round {rw.round} · started {when(rw.startedAt)}
                  {rw.blind ? ' · old ratings hidden' : ''}
                </span>
              </TitleRow>
            );
          })}
        </Group>
      )}

      {done.length > 0 && (
        <Group title="Every Rewatch">
          {done.map((d) => (
            <TitleRow key={d.id} id={d.id} show={get(d.id)} stacked>
              <ol className="rwh__timeline">
                {d.rounds.map((r, i) => (
                  <li key={r.round}>
                    <span className="rwh__round">{r.round === 1 ? 'First watch' : `Round ${r.round}`}</span>
                    <span className="rwh__rating">{r.rating !== undefined ? `★ ${fmtStars(toStars(r.rating))}` : 'Not rated'}</span>
                    {i > 0 && <span className="rwh__when">Finished {when(d.rounds[i - 1].until)}</span>}
                  </li>
                ))}
                {d.inProgress && (
                  <li className="is-now">
                    <span className="rwh__round">Round {d.inProgress}</span>
                    <span className="rwh__rating">In progress</span>
                  </li>
                )}
              </ol>
            </TitleRow>
          ))}
        </Group>
      )}
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rwh__group">
      <h2 className="t-section-title">{title}</h2>
      {hint && <p className="t-caption rwh__hint">{hint}</p>}
      <ul className="rwh__list">{children}</ul>
    </section>
  );
}

function TitleRow({ id, show, stacked, children }: { id: string; show?: Show; stacked?: boolean; children: ReactNode }) {
  return (
    <li>
      <button type="button" className={`rwh-row${stacked ? ' is-stacked' : ''}`} onClick={() => navigate({ name: 'show', id })} {...titleHold(id, show?.title)}>
        <Artwork art={show?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" alt="" className="rwh-row__poster" />
        <span className="rwh-row__text">
          <span className="rwh-row__title">{show?.title ?? '…'}</span>
          {children}
        </span>
      </button>
    </li>
  );
}
