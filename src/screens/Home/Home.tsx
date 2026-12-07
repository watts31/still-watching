import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ShowCard } from '../../components/ShowCard';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { nextEpisode, nextUpcoming, showProgress } from '../../lib/progress';
import { navigate } from '../../lib/router';
import { statusOf } from '../../lib/status';
import { kindOf, useCatalog, type CatalogStatus } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { upcomingFor } from '../../lib/upcoming';
import { UpcomingRow } from '../Upcoming/Upcoming';
import { InstallCard } from '../../components/InstallCard';
import { FriendsOnHome } from './FriendsOnHome';
import { PickOnHome } from '../Pick/PickOnHome';
import { PinSheet } from './PinSheet';
import { heroMovieId, MovieHero } from './MovieHero';
import { useLongPress } from '../../lib/useLongPress';
import { RecsOnHome } from '../Swaps/RecsOnHome';
import { SetupCard } from '../Setup/SetupCard';
import { MoviesToWatch } from './MoviesToWatch';
import { UpNextHero } from './UpNextHero';

const statusNotice: Partial<Record<CatalogStatus, string>> = {
  'no-token': 'Real show data is off. Add a TMDB token (VITE_TMDB_TOKEN) to load shows.',
  offline: 'Can’t reach TMDB right now. Showing what’s saved on this device.',
};

const open = (id: string) => navigate({ name: 'show', id });

