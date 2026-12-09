import { useEffect, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { RatingScreen } from '../../components/RatingScreen';
import type { Show } from '../../data/types';
import { MOVIE_KEY } from '../../data/types';
import { fmtStars, toStars, toStored } from '../../lib/rating';
import { navigate } from '../../lib/router';
import { collectionFor, recommendationsFor, type MovieCollection, type SearchResult } from '../../lib/tmdb';
import { showToast } from '../../lib/toast';
import { useLongPress } from '../../lib/useLongPress';
import { showIdFor, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

type Tile = SearchResult & { releaseDate?: string };
const today = () => new Date().toISOString().slice(0, 10);
const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * Bottom of a title page: the rest of its franchise (in order, with the next one to watch highlighted)
 * and "More Like This". Tap a poster to open it; press and hold to rate it right here.
 */
export function Related({ show }: { show: Show }) {
  const lib = useLibrary();
  const [series, setSeries] = useState<MovieCollection | null>(null);
  const [more, setMore] = useState<Tile[]>([]);
  const [rating, setRating] = useState<Tile | null>(null);

  useEffect(() => {
    let alive = true;
    setSeries(null);
    setMore([]);
    const tid = show.tmdbId;
    if (!tid) return;
    if (show.kind === 'movie') collectionFor(tid).then((c) => alive && setSeries(c));
    recommendationsFor(show.kind, tid)
      .then((r) => alive && setMore(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [show.kind, show.tmdbId]);

  const seen = (t: Tile) => {
    const id = showIdFor(t.tmdbId, t.kind);
    return Boolean(lib.ratings[id]) || (t.kind === 'movie' ? lib.watchedSet(id).has(MOVIE_KEY) : lib.watchedSet(id).size > 0);
  };
  const parts = series?.parts ?? [];
  const nextUp = parts.find((p) => p.tmdbId !== show.tmdbId && !seen(p) && (!p.releaseDate || p.releaseDate <= today()));
  const inSeries = new Set(parts.map((p) => p.tmdbId));
  // More Like This: skip the franchise (shown above) and anything already in your library.
  const similar = more.filter((m) => !inSeries.has(m.tmdbId) && !lib.has(showIdFor(m.tmdbId, m.kind))).slice(0, 15);

  if (!parts.length && !similar.length) return null;
  return (
    <>
      {parts.length > 0 && (
        <section className="related">
          <div className="related__head">
            <h2 className="t-section-title">{series!.name}</h2>
            {nextUp && <span className="related__next">Up next: {nextUp.title}</span>}
          </div>
          <div className="related__row" role="list">
            {parts.map((p, i) => (
              <RelatedTile key={p.tmdbId} t={p} label={`${i + 1}`} current={p.tmdbId === show.tmdbId} next={p === nextUp} onRate={() => setRating(p)} />
            ))}
          </div>
        </section>
      )}
      {similar.length > 0 && (
        <section className="related">
          <div className="related__head">
            <h2 className="t-section-title">More Like This</h2>
          </div>
          <div className="related__row" role="list">
            {similar.map((p) => (
              <RelatedTile key={`${p.kind}-${p.tmdbId}`} t={p} onRate={() => setRating(p)} />
            ))}
          </div>
        </section>
      )}
      <p className="related__hint">Press and hold a poster to rate it.</p>
      {rating && <QuickRate t={rating} onClose={() => setRating(null)} />}
    </>
  );
}

function RelatedTile({ t, label, current, next, onRate }: { t: Tile; label?: string; current?: boolean; next?: boolean; onRate: () => void }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const id = showIdFor(t.tmdbId, t.kind);
  const mine = lib.ratings[id];
  const watched = t.kind === 'movie' && lib.watchedSet(id).has(MOVIE_KEY);
  const upcoming = t.releaseDate && t.releaseDate > today();
  const { handlers, fired } = useLongPress(() => !upcoming && onRate());
  return (
    <button
      type="button"
      role="listitem"
      className={`related-tile${current ? ' is-current' : ''}${next ? ' is-next' : ''}`}
      {...handlers}
      onClick={() => {
        if (fired.current || current) return;
        catalog.ensure({ kind: t.kind, tmdbId: t.tmdbId, title: t.title, posterPath: t.posterPath, backdropPath: t.backdropPath });
        navigate({ name: 'show', id });
      }}
    >
      <Artwork art={{ tone: '#1a1c22', posterPath: t.posterPath }} kind="poster" size="w342" alt="" className="related-tile__poster">
        {label && <span className="related-tile__num">{label}</span>}
        {(mine || watched) && (
          <span className="related-tile__badge">{mine ? `★${fmtStars(toStars(mine))}` : <Icon name="check" size={12} strokeWidth={3} />}</span>
        )}
      </Artwork>
      <span className="related-tile__title">{t.title}</span>
      <span className="t-caption">{current ? 'This one' : next ? 'Up next' : upcoming ? `Out ${shortDate(t.releaseDate!)}` : t.year ?? ' '}</span>
    </button>
  );
}

/** Rate a title from its poster, without leaving the page. Rating a movie also marks it watched. */
function QuickRate({ t, onClose }: { t: Tile; onClose: () => void }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const id = showIdFor(t.tmdbId, t.kind);
  const mine = lib.ratings[id];
  return (
    <RatingScreen
      title={t.title}
      subtitle={t.year ? String(t.year) : undefined}
      art={{ tone: '#1a1c22', posterPath: t.posterPath, backdropPath: t.backdropPath }}
      value={mine ? toStars(mine) : undefined}
      onClose={onClose}
      onCommit={(stars) => {
        catalog.ensure({ kind: t.kind, tmdbId: t.tmdbId, title: t.title, posterPath: t.posterPath, backdropPath: t.backdropPath });
        if (t.kind === 'movie') {
          lib.addShow(id);
          lib.markWatched(id, MOVIE_KEY);
        }
        lib.rate(id, toStored(stars));
        showToast(`Rated ${t.title} ★ ${fmtStars(stars)}`);
      }}
    />
  );
}
