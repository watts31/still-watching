/**
 * Rate More: a rating binge. One title at a time, full screen: rate it and the next one slides in.
 * Picks follow what you just rated (same actors, director, genre), then popular titles.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { MOVIE_KEY } from '../data/types';
import { fmtStars, toStored } from '../lib/rating';
import { idOf, markNotSeen, notSeen, popular, relatedTo, type RateItem } from '../lib/rateQueue';
import { recommendationsFor } from '../lib/tmdb';
import { showToast } from '../lib/toast';
import { useCatalog } from '../state/catalog';
import { useLibrary } from '../state/library';
import { ArcRating } from './ArcRating';
import { Artwork } from './Artwork';
import { Icon } from './Icon';

interface Start {
  /** A title you just rated: picks start from it. */
  seed?: string;
  /** Put this one first (e.g. something you just recommended but haven't rated). */
  first?: RateItem;
}

// A tiny store so any screen (or a toast button) can open Rate More.
let current: Start | null = null;
const subs = new Set<() => void>();
export function openRateMore(start: Start = {}) {
  current = start;
  subs.forEach((f) => f());
}
const close = () => {
  current = null;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

/** Mount once in the app. */
export function RateMoreHost() {
  const start = useSyncExternalStore(subscribe, () => current);
  return start ? <RateMore start={start} onClose={close} /> : null;
}

/** The toast after you rate a title, with a way into Rate More. */
export function ratedToast(id: string, title: string, stars: number) {
  showToast(`Rated ${title} ★ ${fmtStars(stars)}`, 4500, { label: 'Rate More', run: () => openRateMore({ seed: id }) });
}

function RateMore({ start, onClose }: { start: Start; onClose: () => void }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const [queue, setQueue] = useState<RateItem[]>(start.first ? [start.first] : []);
  const [i, setI] = useState(0);
  const [rated, setRated] = useState(0);
  const [loading, setLoading] = useState(true);
  const used = useRef(new Set<string>());
  const page = useRef(1);
  const fetching = useRef(false);
  const libRef = useRef(lib);
  libRef.current = lib;

  /** Add new picks, skipping anything rated, "haven't seen", or already in the queue. */
  const add = useCallback((items: RateItem[], at?: number) => {
    const skip = notSeen();
    setQueue((q) => {
      const have = new Set(q.map(idOf));
      const fresh = items.filter((r) => {
        const id = idOf(r);
        if (have.has(id) || skip.has(id) || libRef.current.ratings[id]) return false;
        have.add(id);
        return true;
      });
      if (at === undefined) return [...q, ...fresh];
      return [...q.slice(0, at), ...fresh, ...q.slice(at)];
    });
  }, []);

  const morePopular = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    const p = page.current++;
    const [m, t] = await Promise.all([popular('movie', p), popular('tv', p)]);
    // Mostly movies (quicker to judge), a show every few.
    const mixed: RateItem[] = [];
    for (let k = 0; k < Math.max(m.length, t.length); k++) {
      if (m[k]) mixed.push(m[k]);
      if (k % 3 === 2 && t[Math.floor(k / 3)]) mixed.push(t[Math.floor(k / 3)]);
    }
    add(mixed);
    fetching.current = false;
  }, [add]);

  // First batch: around the title you just rated (or your recent favorites), then popular.
  useEffect(() => {
    let alive = true;
    (async () => {
      const seeds = start.seed
        ? [start.seed]
        : Object.entries(lib.ratings)
            .filter(([, r]) => r >= 8)
            .map(([id]) => id)
            .slice(-3)
            .reverse();
      for (const id of seeds) {
        const show = catalog.get(id);
        if (show) add(await relatedTo(show).catch(() => []));
        if (!alive) return;
      }
      await morePopular();
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Skip past anything rated meanwhile; keep the queue topped up.
  const visible = queue.slice(i).filter((r) => !lib.ratings[idOf(r)]);
  const item = visible[0];
  useEffect(() => {
    if (!loading && visible.length < 6) morePopular();
  }, [visible.length, loading, morePopular]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  });

  const next = () => {
    if (!item) return;
    used.current.add(idOf(item));
    setI(queue.indexOf(item) + 1);
  };

  const finish = () => {
    if (rated) showToast(rated === 1 ? 'Rated 1 title' : `Rated ${rated} titles`);
    onClose();
  };

  const rate = (stars: number) => {
    if (!item) return;
    const id = idOf(item);
    catalog.ensure({ kind: item.kind, tmdbId: item.tmdbId, title: item.title, posterPath: item.posterPath });
    if (item.kind === 'movie') {
      lib.addShow(id);
      lib.markWatched(id, MOVIE_KEY, { at: null }); // rating past watches: no date
    }
    lib.rate(id, toStored(stars));
    setRated((n) => n + 1);
    // Loved it: more like it, coming up soon.
    if (stars >= 4)
      recommendationsFor(item.kind, item.tmdbId)
        .then((rs) => add(rs.slice(0, 4).filter((r) => r.posterPath && (r.year ?? 9999) <= new Date().getFullYear()).map((r) => ({ ...r, reason: `Like ${item.title}` })), queue.indexOf(item) + 3))
        .catch(() => {});
    setTimeout(next, 650); // let the check play
  };

  return createPortal(
    <div className="rating-screen rate-more" role="dialog" aria-modal="true" aria-label="Rate More">
      {item && (
        <Artwork
          key={`art-${idOf(item)}`}
          art={{ tone: '#1a1c22', posterPath: item.posterPath, backdropPath: item.backdropPath }}
          kind="backdrop"
          size="w780"
          className="rating-screen__art rate-more__art"
        />
      )}
      <div className="rating-screen__scrim" aria-hidden="true" />
      <header className="rating-screen__head">
        <button type="button" className="icon-btn rating-screen__close" aria-label="Done" onClick={finish}>
          <Icon name="close" size={20} strokeWidth={2} />
        </button>
        <div className="rating-screen__titles">
          <p className="t-eyebrow rate-more__eyebrow">Rate More{rated ? ` · ${rated} rated` : ''}</p>
        </div>
      </header>

      {item ? (
        <>
          <div key={`t-${idOf(item)}`} className="rate-more__title">
            <Artwork art={{ tone: '#1a1c22', posterPath: item.posterPath }} kind="poster" size="w342" alt="" className="rate-more__poster" />
            <p className="t-section-title">{item.title}</p>
            <p className="t-caption">{[item.year, item.kind === 'movie' ? 'Movie' : 'Show', item.reason].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="rating-screen__arc">
            <ArcRating key={idOf(item)} label={`Rate ${item.title}`} onCommit={rate} />
          </div>
          <footer className="rating-screen__foot rate-more__foot">
            <button
              type="button"
              className="rate-more__btn"
              onClick={() => {
                markNotSeen(idOf(item));
                next();
              }}
            >
              Haven’t Seen
            </button>
            <button type="button" className="rate-more__btn is-quiet" onClick={next}>
              Skip
            </button>
          </footer>
        </>
      ) : (
        <div className="rate-more__empty">
          <p className="t-caption">{loading ? 'Finding things to rate…' : 'That’s everything for now. Nice work.'}</p>
        </div>
      )}
    </div>,
    document.body,
  );
}
