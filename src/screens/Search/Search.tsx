import { titleHold } from '../../components/TitleActions';
import { useEffect, useRef, useState } from 'react';
import { useMarkSeen } from '../../lib/useMarkSeen';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { searchAll, tmdbEnabled, trendingAll, type SearchResult } from '../../lib/tmdb';
import { fmtPublic } from '../../lib/rating';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { showIdFor, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

type Status = 'loading' | 'done' | 'error';

/** Search TMDB for shows and movies together; empty search shows what's trending this week. */
export function Search() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const latest = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const q = query.trim();

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    if (!tmdbEnabled) {
      setStatus('error');
      return;
    }
    const ticket = ++latest.current;
    setStatus('loading');
    // Wait for a pause in typing so we don't search on every letter.
    const timer = setTimeout(
      () => {
        (q ? searchAll(q) : trendingAll())
          .then((r) => {
            if (ticket !== latest.current) return; // an older search finished late: ignore it
            setResults(r);
            setStatus('done');
          })
          .catch(() => ticket === latest.current && setStatus('error'));
      },
      q ? 280 : 0,
    );
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <main className="search">
      <header className="search__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <label className="search__field">
          <Icon name="search" size={18} />
          <span className="visually-hidden">Search shows and movies</span>
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Search shows and movies"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="search__clear" aria-label="Clear search" onClick={() => setQuery('')}>
              <Icon name="close" size={16} strokeWidth={2.2} />
            </button>
          )}
        </label>
      </header>

      <h1 className="t-eyebrow search__heading">{q ? 'Results' : 'Trending this week'}</h1>

      {status === 'error' && <p className="search__message">Can’t reach TMDB right now. Check your connection and try again.</p>}
      {status === 'done' && results.length === 0 && <p className="search__message">Nothing found for “{q}”.</p>}

      <ul className={`search__results${status === 'loading' ? ' is-loading' : ''}`} aria-busy={status === 'loading'}>
        {results.map((r) => (
          <ResultRow key={`${r.kind}-${r.tmdbId}`} result={r} />
        ))}
      </ul>
    </main>
  );
}

function ResultRow({ result }: { result: SearchResult }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const id = showIdFor(result.tmdbId, result.kind);
  const added = lib.has(id);
  const seed = { kind: result.kind, tmdbId: result.tmdbId, title: result.title, posterPath: result.posterPath, backdropPath: result.backdropPath };
  const meta = [result.year, result.rating ? `★ ${fmtPublic(result.rating)}` : undefined].filter(Boolean).join(' · ');
  const home = result.kind === 'movie' ? 'Movies to Watch' : 'Your Shows';
  const markSeen = useMarkSeen();

  return (
    <li className="result">
      <button
        type="button"
        className="result__open"
        {...titleHold(id, result.title, result.posterPath)}
        onClick={() => {
          catalog.ensure(seed);
          navigate({ name: 'show', id });
        }}
      >
        <Artwork art={{ tone: '#1a1c22', posterPath: result.posterPath }} kind="poster" size="w154" className="result__poster" />
        <span className="result__text">
          <span className="t-row-title">{result.title}</span>
          <span className="t-caption">
            <span className={`kind-tag kind-tag--${result.kind}`}>{result.kind === 'movie' ? 'Movie' : 'Show'}</span>
            {meta}
          </span>
        </span>
      </button>
      <button
        type="button"
        className={`result__add${added ? ' is-added' : ''}`}
        aria-label={added ? `${result.title} is in ${home}` : `Add ${result.title} to ${home}`}
        aria-pressed={added}
        onClick={() => {
          if (added) return;
          catalog.ensure(seed);
          lib.addShow(id);
          showToast(`Added ${result.title} to ${home}`, 5000, {
            label: 'Already Seen It',
            run: async () => {
              const ok = await markSeen(id);
              showToast(ok ? `Marked ${result.title} as watched` : 'Couldn’t load the episodes. Try from its page');
            },
          });
        }}
      >
        <Icon name={added ? 'check' : 'plus'} size={18} strokeWidth={2.4} />
      </button>
    </li>
  );
}
