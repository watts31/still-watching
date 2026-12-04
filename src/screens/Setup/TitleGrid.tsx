import { useEffect, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import type { Kind } from '../../data/types';
import { discoverRails, searchAll, type SearchResult } from '../../lib/tmdb';
import { showIdFor, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

/** Tap posters to add them (tap again to undo). Popular picks, or search for anything. */
export function TitleGrid({ kind }: { kind: Kind }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const [popular, setPopular] = useState<SearchResult[] | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<SearchResult[] | null>(null);

  useEffect(() => {
    const rails = discoverRails[kind];
    Promise.all([rails[0].load(), rails[2].load()].map((p) => p.catch(() => [] as SearchResult[]))).then(([a, b]) => {
      const seen = new Set<number>();
      setPopular([...a, ...b].filter((r) => !seen.has(r.tmdbId) && seen.add(r.tmdbId)).slice(0, 30));
    });
  }, [kind]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setFound(null);
    let alive = true;
    const t = setTimeout(
      () =>
        searchAll(term)
          .then((r) => alive && setFound(r.filter((x) => x.kind === kind)))
          .catch(() => alive && setFound([])),
      300,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, kind]);

  const items = found ?? popular;
  const toggle = (r: SearchResult) => {
    const id = showIdFor(r.tmdbId, r.kind);
    if (lib.has(id)) return lib.removeShow(id);
    catalog.ensure({ kind: r.kind, tmdbId: r.tmdbId, title: r.title, posterPath: r.posterPath, backdropPath: r.backdropPath });
    lib.addShow(id);
  };

  return (
    <div className="title-grid-wrap">
      <label className="search__field setup-search">
        <Icon name="search" size={18} />
        <input type="search" placeholder={kind === 'tv' ? 'Search shows' : 'Search movies'} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </label>
      {items === null ? (
        <div className="title-grid">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="title-grid__ghost" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="friends__empty">{found ? 'Nothing found. Try another spelling.' : 'Couldn’t load suggestions. Try searching instead.'}</p>
      ) : (
        <ul className="title-grid">
          {items.map((r) => {
            const on = lib.has(showIdFor(r.tmdbId, r.kind));
            return (
              <li key={r.tmdbId}>
                <button type="button" className={`title-grid__item${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={r.title} onClick={() => toggle(r)}>
                  <Artwork art={{ tone: '#1a1c22', posterPath: r.posterPath }} kind="poster" size="w342" className="title-grid__poster" />
                  <span className="title-grid__check" aria-hidden="true">
                    <Icon name="check" size={16} strokeWidth={3} />
                  </span>
                  <span className="title-grid__name">{r.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
