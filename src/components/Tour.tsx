import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { navigate } from '../lib/router';
import { useLibrary } from '../state/library';
import { isPristine } from '../lib/sync';
import { Icon } from './Icon';

const SEEN_KEY = 'still-watching.tourSeen';
const OPEN_EVENT = 'still-watching:tour';

/** Replay the tour from anywhere (Profile has a row for it). */
export const openTour = () => window.dispatchEvent(new Event(OPEN_EVENT));

interface Slide {
  eyebrow: string;
  title: string;
  body: string;
  art: ReactNode;
}

const ARC = 'M 25 185 A 125 125 0 0 1 275 185';

const slides: Slide[] = [
  {
    eyebrow: 'Welcome',
    title: 'Everything you watch, in one place.',
    body: 'Track shows and movies, rate them, and share it all with friends.',
    art: (
      <div className="tour-art tour-art--logo">
        <span className="tour-ring" />
        <span className="tour-ring tour-ring--2" />
        <img src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" className="tour-logo" />
      </div>
    ),
  },
  {
    eyebrow: 'Track',
    title: 'Always know what’s next.',
    body: 'Tap once to mark an episode watched. New episodes show up on Home the week they air.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-upnext">
          <span className="tour-upnext__art" />
          <span className="tour-kicker">Up next</span>
          <span className="tour-line tour-line--title" />
          <span className="tour-upnext__ep">S2 · E4</span>
          <span className="tour-btn">
            <span className="tour-check">
              <Icon name="check" size={14} strokeWidth={3} />
            </span>
            Mark watched
          </span>
        </div>
        <div className="tour-chip tour-float tour-float--a">New episode Thursday</div>
      </div>
    ),
  },
  {
    eyebrow: 'Rate',
    title: 'Rate with one swipe.',
    body: 'Slide along the arc to rate, half-stars and all. Tap the number to lock it in. Rate whole shows or single episodes.',
    art: (
      <div className="tour-art tour-arc">
        <svg viewBox="0 0 300 210" className="tour-arc__svg" aria-hidden="true">
          <path d={ARC} className="tour-arc__track" />
          <path d={ARC} className="tour-arc__fill" pathLength={100} />
          <circle r="11" className="tour-arc__finger">
            <animateMotion dur="3.2s" repeatCount="indefinite" path={ARC} keyPoints="0;0.9;0.9" keyTimes="0;0.55;1" calcMode="spline" keySplines="0.4 0 0.2 1;0 0 1 1" />
          </circle>
        </svg>
        <div className="tour-arc__score">
          <span className="tour-arc__num">4.5</span>
          <span className="tour-arc__stars">★★★★½</span>
          <span className="tour-arc__lock">
            <Icon name="check" size={12} strokeWidth={3} /> Locked in
          </span>
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Lists',
    title: 'Lists that fill themselves.',
    body: 'Want to Watch, your own lists, lists shared with friends, and smart lists built from your ratings.',
    art: (
      <div className="tour-art">
        <div className="tour-fan">
          <span className="tour-poster tour-poster--1" />
          <span className="tour-poster tour-poster--2" />
          <span className="tour-poster tour-poster--3" />
        </div>
        <div className="tour-chip tour-float tour-float--b">★ Your 4+ Stars</div>
        <div className="tour-chip tour-float tour-float--c">Movie Night · shared</div>
      </div>
    ),
  },
  {
    eyebrow: 'Where to watch',
    title: 'Your services, first.',
    body: 'Pick the streaming services you have, and we’ll show what’s on them first.',
    art: (
      <div className="tour-art tour-services">
        {['Netflix', 'HBO Max', 'Hulu', 'Disney+', 'Prime Video', 'Apple TV+'].map((n, i) => (
          <span key={n} className={`tour-chip tour-service${i < 3 ? ' is-on' : ''}`} style={{ animationDelay: `${i * 70}ms` }}>
            {i < 3 && <Icon name="check" size={12} strokeWidth={3} />}
            {n}
          </span>
        ))}
      </div>
    ),
  },
  {
    eyebrow: 'Swap Lists',
    title: 'Swap recommendations.',
    body: 'Send friends what they should watch. Each friend gets a Swap List: what they picked for you, and what you picked for them.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-swap">
          <div className="tour-swap__tabs">
            <span className="is-on">For You · 3</span>
            <span>For Jess · 2</span>
          </div>
          <div className="tour-swap__row">
            <span className="tour-swap__poster tour-swap__poster--1" />
            <span className="tour-swap__text">
              <span className="tour-line" />
              <em>“Trust me on this one”</em>
              <b className="is-good">Rated ★4.5</b>
            </span>
          </div>
          <div className="tour-swap__row">
            <span className="tour-swap__poster tour-swap__poster--2" />
            <span className="tour-swap__text">
              <span className="tour-line tour-line--short" />
              <b>Not started yet</b>
            </span>
          </div>
        </div>
        <div className="tour-chip tour-float tour-float--e">
          <Icon name="send" size={12} /> Sent to Jess
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Chat',
    title: 'Talk about it. Spoiler-free.',
    body: 'Start a chat about any show. Messages from further ahead stay blurred until you catch up.',
    art: (
      <div className="tour-art tour-chat">
        <div className="tour-chat__head">You S1 E9 · Jess S1 E3</div>
        <div className="tour-bubble">Wait, who is that?!</div>
        <div className="tour-bubble tour-bubble--blur">
          <span>That twist in episode 9…</span>
          <em>Spoiler · tap to reveal</em>
        </div>
        <div className="tour-bubble tour-bubble--me">No spoilers, catching up tonight</div>
      </div>
    ),
  },
  {
    eyebrow: 'Flick Pick',
    title: 'Can’t decide? Swipe together.',
    body: 'Everyone swipes the same picks. When you all like the same one, it’s a match.',
    art: (
      <div className="tour-art">
        <div className="tour-swipe">
          <span className="tour-poster tour-poster--back" />
          <span className="tour-poster tour-poster--front">
            <span className="tour-yes">Yes!</span>
          </span>
        </div>
        <div className="tour-chip tour-chip--match tour-float tour-float--d">It’s a match!</div>
      </div>
    ),
  },
];

/** A short swipeable welcome tour. Shows once for brand-new people; replay it from Profile. */
export function Tour() {
  const lib = useLibrary();
  const [open, setOpen] = useState(() => {
    try {
      if (localStorage.getItem(SEEN_KEY)) return false;
    } catch {
      return false;
    }
    // New people only, and only when they land on Home (not an invite link).
    return (location.hash === '' || location.hash === '#/') && lib.shows.length === 0 && isPristine(lib as never);
  });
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

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  const close = (thenAdd = false) => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* fine */
    }
    setOpen(false);
    if (thenAdd && lib.shows.length === 0) navigate({ name: 'search' });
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
    <div className="tour" role="dialog" aria-modal="true" aria-label="Welcome tour">
      <div className="tour__top">
        <span className="tour__count">
          {i + 1} / {slides.length}
        </span>
        {!last && (
          <button type="button" className="tour__skip" onClick={() => close()}>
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
        <button type="button" className="tour__next" onClick={() => (last ? close(true) : go(i + 1))}>
          {last ? (lib.shows.length ? 'Let’s Go' : 'Get Started') : 'Next'}
          {!last && <Icon name="chevronRight" size={18} strokeWidth={2.4} />}
        </button>
      </div>
    </div>
  );
}
