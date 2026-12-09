import { titleHold } from '../../components/TitleActions';
import { useEffect, useRef, useState } from 'react';
import { useMarkSeen } from '../../lib/useMarkSeen';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { imageUrl, searchAll, searchPeople, tmdbEnabled, trendingAll, type PersonResult, type SearchResult } from '../../lib/tmdb';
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
  const [people, setPeople] = useState<PersonResult[]>([]);
  const [kind, setKind] = useState<'all' | 'tv' | 'movie' | 'people'>('all');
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
        Promise.all([q ? searchAll(q) : trendingAll(), q ? searchPeople(q).catch(() => [] as PersonResult[]) : Promise.resolve([] as PersonResult[])])
          .then(([r, ppl]) => {
            if (ticket !== latest.current) return; // an older search finished late: ignore it
            setResults(r);
            setPeople(ppl);
            setStatus('done');
          })
          .catch(() => ticket === latest.current && setStatus('error'));
      },
      q ? 280 : 0,
    );
    return () => clearTimeout(timer);
  }, [q]);

  // "All" shows the top few people above titles; "People" shows only people.
  const shownPeople = !q ? [] : kind === 'people' ? people : kind === 'all' ? people.slice(0, 3) : [];
  const shownTitles = kind === 'people' ? [] : kind === 'all' ? results : results.filter((r) => r.kind === kind);

  return (
    <main className="search">
      <header className="search__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <label className="search__field">
          <Icon name="search" size={18} />
          <span className="visually-hidden">Search shows, movies and people</span>
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Search shows, movies, people"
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

      {q && (
        <div className="search__chips" role="tablist" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['tv', 'Shows'],
              ['movie', 'Movies'],
              ['people', 'People'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className={`genre-chip${kind === k ? ' is-active' : ''}`} onClick={() => setKind(k)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <h1 className="t-eyebrow search__heading">{q ? 'Results' : 'Trending this week'}</h1>

      {status === 'error' && <p className="search__message">Can’t reach TMDB right now. Check your connection and try again.</p>}
      {status === 'done' && shownTitles.length === 0 && shownPeople.length === 0 && <p className="search__message">Nothing found for “{q}”.</p>}

      {shownPeople.length > 0 && (
        <ul className="search__people">
          {shownPeople.map((p) => (
            <li key={p.id}>
              <button type="button" className="person-result" onClick={() => navigate({ name: 'person', id: String(p.id) })}>
                <span className="person-result__photo">{p.profilePath ? <img src={imageUrl(p.profilePath, 'w154')} alt="" /> : p.name.slice(0, 1)}</span>
                <span className="person-result__text">
                  <span className="person-result__name">{p.name}</span>
                  <span className="t-caption">{[p.department === 'Directing' ? 'Director' : p.department === 'Acting' ? 'Actor' : p.department, ...(p.knownFor ?? [])].filter(Boolean).join(' · ')}</span>
                </span>
                <Icon name="chevronRight" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ul className={`search__results${status === 'loading' ? ' is-loading' : ''}`} aria-busy={status === 'loading'}>
        {shownTitles.map((r) => (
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
        aria-label={added ? `Remove ${result.title} from ${home}` : `Add ${result.title} to ${home}`}
        aria-pressed={added}
        onClick={() => {
          if (added) {
            // Tapped by mistake? The check takes it back off, with an Undo.
            lib.removeShow(id);
            showToast(`Removed ${result.title} from ${home}`, 5000, { label: 'Undo', run: () => lib.addShow(id) });
            return;
          }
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
