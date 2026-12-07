import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { RatingScreen } from '../../components/RatingScreen';
import { Sheet } from '../../components/Sheet';
import { episodeKey, MOVIE_KEY } from '../../data/types';
import { epLabel, hasAired } from '../../lib/progress';
import { fmtStars, toStars, toStored } from '../../lib/rating';
import { useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

interface Snapshot {
  id: string;
  title: string;
  round: number;
  before?: number;
  after?: number;
  movers: { label: string; before: number; after: number }[];
}

/**
 * Watches for a finished rewatch. When you've seen it all again: rate it fresh (if you haven't yet),
 * then "Then vs Now": how your rating moved, and the episodes that changed most.
 */
export function RewatchReveal() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const [phase, setPhase] = useState<{ id: string; step: 'rate' } | { step: 'compare'; snap: Snapshot } | null>(null);
  const [snoozed, setSnoozed] = useState<string[]>([]);
  const committed = useRef(false);

  const done = Object.entries(lib.data.rewatch ?? {}).find(([id, rw]) => {
    if (snoozed.includes(id)) return false;
    if (id.startsWith('movie-')) return rw.watched.includes(MOVIE_KEY);
    const show = get(id);
    if (!show?.loaded) return false;
    const aired = show.episodes.filter((e) => hasAired(e));
    return aired.length > 0 && aired.every((e) => rw.watched.includes(episodeKey(e)));
  })?.[0];

  const libRef = useRef(lib);
  libRef.current = lib;
  const finish = (id: string, fresh?: number) => {
    const lib = libRef.current;
    const rw = lib.data.rewatch?.[id];
    const show = get(id);
    if (!rw) return setPhase(null);
    const old = lib.data.episodeRatings[id] ?? {};
    const movers = Object.entries(rw.episodeRatings)
      .filter(([k, v]) => old[k] !== undefined && old[k] !== v)
      .map(([k, v]) => {
        const ep = show?.episodes.find((e) => episodeKey(e) === k);
        return { label: ep ? `${epLabel(ep)}${ep.title ? ` · ${ep.title}` : ''}` : k.toUpperCase(), before: old[k], after: v };
      })
      .sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before))
      .slice(0, 3);
    const snap: Snapshot = { id, title: show?.title ?? 'it', round: rw.round, before: lib.data.ratings[id], after: fresh ?? rw.rating, movers };
    lib.finishRewatch(id);
    setPhase({ step: 'compare', snap });
  };

  useEffect(() => {
    if (phase || !done) return;
    committed.current = false;
    if (lib.data.rewatch?.[done]?.rating === undefined) setPhase({ id: done, step: 'rate' });
    else finish(done);
  }, [done, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!phase) return null;
  if (phase.step === 'rate') {
    const show = get(phase.id);
    return (
      <RatingScreen
        title={show?.title ?? ''}
        subtitle="Rewatch done. How was it this time?"
        art={show?.artwork ?? { tone: '#1a1c22' }}
        onCommit={(stars) => {
          committed.current = true;
          const stored = toStored(stars);
          lib.rate(phase.id, stored);
          // Let the rating land, then reveal.
          setTimeout(() => finish(phase.id, stored), 50);
        }}
        onClose={() => {
          if (committed.current) return;
          // Not now: ask again next time the app opens.
          setSnoozed((s) => [...s, phase.id]);
          setPhase(null);
        }}
      />
    );
  }

  const { snap } = phase;
  const diff = snap.before !== undefined && snap.after !== undefined ? Math.round((toStars(snap.after) - toStars(snap.before)) * 10) / 10 : undefined;
  const line =
    snap.after === undefined
      ? 'You didn’t re-rate it, so your rating stays the same.'
      : snap.before === undefined
        ? 'Now it has a rating.'
        : diff! > 0
          ? 'You liked it more this time.'
          : diff! < 0
            ? 'It didn’t hit the same this time.'
            : 'You feel exactly the same.';
  return (
    <Sheet title="Then vs Now" subtitle={`${snap.title} · Watch ${snap.round - 1} vs Watch ${snap.round}`} onClose={() => setPhase(null)}>
      <div className="reveal">
        <div className="reveal__scores">
          <div className="reveal__score">
            <span className="t-eyebrow">Then</span>
            <b>{snap.before !== undefined ? `★${fmtStars(toStars(snap.before))}` : '–'}</b>
          </div>
          <span className="reveal__arrow" aria-hidden="true">→</span>
          <div className="reveal__score is-now">
            <span className="t-eyebrow">Now</span>
            <b>{snap.after !== undefined ? `★${fmtStars(toStars(snap.after))}` : '–'}</b>
          </div>
        </div>
        {diff !== undefined && diff !== 0 && <p className={`reveal__delta ${diff > 0 ? 'is-up' : 'is-down'}`}>{diff > 0 ? `▲ ${diff.toFixed(1)}` : `▼ ${Math.abs(diff).toFixed(1)}`}</p>}
        <p className="reveal__line">{line}</p>
        {snap.movers.length > 0 && (
          <>
            <p className="reveal__head">Biggest changes</p>
            <ul className="reveal__movers">
              {snap.movers.map((m) => {
                const d = Math.round((toStars(m.after) - toStars(m.before)) * 10) / 10;
                return (
                  <li key={m.label}>
                    <span className="reveal__ep">{m.label}</span>
                    <span className="reveal__change">
                      ★{fmtStars(toStars(m.before))} → ★{fmtStars(toStars(m.after))}
                      <em className={d > 0 ? 'is-up' : 'is-down'}>{d > 0 ? `▲${d.toFixed(1)}` : `▼${Math.abs(d).toFixed(1)}`}</em>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <Button variant="primary" onClick={() => setPhase(null)}>
          Done
        </Button>
      </div>
    </Sheet>
  );
}