export function Home() {
  const lib = useLibrary();
  const catalog = useCatalog();
  // Order is fixed when Home opens, so cards don't jump around as you log episodes.
  // Shows with an episode to watch lead; finished shows live on the Watched list instead.
  const [order] = useState(() => {
    const ids = [...lib.recent.filter((id) => lib.shows.includes(id)), ...lib.shows.filter((id) => !lib.recent.includes(id))].filter(
      (id) => kindOf(id) === 'tv' && statusOf(catalog.get(id), lib.watchedSet(id), lib.isDropped(id)) !== 'finished',
    );
    const hasNext = (id: string) => {
      const show = catalog.get(id);
      return !show?.loaded || nextEpisode(show, lib.watchedSet(id)) !== null;
    };
    return [...ids.filter(hasNext), ...ids.filter((id) => !hasNext(id))];
  });
  const [announcement, setAnnouncement] = useState('');

  const shows = order
    .filter((id) => lib.shows.includes(id) && !lib.isDropped(id)) // skip removed or dropped shows
    .map((id) => catalog.get(id))
    // Also skip finished shows whose details arrived after Home opened.
    .filter((s): s is Show => Boolean(s) && !(s!.loaded && statusOf(s, lib.watchedSet(s!.id), false) === 'finished'));
  // A pinned show keeps the banner; otherwise it's whatever you watched most recently.
  const pinAt = shows.findIndex((s) => s.id === lib.pinned);
  if (pinAt > 0) shows.unshift(...shows.splice(pinAt, 1));
  const [lead, ...rest] = shows;
  const [pinFor, setPinFor] = useState<string | null>(null);

  // A pin ends on its own once the show is finished, dropped, or removed.
  const pinnedShow = lib.pinned ? catalog.get(lib.pinned) : undefined;
  const pinOver =
    Boolean(lib.pinned) &&
    (!lib.shows.includes(lib.pinned!) || lib.isDropped(lib.pinned!) || Boolean(pinnedShow?.loaded && statusOf(pinnedShow, lib.watchedSet(lib.pinned!), false) === 'finished'));
  useEffect(() => {
    if (pinOver) lib.setPinned(undefined);
  }, [pinOver]); // eslint-disable-line react-hooks/exhaustive-deps

  const mark = (show: Show, ep: Episode) => {
    lib.markWatched(show.id, episodeKey(ep));
    setAnnouncement(`Marked ${show.title} S${ep.season} E${ep.number} watched`);
  };

  const notice = statusNotice[catalog.status];
  const upcoming = upcomingFor(lib, catalog.get, 30);

  // "Mostly movies": a movie leads Home and Movies to Watch comes first. Otherwise shows lead.
  const movieFirst = lib.focus === 'movie' && lib.shows.length > 0;
  const railShows = movieFirst ? shows : rest;
  const continueWatching = (railShows.length > 0 && (
    <section className="section" aria-labelledby="your-shows">
      <div className="section__head">
        <h2 id="your-shows" className="t-section-title">
          Continue Watching
        </h2>
        <button type="button" className="section__link" onClick={() => navigate({ name: 'search' })}>
          Add
        </button>
      </div>
      <div className="rail">
        {railShows.map((show) => {
          const watched = lib.watchedSet(show.id);
          return (
            <HoldToPin key={show.id} onHold={() => setPinFor(show.id)}>
              <ShowCard
                show={show}
                next={show.loaded ? nextEpisode(show, watched) : null}
                upcoming={nextUpcoming(show)}
                progress={showProgress(show, watched)}
                onMark={(ep) => mark(show, ep)}
                onOpen={() => open(show.id)}
                rewatch={Boolean(lib.rewatchOf(show.id))}
              />
            </HoldToPin>
          );
        })}
      </div>
    </section>
  ));

  return (
    <main className="screen home">
      {movieFirst ? (
        <MovieHero />
      ) : lead ? (
        <UpNextHero
          show={lead}
          next={lead.loaded ? nextEpisode(lead, lib.watchedSet(lead.id)) : null}
          upcoming={nextUpcoming(lead)}
          onMark={(ep) => lib.markWatched(lead.id, episodeKey(ep))}
          onAnnounce={setAnnouncement}
          onOpen={() => open(lead.id)}
          pinned={lead.id === lib.pinned}
          onPinMenu={() => setPinFor(lead.id)}
        />
      ) : (
        <section className="home-empty">
          <div className="home-empty__bar" aria-hidden="true" />
          <div className="home-empty__body">
            <span className="home-empty__icon" aria-hidden="true">
              <Icon name="play" size={28} />
            </span>
            <h1 className="t-page-title">Add shows and movies to get started</h1>
            <p>Add what you’re watching and we’ll keep track of what’s next, what’s new, and where to stream it.</p>
            <Button variant="primary" icon={<Icon name="search" size={18} strokeWidth={2.2} />} onClick={() => navigate({ name: 'search' })}>
              Search Shows and Movies
            </Button>
            <Button variant="secondary" icon={<Icon name="discover" size={18} />} onClick={() => navigate({ name: 'discover' })}>
              Browse What’s Popular
            </Button>
          </div>
        </section>
      )}

      <div className="home__sections">
        {notice && <p className="home__notice">{notice}</p>}
        <SetupCard />
        {movieFirst ? (
          <>
            <MoviesToWatch exclude={heroMovieId(lib)} />
            {continueWatching}
          </>
        ) : (
          <>
            {continueWatching}
            <MoviesToWatch />
          </>
        )}

        <PickOnHome />

        {upcoming.length > 0 && (
          <section className="section" aria-labelledby="coming-up">
            <div className="section__head">
              <h2 id="coming-up" className="t-section-title">
                Coming Up
              </h2>
              <button type="button" className="section__link" onClick={() => navigate({ name: 'upcoming' })}>
                See all
              </button>
            </div>
            <ul className="up-list">
              {upcoming.slice(0, 3).map((it) => (
                <UpcomingRow key={it.key} item={it} showDay />
              ))}
            </ul>
          </section>
        )}

        <RecsOnHome />

        <FriendsOnHome />

        <InstallCard dismissible />

        <footer className="credits">
          <a className="credits__tmdb" href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">
            TMDB
          </a>
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming data from JustWatch.</p>
          <a className="credits__link" href={`${import.meta.env.BASE_URL}privacy.html`}>
            Privacy Policy
          </a>
          <a className="credits__link" href={`${import.meta.env.BASE_URL}terms.html`}>
            Terms of Use
          </a>
        </footer>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
      {pinFor && <PinSheet showId={pinFor} onClose={() => setPinFor(null)} />}
    </main>
  );
}

/** Press and hold a Continue Watching card for Pin to Top. A normal tap still opens the show. */
function HoldToPin({ onHold, children }: { onHold: () => void; children: ReactNode }) {
  const { fired, handlers } = useLongPress(onHold);
  return (
    <div
      className="hold-wrap"
      {...handlers}
      onClickCapture={(e) => {
        if (fired.current) {
          e.preventDefault();
          e.stopPropagation();
          fired.current = false;
        }
      }}
    >
      {children}
    </div>
  );
}
