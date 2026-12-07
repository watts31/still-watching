import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { PosterTile } from '../../components/PosterTile';
import type { Kind } from '../../data/types';
import { discoverByGenre, discoverRails, genresFor, onServices, tmdbEnabled, type Genre, type SearchResult } from '../../lib/tmdb';
import { useLibrary } from '../../state/library';
import { navigate } from '../../lib/router';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'done'; items: SearchResult[] };

/** Load a TMDB list once; keeps the layout steady with skeletons while it arrives. */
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
  const [genres, setGenres] = useState<Genre[]>([]);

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

  useEffect(() => {
    let alive = true;
    setGenres([]);
    if (tmdbEnabled) genresFor(kind).then((g) => alive && setGenres(g)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [kind]);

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

      <div key={kind} className="genre-chips" role="tablist" aria-label="Genres">
        <button type="button" role="tab" aria-selected={!genre} className={`genre-chip${genre ? '' : ' is-active'}`} onClick={() => setGenre(null)}>
          All
        </button>
        {genres.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={genre?.id === g.id}
            className={`genre-chip${genre?.id === g.id ? ' is-active' : ''}`}
            onClick={() => setGenre(g)}
          >
            {shortName(g)}
          </button>
        ))}
      </div>

      {genre ? (
        <GenreGrid key={`${kind}-${genre.id}`} kind={kind} genre={genre} />
      ) : (
        <>
          {services.length > 0 && (
            <Rail key={`${kind}-yours-${serviceKey}`} id={`${kind}-yours-${serviceKey}`} title="On Your Services" load={() => onServices(kind, services.map((s) => s.id))} />
          )}
          {discoverRails[kind].map((r) => (
            <Rail key={r.key} id={r.key} title={r.title} load={r.load} />
          ))}
        </>
      )}
    </main>
  );
}

function Rail({ id, title, load }: { id: string; title: string; load: () => Promise<SearchResult[]> }) {
  const state = useList(load, id);
  return (
    <section className="section discover__rail" aria-labelledby={`rail-${id}`}>
      <div className="section__head">
        <h2 id={`rail-${id}`} className="t-section-title">
          {title}
        </h2>
      </div>
      {state.status === 'error' ? (
        <p className="discover__error">Can’t load this right now.</p>
      ) : (
        <div className="rail" aria-busy={state.status === 'loading'}>
          {state.status === 'loading'
            ? [0, 1, 2, 3].map((i) => <div key={i} className="poster-tile is-skeleton" aria-hidden="true" />)
            : state.items.slice(0, 20).map((r) => <PosterTile key={r.tmdbId} result={r} />)}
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
