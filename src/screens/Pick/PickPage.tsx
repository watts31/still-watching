import { titleHold } from '../../components/TitleActions';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { WhereToWatchSheet } from '../../components/WhereToWatchSheet';
import type { Show } from '../../data/types';
import { describeSettings } from '../../lib/deck';
import { fmtPublic, fmtStars, toStars } from '../../lib/rating';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useCatalog } from '../../state/catalog';
import { useFriends } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { rank, usePicks, type Pick, type Vote } from '../../state/picks';
import { fmtRuntime } from '../Show/parts';
import { isMine, serviceName } from '../../lib/services';

const buzz = (ms = 10) => navigator.vibrate?.(ms);

/** A Flick Pick: swipe your cards, then see what the group picked. Matches pop up live. */
export function PickPage({ id }: { id: string }) {
  const picks = usePicks();
  const me = useAccount().userId;
  const pick = picks.get(id);
  const [seeResults, setSeeResults] = useState(false);
  const [match, setMatch] = useState<string | null>(null);

  // A new match (everyone flicked it): celebrate once.
  const matches = useMemo(() => (pick && pick.members.length > 1 ? rank(pick).filter((r) => r.match).map((r) => r.titleId) : []), [pick]);
  useEffect(() => {
    const key = `still-watching.pick.${id}.matches`;
    let shown: string[] = [];
    try {
      shown = JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[];
    } catch {
      /* ignore */
    }
    const fresh = matches.find((m) => !shown.includes(m));
    if (!fresh) return;
    sessionStorage.setItem(key, JSON.stringify([...shown, fresh]));
    buzz(40);
    setMatch(fresh);
  }, [matches, id]);

  if (!pick) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">{picks.ready ? 'Pick not found' : ' '}</h1>
        {picks.ready && <p>It may have been deleted.</p>}
      </main>
    );
  }

  const mine = (me && pick.votes[me]) || {};
  const left = pick.deck.filter((t) => mine[t] === undefined);
  const meDone = pick.members.find((m) => m.person.id === me)?.done;
  const swiping = !seeResults && left.length > 0 && !meDone;

  return (
    <main className="pick-page">
      <header className="pick-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <div className="pick-head__text">
          <span className="pick-head__title">Flick Pick</span>
          <span className="t-caption">{describeSettings(pick.settings)}</span>
        </div>
        <span className="pick-head__who">
          {pick.members.map((m) => (
            <span key={m.person.id} className={`pick-head__member${m.done ? ' is-done' : ''}`} title={`${m.person.name}${m.done ? ' is done' : ''}`}>
              <Avatar person={m.person} size={28} />
              {m.done && (
                <span className="pick-head__tick" aria-hidden="true">
                  <Icon name="check" size={10} strokeWidth={3.5} />
                </span>
              )}
            </span>
          ))}
        </span>
      </header>

      {swiping ? (
        <Deck pick={pick} left={left} onDone={() => picks.finish(id)} onPeek={() => setSeeResults(true)} />
      ) : (
        <Results pick={pick} onBack={left.length && !meDone ? () => setSeeResults(false) : undefined} />
      )}

      {match && <MatchOverlay titleId={match} onClose={() => setMatch(null)} />}
    </main>
  );
}

/* ---------- Swiping ---------- */

const THRESHOLD = 100;

