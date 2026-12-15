import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { THEMES } from '../lib/themes';
import { safeSet } from '../lib/storage';
import { useAccount } from '../state/account';
import { Icon } from './Icon';

/**
 * PREMIUM WELCOME: a What's New just for Premium accounts, shown once (per account, per phone)
 * the first time they open the app with Premium on. Covers everything Premium has, and what's coming.
 * Queued: stays off until LIVE is true. Admins can preview it any time from the Admin page.
 */
const LIVE = false;
const seenKey = (userId: string) => `still-watching.premiumWelcome.1.${userId}`;
const OPEN_EVENT = 'still-watching:premium-welcome';

/** Show it now (Admin → Preview). */
export const openPremiumWelcome = () => window.dispatchEvent(new Event(OPEN_EVENT));

interface Slide {
  eyebrow: string;
  title: string;
  body: string;
  art: ReactNode;
}

const HEAT = [0, 1, 3, 2, 0, 4, 2, 1, 2, 4, 3, 0, 1, 2, 3, 4, 4, 2, 0, 1, 3, 2, 1, 0, 2, 3, 4, 1];

const slides: Slide[] = [
  {
    eyebrow: 'Premium',
    title: 'Thanks for going Premium.',
    body: 'You’re one of the first. Here’s everything that’s now yours, and what’s on the way.',
    art: (
      <div className="tour-art tour-art--logo">
        <span className="tour-ring" />
        <span className="tour-ring tour-ring--2" />
        <span className="pw-badge">
          <Icon name="spark" size={44} strokeWidth={2} />
        </span>
      </div>
    ),
  },
  {
    eyebrow: 'Insights',
    title: 'Your watching, decoded.',
    body: 'A heatmap of your viewing, plus streaks, your busiest days, binges, the genres you really love, what kind of critic you are, and the people you watch most. Profile → Insights.',
    art: (
      <div className="tour-art">
        <div className="tour-card pw-heat">
          <span className="tour-kicker">Last 4 weeks</span>
          <div className="pw-heat__grid">
            {HEAT.map((v, i) => (
              <i key={i} style={{ opacity: v ? 0.2 + v * 0.2 : 0.08 }} />
            ))}
          </div>
          <span className="pw-heat__foot">
            <b>12-day</b> streak · Sundays are your night
          </span>
        </div>
        <div className="tour-chip tour-float tour-float--a">Your top genre: Drama</div>
      </div>
    ),
  },
  {
    eyebrow: 'Year in Review',
    title: 'Your year, as a story.',
    body: 'Your hours, your top five and the highlights of your year, one tap at a time. Share it with friends when you’re done. On your profile.',
    art: (
      <div className="tour-art">
        <div className="tour-card pw-story">
          <span className="pw-story__bars">
            <i className="is-done" />
            <i className="is-done" />
            <i />
            <i />
          </span>
          <span className="pw-story__year">2026</span>
          <span className="pw-story__big">412</span>
          <span className="pw-story__label">hours watched</span>
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Smart Lists',
    title: 'Lists that fill themselves.',
    body: 'Set the rules once, like “unwatched sci-fi on my services, under two hours,” and the list keeps itself up to date. Filter and sort any list the same way. In Lists.',
    art: (
      <div className="tour-art">
        <div className="tour-card pw-rules">
          <span className="tour-kicker">Smart list</span>
          <span className="pw-rules__name">Tonight’s Movie</span>
          <span className="pw-rules__chips">
            <span>Movies</span>
            <span>Unwatched</span>
            <span>Sci-Fi</span>
            <span>Under 2h</span>
            <span>On my services</span>
          </span>
        </div>
        <div className="tour-chip tour-float tour-float--c">Updates on its own</div>
      </div>
    ),
  },
  {
    eyebrow: 'Rewatch History',
    title: 'Every time through, remembered.',
    body: 'Rewatch a show or movie and your past ratings are saved, so you can see how your take changed each time. Profile → Rewatch History.',
    art: (
      <div className="tour-art">
        <div className="tour-card pw-rewatch">
          <span className="pw-rewatch__row">
            <span>1st watch</span>
            <b>3.5 ★</b>
          </span>
          <span className="pw-rewatch__row">
            <span>2nd watch</span>
            <b>4.2 ★</b>
          </span>
          <span className="pw-rewatch__row is-now">
            <span>3rd watch</span>
            <b>4.8 ★</b>
          </span>
        </div>
        <div className="tour-chip tour-float tour-float--a">▲ 1.3 since the first time</div>
      </div>
    ),
  },
  {
    eyebrow: 'Chrono Collections',
    title: 'Watch it in story order.',
    body: 'Whole franchises lined up the way the story happens, not the way they came out, with your progress as you go. Fast & Furious and the Wizarding World so far. In Lists.',
    art: (
      <div className="tour-art">
        <div className="tour-card pw-rewatch">
          <span className="pw-rewatch__row">
            <span>5 · Fast &amp; Furious 6</span>
            <b>✓</b>
          </span>
          <span className="pw-rewatch__row is-now">
            <span>6 · Tokyo Drift</span>
            <b>Up next</b>
          </span>
          <span className="pw-rewatch__row">
            <span>7 · Furious 7</span>
            <b> </b>
          </span>
        </div>
        <div className="tour-chip tour-float tour-float--a">Released 3rd, set 6th</div>
      </div>
    ),
  },
  {
    eyebrow: 'Appearance',
    title: 'Make it yours.',
    body: 'Seven accent colors and three backgrounds for the whole app. It follows your account to any phone. Settings → Appearance.',
    art: (
      <div className="tour-art">
        <div className="pw-swatches">
          {THEMES.map((t, i) => (
            <span key={t.id} className="pw-swatch" style={{ background: t.accent, animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Coming Soon',
    title: 'And there’s more on the way.',
    body: 'All included in your Premium, as soon as each one is ready. You’ll hear about them here first.',
    art: (
      <div className="tour-art">
        <div className="tour-card pw-soon">
          <span className="pw-soon__row">
            <b>More Chrono Collections</b>
            <span>More franchises in story order, shows and all</span>
          </span>
          <span className="pw-soon__row">
            <b>Discover filters</b>
            <span>Narrow Discover down to exactly what you’re in the mood for</span>
          </span>
          <span className="pw-soon__row">
            <b>Profile extras</b>
            <span>More ways to show off your taste on your profile</span>
          </span>
        </div>
      </div>
    ),
  },
];

/** Shown once to Premium accounts (when LIVE), and any time an admin previews it. */
export function PremiumWelcome() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);

  useEffect(() => {
    const show = () => {
      setI(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  // First time a Premium account opens the app: wait until the regular What's New (if any) is closed.
  useEffect(() => {
    if (!LIVE || !account.premium || !account.userId) return;
    try {
      if (localStorage.getItem(seenKey(account.userId))) return;
    } catch {
      return;
    }
    const t = window.setInterval(() => {
      if (!document.querySelector('.tour')) {
        window.clearInterval(t);
        setI(0);
        setOpen(true);
      }
    }, 1200);
    return () => window.clearInterval(t);
  }, [account.premium, account.userId]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  const close = () => {
    if (account.userId) safeSet(seenKey(account.userId), '1');
    setOpen(false);
  };
  const last = i === slides.length - 1;
  const go = (n: number) => setI(Math.max(0, Math.min(slides.length - 1, n)));
  const onDown = (e: PointerEvent) => {
    start.current = e.clientX;
  };
  const onMove = (e: PointerEvent) => {
    if (start.current !== null) setDrag(e.clientX - start.current);
  };
  const onUp = () => {
    if (drag < -50) go(i + 1);
    else if (drag > 50) go(i - 1);
    start.current = null;
    setDrag(0);
  };

  return (
    <div className="tour pw" role="dialog" aria-modal="true" aria-label="Welcome to Premium">
      <div className="tour__top">
        <span className="tour__count">
          Premium · {i + 1} / {slides.length}
        </span>
        {!last && (
          <button type="button" className="tour__skip" onClick={close}>
            Skip
          </button>
        )}
      </div>
      <div className="tour__viewport" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className={`tour__track${start.current !== null ? ' is-dragging' : ''}`} style={{ transform: `translateX(calc(${-i * 100}% + ${drag}px))` }}>
          {slides.map((s, n) => (
            <section key={s.eyebrow} className={`tour__slide${n === i ? ' is-active' : ''}`} aria-hidden={n !== i}>
              <div className="tour__art-wrap">{s.art}</div>
              <div className="tour__text">
                <span className="tour__eyebrow">{s.eyebrow}</span>
                <h2 className="tour__title">{s.title}</h2>
                <p className="tour__body">{s.body}</p>
              </div>
            </section>
          ))}
        </div>
      </div>
      <div className="tour__bottom">
        <div className="tour__dots" role="tablist" aria-label="Slides">
          {slides.map((s, n) => (
            <button key={s.eyebrow} type="button" role="tab" aria-selected={n === i} aria-label={s.eyebrow} className={`tour__dot${n === i ? ' is-on' : ''}`} onClick={() => go(n)} />
          ))}
        </div>
        <button type="button" className="tour__next" onClick={() => (last ? close() : go(i + 1))}>
          {last ? 'Got It' : 'Next'}
          {!last && <Icon name="chevronRight" size={18} strokeWidth={2.4} />}
        </button>
      </div>
    </div>
  );
}
