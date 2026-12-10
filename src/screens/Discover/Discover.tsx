import { PeopleRail } from './PeopleRail';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { PosterTile } from '../../components/PosterTile';
import type { Kind } from '../../data/types';
import { discoverByGenre, tmdbEnabled, type Genre, type SearchResult } from '../../lib/tmdb';
import { useCatalog } from '../../state/catalog';
import { useFriends } from '../../state/friends';
import { alreadyYours, buildRows, type Row } from './discoverRows';
import { useLibrary } from '../../state/library';
import { navigate } from '../../lib/router';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'done'; items: SearchResult[] };

/** Load a TMDB list once; keeps the layout steady with skeletons while it arrives. */
/** Rows try to show at least this many things you haven't seen. */
const FULL_ROW = 12;

function useList(load: () => Promise<SearchResult[]>, key: string): Load {
  const [state, setState] = useState<Load>({ status: 'loading' });
  useEffect(() => {
    if (!tmdbEnabled) return setState({ status: 'error' });
    let alive = true;
    setState({ status: 'loading' });
    load()
      .then((items) => alive && setState({ status: 'done', items }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

function remembered<T>(key: string, fallback: T): T {
  try {
    const v = sessionStorage.getItem(key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
function remember(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
const KIND_KEY = 'still-watching.discover.kind';
const genreKey = (kind: Kind) => `still-watching.discover.genre.${kind}`;

/** Tidier names for TMDB's combined genres. */
const shortName = (g: Genre) => g.name.replace('Science Fiction', 'Sci-Fi').replace('Sci-Fi & Fantasy', 'Sci-Fi').replace('TV Movie', 'TV Movies').replace('Action & Adventure', 'Action').replace('War & Politics', 'War');

export function Discover() {
  const { services, focus } = useLibrary();
  const serviceKey = services.map((x) => x.id).join('.');
  // Shows or Movies, and the genre picked for each, are remembered for this visit.
  // Opens on Movies for people who mostly watch movies; after that, whichever you last picked.
  const [kind, setKindState] = useState<Kind>(() => remembered<Kind>(KIND_KEY, focus === 'movie' ? 'movie' : 'tv'));
  const [genre, setGenreState] = useState<Genre | null>(() => remembered<Genre | null>(genreKey(kind), null));

  const setKind = (k: Kind) => {
    if (k === kind) return;
    setKindState(k);
    remember(KIND_KEY, k);
    setGenreState(remembered<Genre | null>(genreKey(k), null));
    window.scrollTo({ top: 0 });
  };
  const setGenre = (g: Genre | null) => {
    setGenreState(g);
    remember(genreKey(kind), g);
  };

  // The rows are worked out once per visit (and when you switch Shows/Movies), from your ratings,
  // friends, services and genres. Titles that show up in an earlier row are skipped in later ones.
  const lib = useLibrary();
  const fr = useFriends();
  const { get } = useCatalog();
  const [rows, setRows] = useState<Row[]>([]);
  const claimed = useRef(new Map<number, number>());
  useEffect(() => {
    let alive = true;
    claimed.current = new Map();
    setRows([]);
    if (tmdbEnabled) buildRows(kind, lib, fr, get).then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [kind, serviceKey, fr.friends.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="screen discover">
      <header className="page-head">
        <h1 className="t-page-title">Discover</h1>
        <button type="button" className="icon-btn page-head__action" aria-label="Search" onClick={() => navigate({ name: 'search' })}>
          <Icon name="search" size={20} />
        </button>
      </header>

      <div className="kind-switch" role="tablist" aria-label="Shows or movies">
        {(['tv', 'movie'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'is-active' : undefined} onClick={() => setKind(k)}>
            {k === 'tv' ? 'Shows' : 'Movies'}
          </button>
        ))}
        <span className="kind-switch__thumb" data-kind={kind} aria-hidden="true" />
      </div>

      {genre ? (
        <>
          <button type="button" className="discover__back" onClick={() => setGenre(null)}>
            <Icon name="chevronLeft" size={18} strokeWidth={2.2} /> All {kind === 'tv' ? 'shows' : 'movies'}
          </button>
          <GenreGrid key={`${kind}-${genre.id}`} kind={kind} genre={genre} />
        </>
      ) : (
        rows.flatMap((r, i) => [
          ...(i === 2 ? [<PeopleRail key="people" />] : []),
          <Rail
            key={r.key}
            id={r.key}
            index={i}
            title={r.title}
            load={r.load}
            claimed={claimed.current}
            onSeeAll={r.genre ? () => setGenre(r.genre!) : undefined}
            eager={i < 3}
          />,
        ])
      )}
    </main>
  );
}

function Rail({
  id,
  index,
  title,
  load,
  claimed,
  onSeeAll,
  eager,
}: {
  id: string;
  index: number;
  title: string;
  load: (page?: number) => Promise<SearchResult[]>;
  claimed: Map<number, number>;
  onSeeAll?: () => void;
  eager: boolean;
}) {
  const lib = useLibrary();
  const ref = useRef<HTMLElement>(null);
  // Load when the row is about to scroll into view, so Discover opens instantly.
  const [near, setNear] = useState(eager);
  useEffect(() => {
    if (near || !ref.current) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '600px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  const state = useList(near ? load : () => new Promise<SearchResult[]>(() => {}), near ? id : `${id}-waiting`);

  // Skip what's already yours and what an earlier row already showed (decided once, so tapping + doesn't make tiles jump).
  const [items, setItems] = useState<SearchResult[] | null>(null);
  useEffect(() => {
    if (state.status !== 'done') return;
    let alive = true;
    const seen = new Set<number>();
    const keep = (rs: SearchResult[]) =>
      rs.filter((r) => !seen.has(r.tmdbId) && seen.add(r.tmdbId) && !alreadyYours(lib, r.kind, r.tmdbId) && (claimed.get(r.tmdbId) ?? index) >= index);
    const fresh = keep(state.items);
    const show = (list: SearchResult[]) => {
      const out = list.slice(0, 20);
      out.slice(0, 10).forEach((r) => claimed.set(r.tmdbId, index));
      setItems(out);
    };
    if (fresh.length >= FULL_ROW) return show(fresh);
    // You've rated or added a lot of this row: dig a few pages deeper so it stays full.
    (async () => {
      let prevFirst = state.items[0]?.tmdbId;
      for (let page = 2; page <= 5 && fresh.length < FULL_ROW; page++) {
        const more = await load(page).catch(() => [] as SearchResult[]);
        // No more pages (or a row that doesn't have pages): stop.
        if (!more.length || more[0].tmdbId === prevFirst) break;
        prevFirst = more[0].tmdbId;
        fresh.push(...keep(more));
      }
      if (alive) show(fresh);
    })();
    return () => {
      alive = false;
    };
  }, [state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state.status === 'done' && items && items.length < 3) return null; // too thin to be worth a row
  return (
    <section ref={ref} className="section discover__rail" aria-labelledby={`rail-${id}`}>
      <div className="section__head">
        <h2 id={`rail-${id}`} className="t-section-title">
          {title}
        </h2>
        {onSeeAll && (
          <button type="button" className="section__link" onClick={onSeeAll}>
            See all
          </button>
        )}
      </div>
      {state.status === 'error' ? (
        <p className="discover__error">Can’t load this right now.</p>
      ) : (
        <div className="rail" aria-busy={!items}>
          {!items ? [0, 1, 2, 3].map((i) => <div key={i} className="poster-tile is-skeleton" aria-hidden="true" />) : items.map((r) => <PosterTile key={r.tmdbId} result={r} />)}
        </div>
      )}
    </section>
  );
}

function GenreGrid({ kind, genre }: { kind: Kind; genre: Genre }) {
  const state = useList(() => discoverByGenre(kind, genre.id), `${kind}-genre-${genre.id}`);
  return (
    <section className="discover__genre" aria-label={`Popular in ${genre.name}`}>
      <h2 className="t-section-title discover__genre-title">Popular in {shortName(genre)}</h2>
      {state.status === 'error' ? (
        <p className="discover__error">Can’t load this right now.</p>
      ) : (
        <div className="discover__grid" aria-busy={state.status === 'loading'}>
          {state.status === 'loading'
            ? [0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="poster-tile is-skeleton" aria-hidden="true" />)
            : state.items.map((r) => <PosterTile key={r.tmdbId} result={r} className="poster-tile--grid" />)}
        </div>
      )}
    </section>
  );
}
