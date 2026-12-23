import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { safeSet } from '../lib/storage';
import { navigate } from '../lib/router';
import { useLibrary } from '../state/library';
import { isPristine } from '../lib/sync';
import { Icon } from './Icon';
import { Artwork } from './Artwork';
import { BadgeMedal } from './BadgeMedal';
import { parseTitleId, useCatalog } from '../state/catalog';

// Real titles for the illustrations (TMDB ids): a mix of shows and movies.
const T = {
  leftovers: 'tv-54344',
  maniac: 'tv-73411',
  severance: 'tv-95396',
  bear: 'tv-136315',
  dune: 'movie-693134',
  oppenheimer: 'movie-872585',
  interstellar: 'movie-157336',
  barbie: 'movie-346698',
  dune1: 'movie-438631',
};
const TOUR_IDS = Object.values(T);

function Poster({ id, className }: { id: string; className: string }) {
  const { get } = useCatalog();
  return <Artwork art={get(id)?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" className={`tour-img ${className}`} />;
}
function Backdrop({ id, className }: { id: string; className: string }) {
  const { get } = useCatalog();
  return <Artwork art={get(id)?.artwork ?? { tone: '#1a1c22' }} kind="backdrop" size="w780" className={`tour-img ${className}`} />;
}
function Name({ id }: { id: string }) {
  const { get } = useCatalog();
  return <>{get(id)?.title ?? '\u00a0'}</>;
}
import { wordFor } from '../lib/rating';

// The same arc you rate with (see ArcRating), playing a 4.2-star rating on a loop.
const CX = 150;
const CY = 185;
const R = 125;
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
const STAR = 'M0,-10 L2.9,-4 9.5,-3.1 4.7,1.5 5.9,8.1 0,5 -5.9,8.1 -4.7,1.5 -9.5,-3.1 -2.9,-4 Z';
const pointAt = (t: number, r = R) => {
  const a = Math.PI - t * Math.PI;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};

function ArcDemo() {
  return (
    <svg className="arc__svg tour-arcdemo" viewBox="0 -50 300 265" aria-hidden="true">
      <path className="arc__track" d={ARC} />
      {/* Same timing as the thumb below, so the fill stays glued to it. */}
      <path className="arc__fill tour-arcdemo__fill" d={ARC} pathLength={100}>
        <animate attributeName="stroke-dashoffset" dur="3.6s" repeatCount="indefinite" values="100;16;16" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.4 0 0.2 1;0 0 1 1" />
      </path>
      {[0, 1, 2, 3, 4].map((i) => {
        const [sx, sy] = pointAt((i + 0.5) / 5, R - 36);
        return (
          <g key={i} transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(1.15)`}>
            <clipPath id={`tour-star-${i}`}>
              <rect x="-10" y="-11" width={i < 4 ? 20 : 4} height="22" />
            </clipPath>
            <path d={STAR} className="arc__star-outline" />
            <path d={STAR} className="arc__star-fill tour-arcdemo__star" clipPath={`url(#tour-star-${i})`} style={{ animationDelay: `${0.25 + i * 0.32}s` }} />
          </g>
        );
      })}
      <circle className="arc__thumb" r="15">
        <animateMotion dur="3.6s" repeatCount="indefinite" path={ARC} keyPoints="0;0.84;0.84" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.4 0 0.2 1;0 0 1 1" />
      </circle>
      <g className="tour-arcdemo__center">
        <text className="arc__num" x="150" y="160" textAnchor="middle">
          4.2
        </text>
        <text className="arc__word" x="150" y="188" textAnchor="middle">
          {wordFor(4.2)}
        </text>
      </g>
      <g transform="translate(212 146)" className="tour-arcdemo__lock">
        <g className="arc__lock-icon is-closed">
          <rect x="-8" y="-1" width="16" height="12" rx="2.5" />
          <path d="M-4.5 -1 v-4 a4.5 4.5 0 0 1 9 0 v4" />
        </g>
      </g>
    </svg>
  );
}

const SEEN_KEY = 'still-watching.tourSeen';
/**
 * WHAT'S NEW, released in batches (the owner decides when):
 * - New feature slides get `release: RELEASE + 1`. They stay hidden everywhere (tour included) until released.
 * - A changed existing slide gets `whatsNew: RELEASE + 1`: it stays in the tour and joins the next What's New.
 * - To release: bump RELEASE. Everyone who's used the app sees what's new since the last one THEY saw (batches stack,
 *   so missing one doesn't lose it; capped to the newest MAX_NEW slides). New people get the full tour.
 * Released 3: Notifications, Quick Actions, Series, People.
 * Released 4: Thoughts, Rate More. Queued for 5: Import.
 */
const RELEASE = 4;
const NEW_KEY = `still-watching.whatsNew.${RELEASE}`;
const MAX_NEW = 8;
/** The newest What's New this device has seen (1 = none: the first one was release 2). */
function lastSeenRelease(): number {
  for (let n = RELEASE; n >= 2; n--) if (localStorage.getItem(`still-watching.whatsNew.${n}`)) return n;
  return 1;
}
const OPEN_EVENT = 'still-watching:tour';

/** Replay the tour from anywhere (Profile has a row for it). */
/** Someone who already uses the app (arriving from the old address): no welcome tour or old What's New. */
export function markToursSeen() {
  safeSet(SEEN_KEY, '1');
  for (let n = 2; n <= RELEASE; n++) safeSet(`still-watching.whatsNew.${n}`, '1');
}
export const openTour = () => window.dispatchEvent(new Event(OPEN_EVENT));

interface Slide {
  eyebrow: string;
  title: string;
  body: string;
  art: ReactNode;
  /** Brand-new slide: hidden until this release. */
  release?: number;
  /** Shown in this release's What's New (defaults to `release`). */
  whatsNew?: number;
}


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
    body: 'Tap once to mark an episode watched. New episodes show up on Home the week they air. Already seen a show? Mark it all in one tap.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-upnext">
          <Backdrop id={T.leftovers} className="tour-upnext__art" />
          <span className="tour-kicker">Up next</span>
          <span className="tour-upnext__title">
            <Name id={T.leftovers} />
          </span>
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
    whatsNew: 2,
    title: 'Rate with one swipe.',
    body: 'Slide along the arc to rate, right down to the tenth: 4.2, 3.7, whatever feels right. Tap the number to lock it in. Rate episodes, seasons and whole shows.',
    art: (
      <div className="tour-art tour-arc">
        <ArcDemo />
        <div className="tour-chip tour-rating-of">
          <Poster id={T.maniac} className="tour-chip__poster" />
          Rating <Name id={T.maniac} />
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Rewatch',
    release: 2,
    title: 'See how you’ve changed.',
    body: 'Rewatch anything you’ve finished. Your old ratings stay hidden so you rate it fresh, then see how your take has changed.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-rewatch">
          <Poster id={T.leftovers} className="tour-rewatch__poster" />
          <span className="tour-kicker">Then vs Now</span>
          <span className="tour-rewatch__title">
            <Name id={T.leftovers} />
          </span>
          <span className="tour-rewatch__scores">
            <span className="tour-rewatch__then">★4.2</span>
            <span className="tour-rewatch__arrow">→</span>
            <span className="tour-rewatch__now">★4.8</span>
          </span>
          <span className="tour-rewatch__delta">▲ 0.6 · You liked it more this time</span>
        </div>
        <div className="tour-chip tour-float tour-float--a">
          <Icon name="rewatch" size={12} /> Old ratings hidden
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Quick Actions',
    release: 3,
    title: 'Press and hold any poster.',
    body: 'Mark it watched, rate it, add it to a list or send it to a friend, right where you are. Tap still opens it.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-qa">
          <Poster id={T.interstellar} className="tour-qa__poster" />
          <div className="tour-qa__menu">
            {['Mark Watched', 'Rate It', 'Add to a List', 'Recommend to a Friend'].map((l, i) => (
              <span key={l} className={`tour-qa__row${i === 1 ? ' is-on' : ''}`} style={{ animationDelay: `${i * 90}ms` }}>
                <Icon name={(['check', 'star', 'lists', 'send'] as const)[i]} size={14} strokeWidth={2.2} />
                {l}
              </span>
            ))}
          </div>
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Series',
    release: 3,
    title: 'Watch the whole saga.',
    body: 'Movie pages show the rest of the series in order, with what’s up next. Plus More Like This on every title.',
    art: (
      <div className="tour-art">
        <div className="tour-saga">
          {[T.dune1, T.dune].map((id, i) => (
            <div key={id} className={`tour-saga__item${i === 1 ? ' is-next' : ''}`}>
              <Poster id={id} className="tour-saga__poster" />
              <span className="tour-saga__num">{i + 1}</span>
            </div>
          ))}
        </div>
        <div className="tour-chip tour-float tour-float--a">Up next: Part Two</div>
      </div>
    ),
  },
  {
    eyebrow: 'People',
    release: 3,
    title: 'Follow the actors you love.',
    body: 'Tap any name to see everything they’ve been in, and what you’ve already seen. Search for people too.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-person">
          <span className="tour-person__face">ZD</span>
          <div className="tour-person__text">
            <b>Zendaya</b>
            <span>
              You’ve seen <strong>4</strong> of 12
            </span>
          </div>
          <div className="tour-person__row">
            {[T.dune, T.dune1].map((id) => (
              <Poster key={id} id={id} className="tour-person__poster" />
            ))}
          </div>
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Thoughts',
    release: 4,
    title: 'Remember what you thought.',
    body: 'Jot down a note on any movie, show or episode. It’s private unless you share it with friends, and spoilers stay blurred.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-thought">
          <div className="tour-thought__head">
            <Poster id={T.oppenheimer} className="tour-thought__poster" />
            <span>
              <b>Oppenheimer</b>
              <span className="tour-thought__vis">
                <Icon name="lock" size={11} strokeWidth={2.4} /> Only me
              </span>
            </span>
          </div>
          <p className="tour-thought__body">That Trinity test scene. Total silence, then the sound hits. Rewatch in IMAX.</p>
        </div>
        <div className="tour-card tour-thought tour-thought--friend">
          <p className="tour-thought__who">Jess</p>
          <p className="tour-thought__body is-blurred">The ending changes everything you thought about him.</p>
          <span className="tour-thought__reveal">Spoilers · Tap to show</span>
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Rate More',
    release: 4,
    title: 'Go on a rating binge.',
    body: 'Rate one, and the next slides right in: same actors, same director, same vibe. Tap Rate More after any rating, or find it on your profile.',
    art: (
      <div className="tour-art">
        <div className="tour-binge">
          {[T.dune1, T.dune, T.interstellar].map((id, i) => (
            <Poster key={id} id={id} className={`tour-binge__poster is-${i}`} />
          ))}
        </div>
        <div className="tour-chip tour-float tour-float--a">With Zendaya</div>
      </div>
    ),
  },
  {
    eyebrow: 'Import',
    release: RELEASE + 1,
    title: 'Bring your history with you.',
    body: 'Coming from Letterboxd or IMDb? Bring over what you’ve watched, your ratings and your watchlist in one go. Settings → Import from Another App.',
    art: (
      <div className="tour-art">
        <div className="tour-import">
          <span className="tour-import__app" style={{ background: '#00c030' }}>L</span>
          <span className="tour-import__app" style={{ background: '#f5c518' }}>I</span>
          <span className="tour-import__arrow" aria-hidden="true">→</span>
          <div className="tour-import__posters">
            {[T.dune, T.interstellar].map((id) => (
              <Poster key={id} id={id} className="tour-import__poster" />
            ))}
          </div>
        </div>
        <div className="tour-chip tour-float tour-float--a">812 films imported</div>
      </div>
    ),
  },
  {
    eyebrow: 'Profile',
    title: 'Show off your taste.',
    body: 'Rank your all-time Top 10, earn badges that level up from Bronze to Platinum, and see your stats.',
    art: (
      <div className="tour-art tour-profile">
        <div className="tour-top10">
          {[T.leftovers, T.maniac, T.interstellar].map((id, i) => (
            <span key={id} className="tour-top10__item" style={{ animationDelay: `${i * 120}ms` }}>
              <span className="tour-top10__rank">{i + 1}</span>
              <Poster id={id} className="tour-top10__poster" />
            </span>
          ))}
        </div>
        <div className="tour-badges">
          <span className="tour-badge">
            <BadgeMedal glyph="clock" tier="tier-3" nextTier="tier-4" progress={0.6} size={52} />
            <span>Gold</span>
          </span>
          <span className="tour-badge">
            <BadgeMedal glyph="star" tier="tier-2" nextTier="tier-3" progress={0.35} size={52} />
            <span>Silver</span>
          </span>
          <span className="tour-badge">
            <BadgeMedal glyph="crown" tier="tier-one" nextTier="" maxed size={52} />
            <span>Earned</span>
          </span>
          <span className="tour-stat">
            <b>212</b>
            <span>hours watched</span>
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
          <Poster id={T.bear} className="tour-poster tour-poster--1" />
          <Poster id={T.oppenheimer} className="tour-poster tour-poster--2" />
          <Poster id={T.severance} className="tour-poster tour-poster--3" />
        </div>
        <div className="tour-chip tour-float tour-float--b">★ Your 4+ Stars</div>
        <div className="tour-chip tour-float tour-float--c">Movie Night · shared</div>
      </div>
    ),
  },
  {
    eyebrow: 'Swap Lists',
    title: 'Swap recommendations.',
    body: 'Send friends what they should watch. Each friend gets a Swap List: what they picked for you, and what you picked for them. Get an alert when they watch it.',
    art: (
      <div className="tour-art">
        <div className="tour-card tour-swap">
          <div className="tour-swap__tabs">
            <span className="is-on">For You · 3</span>
            <span>For Jess · 2</span>
          </div>
          <div className="tour-swap__row">
            <Poster id={T.maniac} className="tour-swap__poster" />
            <span className="tour-swap__text">
              <strong>
                <Name id={T.maniac} />
              </strong>
              <em>“Trust me on this one”</em>
              <b className="is-good">Rated ★4.5</b>
            </span>
          </div>
          <div className="tour-swap__row">
            <Poster id={T.interstellar} className="tour-swap__poster" />
            <span className="tour-swap__text">
              <strong>
                <Name id={T.interstellar} />
              </strong>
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
    eyebrow: 'Notifications',
    release: 3,
    title: 'Never miss a message.',
    body: 'Get a buzz for messages, friend requests, suggestions and Flick Picks. They’re off until you turn them on in Settings → Sharing & Alerts.',
    art: (
      <div className="tour-art tour-notifs">
        {[
          ['Jess', 'Wait till you get to episode 6'],
          ['Kyle has a suggestion', 'You should watch Severance'],
          ['Lacy started a Flick Pick', 'Swipe to help pick what to watch'],
        ].map(([t, b], i) => (
          <div key={t} className="tour-notif" style={{ animationDelay: `${i * 160}ms` }}>
            <span className="tour-notif__icon">
              <img src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width={22} height={22} />
            </span>
            <span className="tour-notif__text">
              <b>{t}</b>
              <span>{b}</span>
            </span>
          </div>
        ))}
      </div>
    ),
  },
  {
    eyebrow: 'Where to watch',
    title: 'Your services, first.',
    body: 'Pick the streaming services you have, and we’ll show what’s on them first. Tap one on any title to jump right into that app.',
    art: (
      <div className="tour-art tour-services">
        {['Netflix', 'HBO Max', 'Hulu', 'Disney+', 'Prime Video', 'Apple TV'].map((n, i) => (
          <span key={n} className={`tour-chip tour-service${i < 3 ? ' is-on' : ''}`} style={{ animationDelay: `${i * 70}ms` }}>
            {i < 3 && <Icon name="check" size={12} strokeWidth={3} />}
            {n}
          </span>
        ))}
      </div>
    ),
  },
  {
    eyebrow: 'Chat',
    title: 'Talk about it. Spoiler-free.',
    body: 'Start a chat about any show. Messages from further ahead stay blurred until you catch up.',
    art: (
      <div className="tour-art tour-chat">
        <div className="tour-chat__head">
          <Poster id={T.severance} className="tour-chat__poster" />
          <span>
            <strong>
              <Name id={T.severance} />
            </strong>
            You S1 E9 · Jess S1 E3
          </span>
        </div>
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
    title: 'Can’t decide what to watch?',
    body: 'Start a Flick Pick and everyone swipes through the same options. The first one you all like is a match, and that’s what you’re watching tonight.',
    art: (
      <div className="tour-art">
        <div className="tour-swipe">
          <Poster id={T.barbie} className="tour-poster tour-poster--back" />
          <span className="tour-poster tour-poster--front">
            <Poster id={T.dune} className="tour-poster__fill" />
            <span className="tour-yes">Yes!</span>
          </span>
        </div>
        <div className="tour-chip tour-chip--match tour-float tour-float--d">
          It’s a match: <Name id={T.dune} />
        </div>
      </div>
    ),
  },
];

/** A short swipeable welcome tour. Shows once for brand-new people; replay it from Profile. */
export function Tour() {
  const lib = useLibrary();
  const { ensure } = useCatalog();
  const onHome = location.hash === '' || location.hash === '#/';
  // "What's new": people who already use the app see just the new slides, once.
  const [whatsNew, setWhatsNew] = useState(() => {
    try {
      return onHome && !localStorage.getItem(NEW_KEY) && !isPristine(lib as never);
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(() => {
    if (whatsNew) return true;
    try {
      if (localStorage.getItem(SEEN_KEY)) return false;
    } catch {
      return false;
    }
    // New people only, and only when they land on Home (not an invite link).
    return onHome && lib.shows.length === 0 && isPristine(lib as never);
  });
  const live = slides.filter((s) => (s.release ?? 0) <= RELEASE);
  const [seen] = useState(() => {
    try {
      return lastSeenRelease();
    } catch {
      return RELEASE;
    }
  });
  const deck = whatsNew ? live.filter((s) => {
        const n = s.whatsNew ?? s.release ?? 0;
        return n > seen && n <= RELEASE;
      }).slice(-MAX_NEW) : live;
  const [i, setI] = useState(0);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);

  useEffect(() => {
    const show = () => {
      setI(0);
      setWhatsNew(false);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  useEffect(() => {
    if (!open) return;
    for (const id of TOUR_IDS) {
      const p = parseTitleId(id);
      if (p) ensure(p);
    }
  }, [open, ensure]);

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
      safeSet(SEEN_KEY, '1');
      safeSet(NEW_KEY, '1');
    } catch {
      /* fine */
    }
    setOpen(false);
    setWhatsNew(false);
    if (thenAdd && lib.shows.length === 0) navigate({ name: 'setup', id: 'account' });
  };
  const last = i === deck.length - 1;
  const go = (n: number) => setI(Math.max(0, Math.min(deck.length - 1, n)));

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
    <div className="tour" role="dialog" aria-modal="true" aria-label={whatsNew ? 'What’s new' : 'Welcome tour'}>
      <div className="tour__top">
        <span className="tour__count">
          {whatsNew ? 'What’s new · ' : ''}
          {i + 1} / {deck.length}
        </span>
        {!last && (
          <button type="button" className="tour__skip" onClick={() => close()}>
            Skip
          </button>
        )}
      </div>
      <div className="tour__viewport" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className={`tour__track${start.current !== null ? ' is-dragging' : ''}`} style={{ transform: `translateX(calc(${-i * 100}% + ${drag}px))` }}>
          {deck.map((s, n) => (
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
          {deck.map((s, n) => (
            <button key={s.eyebrow} type="button" role="tab" aria-selected={n === i} aria-label={s.eyebrow} className={`tour__dot${n === i ? ' is-on' : ''}`} onClick={() => go(n)} />
          ))}
        </div>
        <button type="button" className="tour__next" onClick={() => (last ? close(true) : go(i + 1))}>
          {last ? (whatsNew ? 'Got It' : lib.shows.length ? 'Let’s Go' : 'Get Started') : 'Next'}
          {!last && <Icon name="chevronRight" size={18} strokeWidth={2.4} />}
        </button>
      </div>
    </div>
  );
}
