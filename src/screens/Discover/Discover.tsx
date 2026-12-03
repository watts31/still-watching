import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { PosterTile } from '../../components/PosterTile';
import { discoverLists, tmdbEnabled, tvGenres, type Genre, type SearchResult } from '../../lib/tmdb';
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

const rails: { key: string; title: string; load: () => Promise<SearchResult[]> }[] = [
  { key: 'trending', title: 'Trending This Week', load: discoverLists.trending },
  { key: 'airing', title: 'Airing This Week', load: discoverLists.airing },
  { key: 'top', title: 'Top Rated', load: discoverLists.topRated },
];

/** Tidier names for TMDB's combined genres. */
const shortName = (g: Genre) => g.name.replace('Sci-Fi & Fantasy', 'Sci-Fi').replace('Action & Adventure', 'Action').replace('War & Politics', 'War');

export function Discover() {
  const [genres, setGenres] = useState<Genre[]>([]);
  // Remember the chosen genre for this visit, so coming back from a show lands where you were.
  const [genre, setGenreState] = useState<Genre | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem('still-watching.discover.genre') ?? 'null') as Genre | null;
    } catch {
      return null;
    }
  });
  const setGenre = (g: Genre | null) => {
    setGenreState(g);
    try {
      sessionStorage.setItem('still-watching.discover.genre', JSON.stringify(g));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (tmdbEnabled) tvGenres().then(setGenres).catch(() => {});
  }, []);

  return (
    <main className="screen discover">
      <header className="page-head">
        <h1 className="t-page-title">Discover</h1>
        <button type="button" className="icon-btn page-head__action" aria-label="Search" onClick={() => navigate({ name: 'search' })}>
          <Icon name="search" size={20} />
        </button>
      </header>

      <div className="genre-chips" role="tablist" aria-label="Genres">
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

      {genre ? <GenreGrid key={genre.id} genre={genre} /> : rails.map((r) => <Rail key={r.key} id={r.key} title={r.title} load={r.load} />)}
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

function GenreGrid({ genre }: { genre: Genre }) {
  const state = useList(() => discoverLists.byGenre(genre.id), `genre-${genre.id}`);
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
