/**
 * Year in Review: your year as full-screen story slides (tap to move on, hold to pause).
 * 2026 is the launch year, so it uses everything logged since joining; later years use the diary.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MOVIE_KEY } from '../data/types';
import { computeInsights } from '../lib/insights';
import { fmtStars, toStars } from '../lib/rating';
import { imageUrl, personDetails } from '../lib/tmdb';
import { showToast } from '../lib/toast';
import { useCatalog } from '../state/catalog';
import { useLibrary } from '../state/library';
import { Artwork } from './Artwork';
import { Icon } from './Icon';

const SLIDE_MS = 6500;

let openYear: number | null = null;
const subs = new Set<() => void>();
const set = (v: number | null) => {
  openYear = v;
  subs.forEach((f) => f());
};
export const openYearInReview = (year = new Date().getFullYear()) => set(year);

export function YearInReviewHost() {
  const year = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => openYear,
  );
  return year ? <YearInReview year={year} onClose={() => set(null)} /> : null;
}

const hrs = (min: number) => Math.round(min / 60).toLocaleString();

function YearInReview({ year, onClose }: { year: number; onClose: () => void }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  const ins = useMemo(() => computeInsights(lib, get), [lib, get]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [actorPhoto, setActorPhoto] = useState<string>();
  const launchYear = year === 2026;

  // The year's highlights.
  const data = useMemo(() => {
    const shows = Object.entries(lib.watched)
      .filter(([id, k]) => !id.startsWith('movie-') && k.length)
      .sort((a, b) => b[1].length - a[1].length);
    const ratedMovies = Object.entries(lib.ratings)
      .filter(([id]) => id.startsWith('movie-'))
      .sort((a, b) => b[1] - a[1]);
    const top5 = Object.entries(lib.ratings)
      .filter(([, r]) => r >= 7) // 3.5★ and up: a top list, not a list of everything
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const movieCount = Object.values(lib.watched).filter((k) => k.includes(MOVIE_KEY)).length;
    return { topShow: shows[0], ratedMovies, top5, movieCount };
  }, [lib]);
  const actor = ins.people.actors[0];

  useEffect(() => {
    if (!actor) return;
    personDetails(actor.id)
      .then((d) => setActorPhoto(d.profilePath))
      .catch(() => {});
  }, [actor]);

  const t = ins.totals;
  const slides: { key: string; bg: string; body: ReactNode }[] = [];
  slides.push({
    key: 'intro',
    bg: 'linear-gradient(160deg, color-mix(in srgb, var(--accent) 70%, #000), #07080b 75%)',
    body: (
      <>
        <p className="yir-eyebrow">Still Watching?</p>
        <p className="yir-huge">{year}</p>
        <p className="yir-title">Your year in watching</p>
        {launchYear && <p className="yir-small">Our first year, so this covers everything since you joined. Next year’s will be even fuller.</p>}
      </>
    ),
  });
  if (t.minutes > 0)
    slides.push({
      key: 'hours',
      bg: 'linear-gradient(200deg, #1c2a6b, #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">You watched</p>
          <p className="yir-huge">{hrs(t.minutes)}</p>
          <p className="yir-title">hours</p>
          <p className="yir-small">
            {t.minutes / 1440 >= 1 ? `That’s ${(t.minutes / 1440).toFixed(1)} days, nonstop. ` : ''}
            {t.episodes.toLocaleString()} episodes and {data.movieCount} movie{data.movieCount === 1 ? '' : 's'}.
          </p>
        </>
      ),
    });
  if (data.topShow)
    slides.push({
      key: 'show',
      bg: 'linear-gradient(180deg, #3a1d5c, #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">Your show of the year</p>
          <Poster id={data.topShow[0]} />
          <p className="yir-title">{get(data.topShow[0])?.title ?? ''}</p>
          <p className="yir-small">{data.topShow[1].length} episodes watched</p>
        </>
      ),
    });
  if (data.ratedMovies[0])
    slides.push({
      key: 'movie',
      bg: 'linear-gradient(180deg, #5c2a12, #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">Your top movie</p>
          <Poster id={data.ratedMovies[0][0]} />
          <p className="yir-title">{get(data.ratedMovies[0][0])?.title ?? ''}</p>
          <p className="yir-small">You gave it ★ {fmtStars(toStars(data.ratedMovies[0][1]))}</p>
        </>
      ),
    });
  if (ins.taste.genres[0])
    slides.push({
      key: 'genre',
      bg: 'linear-gradient(200deg, #0f4a3a, #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">Your genre</p>
          <p className="yir-big">{ins.taste.genres[0].name}</p>
          <p className="yir-small">{hrs(ins.taste.genres[0].minutes)} hours of it</p>
          {ins.taste.genres.length > 1 && (
            <ol className="yir-rank">
              {ins.taste.genres.slice(1, 4).map((g, n) => (
                <li key={g.name}>
                  <span>{n + 2}</span>
                  {g.name}
                </li>
              ))}
            </ol>
          )}
        </>
      ),
    });
  if (ins.rhythm.dated >= 3 && (ins.rhythm.binge || ins.rhythm.longestStreak > 1))
    slides.push({
      key: 'rhythm',
      bg: 'linear-gradient(160deg, #55400c, #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">Your rhythm</p>
          {ins.rhythm.longestStreak > 1 && (
            <>
              <p className="yir-big">{ins.rhythm.longestStreak} days</p>
              <p className="yir-small">your longest streak in a row</p>
            </>
          )}
          {ins.rhythm.binge && (
            <p className="yir-line">
              Biggest binge: <b>{ins.rhythm.binge.count} episodes of {get(ins.rhythm.binge.id)?.title ?? 'one show'}</b> in a single day.
            </p>
          )}
          {(() => {
            const top = [...ins.rhythm.dayParts].sort((a, b) => b.minutes - a.minutes)[0];
            return top.minutes ? (
              <p className="yir-line">
                Mostly watched: <b>{top.label.toLowerCase()}</b>
              </p>
            ) : null;
          })()}
        </>
      ),
    });
  if (ins.critic.rated >= 3)
    slides.push({
      key: 'critic',
      bg: 'linear-gradient(200deg, #5c1630, #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">As a critic, you’re</p>
          <p className="yir-big">
            {ins.critic.vsCrowd === undefined ? 'just getting started' : ins.critic.vsCrowd <= -0.4 ? 'a tough one' : ins.critic.vsCrowd >= 0.4 ? 'easy to please' : 'right with the crowd'}
          </p>
          <p className="yir-small">
            ★ {fmtStars(ins.critic.avg ?? 0)} average across {ins.critic.rated} titles
            {ins.critic.episodeRatings ? ` and ${ins.critic.episodeRatings} episodes` : ''}
          </p>
        </>
      ),
    });
  if (data.top5.length >= 3)
    slides.push({
      key: 'top5',
      bg: 'linear-gradient(180deg, color-mix(in srgb, var(--accent) 45%, #000), #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">Your top {data.top5.length}</p>
          <ol className="yir-top">
            {data.top5.map(([id, r], n) => (
              <li key={id} style={{ animationDelay: `${n * 120}ms` }}>
                <span className="yir-top__n">{n + 1}</span>
                <Artwork art={get(id)?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" alt="" className="yir-top__poster" />
                <span className="yir-top__title">{get(id)?.title ?? ''}</span>
                <span className="yir-top__r">★ {fmtStars(toStars(r))}</span>
              </li>
            ))}
          </ol>
        </>
      ),
    });
  if (actor)
    slides.push({
      key: 'actor',
      bg: 'linear-gradient(200deg, #12405c, #07080b 70%)',
      body: (
        <>
          <p className="yir-eyebrow">You couldn’t get enough of</p>
          <span className="yir-face">{actorPhoto ? <img src={imageUrl(actorPhoto, 'w342')} alt="" /> : actor.name[0]}</span>
          <p className="yir-title">{actor.name}</p>
          <p className="yir-small">in {actor.titles} things you watched</p>
        </>
      ),
    });
  const summary = [
    t.minutes ? `${hrs(t.minutes)} hours watched` : null,
    data.topShow ? `Show: ${get(data.topShow[0])?.title}` : null,
    data.ratedMovies[0] ? `Movie: ${get(data.ratedMovies[0][0])?.title}` : null,
    ins.taste.genres[0] ? `Genre: ${ins.taste.genres[0].name}` : null,
  ].filter(Boolean) as string[];
  slides.push({
    key: 'wrap',
    bg: 'linear-gradient(160deg, color-mix(in srgb, var(--accent) 60%, #000), #07080b 80%)',
    body: (
      <>
        <p className="yir-eyebrow">That’s a wrap on {year}</p>
        <div className="yir-card">
          <p className="yir-card__year">{year}</p>
          {summary.map((l) => (
            <p key={l}>{l}</p>
          ))}
          <p className="yir-card__brand">Still Watching?</p>
        </div>
        <button
          type="button"
          className="yir-share"
          onClick={async (e) => {
            e.stopPropagation();
            const text = `My ${year} on Still Watching?\n${summary.join('\n')}`;
            try {
              if (navigator.share) await navigator.share({ text });
              else {
                await navigator.clipboard.writeText(text);
                showToast('Copied. Paste it anywhere');
              }
            } catch {
              /* closed the share sheet */
            }
          }}
        >
          <Icon name="send" size={18} strokeWidth={2.2} /> Share
        </button>
      </>
    ),
  });

  const last = slides.length - 1;
  const cur = Math.min(i, last);

  // Auto-advance (paused while you hold, and on the last slide).
  useEffect(() => {
    if (paused || cur === last) return;
    const id = setTimeout(() => setI(cur + 1), SLIDE_MS);
    return () => clearTimeout(id);
  }, [cur, paused, last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI((n) => Math.min(last, n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [last, onClose]);

  const down = useRef(0);
  const slide = slides[cur];
  return createPortal(
    <div
      className="yir"
      role="dialog"
      aria-modal="true"
      aria-label={`Your ${year} in watching`}
      style={{ background: slide.bg }}
      onPointerDown={() => {
        down.current = Date.now();
        setPaused(true);
      }}
      onPointerUp={(e) => {
        setPaused(false);
        if (Date.now() - down.current > 350) return; // that was a hold, not a tap
        const x = e.clientX / window.innerWidth;
        setI((n) => (x < 0.3 ? Math.max(0, n - 1) : Math.min(last, n + 1)));
      }}
    >
      <div className="yir-bars" aria-hidden="true">
        {slides.map((s, n) => (
          <span key={s.key} className="yir-bars__bar">
            <i className={n < cur ? 'is-done' : n === cur ? `is-now${paused ? ' is-paused' : ''}` : ''} style={n === cur ? { animationDuration: `${SLIDE_MS}ms` } : undefined} />
          </span>
        ))}
      </div>
      <button
        type="button"
        className="yir-close"
        aria-label="Close"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={onClose}
      >
        <Icon name="close" size={22} strokeWidth={2.2} />
      </button>
      <div key={slide.key} className="yir-slide">
        {slide.body}
      </div>
      <p className="yir-hint" aria-hidden="true">
        {cur === 0 ? 'Tap to continue' : ''}
      </p>
    </div>,
    document.body,
  );
}

function Poster({ id }: { id: string }) {
  const { get } = useCatalog();
  return <Artwork art={get(id)?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" alt="" className="yir-poster" />;
}
