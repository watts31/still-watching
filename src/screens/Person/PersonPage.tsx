import { useEffect, useMemo, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { titleHold } from '../../components/TitleActions';
import { MOVIE_KEY } from '../../data/types';
import { fmtStars, toStars } from '../../lib/rating';
import { goBack, navigate } from '../../lib/router';
import { imageUrl, personDetails, type FilmCredit, type PersonDetails } from '../../lib/tmdb';
import { showIdFor, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

type Filter = 'all' | 'mine' | 'unseen';

/** Someone's page: what they're known for, and everything they've been in, with what you've seen marked. */
export function PersonPage({ id }: { id: string }) {
  const lib = useLibrary();
  const [p, setP] = useState<PersonDetails | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [bioOpen, setBioOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    personDetails(Number(id))
      .then((d) => alive && setP(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id]);

  const seenIt = (c: FilmCredit) => {
    const tid = showIdFor(c.tmdbId, c.kind);
    const w = lib.watchedSet(tid);
    return Boolean(lib.ratings[tid]) || (c.kind === 'movie' ? w.has(MOVIE_KEY) : w.size > 0);
  };
  const credits = p?.credits ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const out = credits.filter((c) => !c.releaseDate || c.releaseDate <= today);
  const seenCount = out.filter(seenIt).length;
  const knownFor = useMemo(() => [...out].sort((a, b) => b.votes - a.votes).slice(0, 8), [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = credits.filter((c) => (filter === 'mine' ? seenIt(c) : filter === 'unseen' ? !seenIt(c) && (!c.releaseDate || c.releaseDate <= today) : true));

  return (
    <main className="screen person">
      <header className="list-detail__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
      </header>
      {failed ? (
        <p className="list-detail__empty">Couldn’t load this person. Check your connection and try again.</p>
      ) : !p ? (
        <div className="person__head is-loading" aria-label="Loading" />
      ) : (
        <>
          <div className="person__head">
            <div className="person__photo">{p.profilePath ? <img src={imageUrl(p.profilePath, 'w342')} alt="" /> : <span className="person__initials">{p.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>}</div>
            <div>
              <h1 className="t-page-title">{p.name}</h1>
              <p className="t-caption">{p.department === 'Directing' ? 'Director' : p.department === 'Writing' ? 'Writer' : 'Actor'}</p>
              {out.length > 0 && (
                <p className="person__seen">
                  You’ve seen <strong>{seenCount}</strong> of {out.length}
                </p>
              )}
            </div>
          </div>
          {p.bio && (
            <>
              <p className={`person__bio${bioOpen ? ' is-open' : ''}`}>{p.bio}</p>
              {!bioOpen && p.bio.length > 220 && (
                <button type="button" className="person__more" onClick={() => setBioOpen(true)}>
                  More
                </button>
              )}
            </>
          )}

          {knownFor.length > 0 && (
            <section className="related">
              <div className="related__head">
                <h2 className="t-section-title">Known For</h2>
              </div>
              <div className="related__row" role="list">
                {knownFor.map((c) => (
                  <CreditTile key={`${c.kind}-${c.tmdbId}`} c={c} />
                ))}
              </div>
            </section>
          )}

          <section className="person__all">
            <div className="search__chips person__filter" role="tablist" aria-label="Filter">
              {(
                [
                  ['all', 'All'],
                  ['mine', 'Seen'],
                  ['unseen', 'Haven’t Seen'],
                ] as [Filter, string][]
              ).map(([k, label]) => (
                <button key={k} type="button" role="tab" aria-selected={filter === k} className={`genre-chip${filter === k ? ' is-active' : ''}`} onClick={() => setFilter(k)}>
                  {label}
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p className="list-detail__empty">{filter === 'mine' ? 'Nothing you’ve seen yet.' : 'You’ve seen it all. Impressive.'}</p>
            ) : (
              <ul className="credit-list">
                {shown.map((c) => (
                  <CreditRow key={`${c.kind}-${c.tmdbId}`} c={c} seen={seenIt(c)} upcoming={Boolean(c.releaseDate && c.releaseDate > today)} />
                ))}
              </ul>
            )}
          </section>
          <p className="related__hint">Press and hold any poster for quick actions, like rating it.</p>
        </>
      )}
    </main>
  );
}

function useOpen() {
  const catalog = useCatalog();
  return (c: FilmCredit) => {
    catalog.ensure({ kind: c.kind, tmdbId: c.tmdbId, title: c.title, posterPath: c.posterPath, backdropPath: c.backdropPath });
    navigate({ name: 'show', id: showIdFor(c.tmdbId, c.kind) });
  };
}

function CreditTile({ c }: { c: FilmCredit }) {
  const lib = useLibrary();
  const open = useOpen();
  const tid = showIdFor(c.tmdbId, c.kind);
  const mine = lib.ratings[tid];
  return (
    <button type="button" role="listitem" className="related-tile" {...titleHold(tid, c.title, c.posterPath)} onClick={() => open(c)}>
      <Artwork art={{ tone: '#1a1c22', posterPath: c.posterPath }} kind="poster" size="w342" alt="" className="related-tile__poster">
        {mine && <span className="related-tile__badge">★{fmtStars(toStars(mine))}</span>}
      </Artwork>
      <span className="related-tile__title">{c.title}</span>
      <span className="t-caption">{c.year ?? ' '}</span>
    </button>
  );
}

function CreditRow({ c, seen, upcoming }: { c: FilmCredit; seen: boolean; upcoming: boolean }) {
  const lib = useLibrary();
  const open = useOpen();
  const tid = showIdFor(c.tmdbId, c.kind);
  const mine = lib.ratings[tid];
  return (
    <li>
      <button type="button" className="credit-row" {...titleHold(tid, c.title, c.posterPath)} onClick={() => open(c)}>
        <Artwork art={{ tone: '#1a1c22', posterPath: c.posterPath }} kind="poster" size="w154" alt="" className="credit-row__poster" />
        <span className="credit-row__text">
          <span className="credit-row__title">{c.title}</span>
          <span className="t-caption">
            {[upcoming ? 'Coming soon' : c.year, c.kind === 'tv' ? 'Show' : 'Movie', c.role].filter(Boolean).join(' · ')}
          </span>
        </span>
        {mine ? <span className="credit-row__mine">★{fmtStars(toStars(mine))}</span> : seen ? <Icon name="check" size={18} strokeWidth={2.6} className="credit-row__check" /> : null}
      </button>
    </li>
  );
}