function Deck({ pick, left, onDone, onPeek }: { pick: Pick; left: string[]; onDone: () => void; onPeek: () => void }) {
  const picks = usePicks();
  const { get } = useCatalog();
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<{ dir: 'left' | 'right' | 'up' } | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const start = useRef({ x: 0, y: 0 });
  const current = left[0];
  const next = left[1];
  const total = pick.deck.length;
  const doneCount = total - left.length;

  useEffect(() => {
    if (left.length === 0) onDone();
  }, [left.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = (dir: 'left' | 'right' | 'up') => {
    if (!current || leaving) return;
    buzz(dir === 'right' ? 18 : 10);
    setLeaving({ dir });
    const vote: Vote = dir === 'right' ? 2 : dir === 'up' ? 1 : 0;
    const titleId = current;
    // Let the card fly off, then record the vote (which brings up the next card).
    setTimeout(() => {
      picks.vote(pick.id, titleId, vote);
      setHistory((h) => [...h, titleId]);
      setLeaving(null);
      setDrag({ x: 0, y: 0, active: false });
    }, 220);
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    picks.unvote(pick.id, last); // the card comes back on top
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (leaving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY };
    setDrag({ x: 0, y: 0, active: true });
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.active) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const onUp = () => {
    if (!drag.active) return;
    if (drag.x > THRESHOLD) decide('right');
    else if (drag.x < -THRESHOLD) decide('left');
    else if (drag.y < -THRESHOLD && Math.abs(drag.x) < THRESHOLD) decide('up');
    else setDrag({ x: 0, y: 0, active: false });
  };

  const fly = leaving ? (leaving.dir === 'right' ? 'translate(140%, 0) rotate(18deg)' : leaving.dir === 'left' ? 'translate(-140%, 0) rotate(-18deg)' : 'translate(0, -140%)') : '';
  const transform = fly || `translate(${drag.x}px, ${Math.min(drag.y, 40)}px) rotate(${drag.x / 18}deg)`;
  const lean = leaving?.dir ?? (drag.x > 30 ? 'right' : drag.x < -30 ? 'left' : drag.y < -30 ? 'up' : null);
  const strength = leaving ? 1 : Math.min(1, Math.max(Math.abs(drag.x), drag.y < 0 ? -drag.y : 0) / THRESHOLD);

  return (
    <div className="deck">
      <div className="deck__progress">
        <span className="deck__bar">
          <span style={{ width: `${(doneCount / total) * 100}%` }} />
        </span>
        <span className="t-caption">
          {Math.min(doneCount + 1, total)} of {total}
        </span>
        <button type="button" className="section__link" onClick={onPeek}>
          Results so far
        </button>
      </div>

      <div className="deck__stack">
        {next && <Card titleId={next} show={get(next)} pick={pick} behind />}
        {current && (
          <div
            key={current}
            className={`deck__top${drag.active ? ' is-dragging' : ''}${leaving ? ' is-leaving' : ''}`}
            style={{ transform }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => setDrag({ x: 0, y: 0, active: false })}
          >
            <Card titleId={current} show={get(current)} pick={pick} />
            <span className={`stamp stamp--flick${lean === 'right' ? ' is-on' : ''}`} style={{ opacity: lean === 'right' ? strength : 0 }}>
              Flick it
            </span>
            <span className={`stamp stamp--nope${lean === 'left' ? ' is-on' : ''}`} style={{ opacity: lean === 'left' ? strength : 0 }}>
              Nope
            </span>
            <span className={`stamp stamp--ice${lean === 'up' ? ' is-on' : ''}`} style={{ opacity: lean === 'up' ? strength : 0 }}>
              Ice it
            </span>
          </div>
        )}
      </div>

      <div className="deck__actions">
        <button type="button" className="deck-btn deck-btn--small" aria-label="Undo" disabled={!history.length || Boolean(leaving)} onClick={undo}>
          <Icon name="undo" size={18} />
        </button>
        <button type="button" className="deck-btn deck-btn--nope" aria-label="Nope" onClick={() => decide('left')}>
          <Icon name="close" size={26} strokeWidth={2.4} />
        </button>
        <button type="button" className="deck-btn deck-btn--ice" aria-label="Ice it (maybe)" onClick={() => decide('up')}>
          <Icon name="ice" size={22} />
        </button>
        <button type="button" className="deck-btn deck-btn--flick" aria-label="Flick it" onClick={() => decide('right')}>
          <Icon name="check" size={28} strokeWidth={2.6} />
        </button>
      </div>
      <p className="deck__legend">
        <span>← Nope</span>
        <span>↑ Ice it (maybe)</span>
        <span>Flick it →</span>
      </p>
    </div>
  );
}

function Card({ titleId, show, pick, behind = false }: { titleId: string; show?: Show; pick: Pick; behind?: boolean }) {
  const fr = useFriends();
  const me = useAccount().userId;
  const why = useMemo(() => {
    // Why it's in the deck: who saved it or rated it.
    const others = pick.members.filter((m) => m.person.id !== me);
    const saved = others.filter((m) => fr.libraryOf(m.person.id)?.shows.includes(titleId)).map((m) => m.person.name.split(' ')[0]);
    const rated = fr.ratingsFor(titleId).filter((r) => pick.members.some((m) => m.person.id === r.person.id));
    if (rated.length) return `${rated[0].person.name.split(' ')[0]} rated it ★ ${fmtStars(toStars(rated[0].rating))}`;
    if (saved.length) return `On ${saved.join(' & ')}’s watchlist`;
    return null;
  }, [fr, pick, titleId, me]);
  const meta = [
    show?.year,
    show?.genres.slice(0, 2).join(', ') || undefined,
    show?.kind === 'movie' ? fmtRuntime(show.runtimeMin) : show?.episodes.length ? `${new Set(show.episodes.map((e) => e.season)).size} seasons` : undefined,
    show?.rating ? `★ ${fmtPublic(show.rating)}` : undefined,
  ].filter(Boolean);
  const mineServices = useLibrary().services;
  const streams = show?.watch?.stream ?? [];
  const yours = streams.filter((p) => isMine(p, mineServices));
  const where = (yours.length ? yours : streams).slice(0, 2).map(serviceName);

  return (
    <article className={`pick-card${behind ? ' is-behind' : ''}`} aria-hidden={behind}>
      <Artwork art={show?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w780" alt="" className="pick-card__art" priority={!behind} />
      <div className="pick-card__scrim" aria-hidden="true" />
      <div className="pick-card__info">
        {why && <span className="pick-card__why">{why}</span>}
        <h2 className="pick-card__title">{show?.title || ' '}</h2>
        <p className="pick-card__meta">
          {show?.kind === 'movie' && <span className="kind-tag kind-tag--movie">Movie</span>}
          {meta.join(' · ')}
        </p>
        {show?.overview && <p className="pick-card__overview">{show.overview}</p>}
        {where.length > 0 && <p className={`pick-card__where${yours.length ? ' is-yours' : ''}`}>{yours.length ? 'On your ' : 'On '}{where.join(', ')}</p>}
      </div>
    </article>
  );
}

/* ---------- Match ---------- */

function MatchOverlay({ titleId, onClose }: { titleId: string; onClose: () => void }) {
  const { get } = useCatalog();
  const show = get(titleId);
  const [where, setWhere] = useState(false);
  return (
    <div className="match" role="dialog" aria-modal="true" aria-label="It's a match">
      <div className="match__glow" aria-hidden="true" />
      <p className="match__eyebrow">Everyone flicked it</p>
      <h2 className="match__title">It’s a match!</h2>
      <div className="match__poster">
        <Artwork art={show?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w500" alt="" />
      </div>
      <p className="match__name">{show?.title}</p>
      <div className="match__actions">
        {show?.watch && (
          <Button variant="primary" grow onClick={() => setWhere(true)}>
            Where to Watch
          </Button>
        )}
        <Button variant="secondary" grow onClick={onClose}>
          Keep Swiping
        </Button>
      </div>
      {where && show && <WhereToWatchSheet show={show} onClose={() => setWhere(false)} />}
    </div>
  );
}

/* ---------- Results ---------- */

const voteIcon: Record<Vote, { icon: 'check' | 'ice' | 'close'; cls: string; label: string }> = {
  2: { icon: 'check', cls: 'is-flick', label: 'Flick it' },
  1: { icon: 'ice', cls: 'is-ice', label: 'Ice it' },
  0: { icon: 'close', cls: 'is-nope', label: 'Nope' },
};

function Results({ pick, onBack }: { pick: Pick; onBack?: () => void }) {
  const { get } = useCatalog();
  const lib = useLibrary();
  const picks = usePicks();
  const me = useAccount().userId;
  const [where, setWhere] = useState(false);
  const ranked = rank(pick);
  const top = ranked[0];
  const winner = top && top.score > 0 ? get(top.titleId) : undefined;
  const waiting = pick.members.filter((m) => !m.done && m.person.id !== me);
  const solo = pick.members.length === 1;

  return (
    <div className="results">
      {waiting.length > 0 && (
        <p className="results__waiting">
          Waiting on {waiting.map((m) => m.person.name.split(' ')[0]).join(' & ')}. Results update live.
        </p>
      )}
      {onBack && (
        <button type="button" className="pill-btn results__back" onClick={onBack}>
          Back to swiping
        </button>
      )}

      {winner && top ? (
        <section className="winner">
          <Artwork art={winner.artwork} kind="backdrop" size="w1280" className="winner__art" />
          <div className="winner__scrim" aria-hidden="true" />
          <div className="winner__body">
            <span className="winner__eyebrow">{top.match ? (solo ? 'Your pick' : 'It’s a match') : waiting.length ? 'Leading so far' : 'Tonight’s pick'}</span>
            <h2 className="winner__title">{winner.title}</h2>
            <p className="winner__meta">{top.match && !solo ? 'Everyone flicked it' : `${top.flicks} flick${top.flicks === 1 ? '' : 's'}`}</p>
            <div className="winner__actions">
              <Button variant="primary" onClick={() => setWhere(true)}>
                Where to Watch
              </Button>
              {!lib.has(winner.id) ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    lib.addShow(winner.id);
                    showToast(`Added ${winner.title} to ${winner.kind === 'movie' ? 'Movies to Watch' : 'Your Shows'}`);
                  }}
                >
                  Add to Watchlist
                </Button>
              ) : (
                <Button variant="secondary" {...titleHold(winner.id)} onClick={() => navigate({ name: 'show', id: winner.id })}>
                  Open
                </Button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <p className="results__none">{waiting.length ? 'No votes yet.' : 'Nothing got a yes this time. Try another mood?'}</p>
      )}

      <ol className="ranked">
        {ranked.map((r, i) => {
          const s = get(r.titleId);
          return (
            <li key={r.titleId} className={`ranked__row${r.match ? ' is-match' : ''}`}>
              <span className="ranked__n">{i + 1}</span>
              <button type="button" className="ranked__main" {...titleHold(r.titleId)} onClick={() => navigate({ name: 'show', id: r.titleId })}>
                <Artwork art={s?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w92" alt="" className="rank-row__poster" />
                <span className="rank-row__text">
                  <span className="t-row-title">{s?.title || ' '}</span>
                  <span className="ranked__votes">
                    {pick.members.map((m) => {
                      const v = pick.votes[m.person.id]?.[r.titleId];
                      return (
                        <span key={m.person.id} className={`vote-dot ${v === undefined ? 'is-pending' : voteIcon[v].cls}`} title={`${m.person.name}: ${v === undefined ? 'not yet' : voteIcon[v].label}`}>
                          {m.person.initials}
                          {v !== undefined && <Icon name={voteIcon[v].icon} size={9} strokeWidth={3.4} />}
                        </span>
                      );
                    })}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="results__foot">
        <Button variant="secondary" onClick={() => navigate({ name: 'pickNew' })}>
          Start Another
        </Button>
        <button
          type="button"
          className="section__link"
          onClick={async () => {
            await picks.remove(pick.id);
            navigate({ name: 'home' }, { replace: true });
          }}
        >
          {pick.createdBy === me ? 'Delete this pick' : 'Leave this pick'}
        </button>
      </div>
      {where && winner && <WhereToWatchSheet show={winner} onClose={() => setWhere(false)} />}
    </div>
  );
}
