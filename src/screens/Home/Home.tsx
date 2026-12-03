import { useState } from 'react';
import { Button } from '../../components/Button';
import { FriendRow } from '../../components/FriendRow';
import { Icon } from '../../components/Icon';
import { ShowCard } from '../../components/ShowCard';
import { activity, friends } from '../../data/starter';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { nextEpisode, nextUpcoming, showProgress } from '../../lib/progress';
import { navigate } from '../../lib/router';
import { statusOf } from '../../lib/status';
import { comingSoon } from '../../lib/toast';
import { kindOf, useCatalog, type CatalogStatus } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { upcomingFor } from '../../lib/upcoming';
import { UpcomingRow } from '../Upcoming/Upcoming';
import { MoviesToWatch } from './MoviesToWatch';
import { UpNextHero } from './UpNextHero';

const friendsById = new Map(friends.map((f) => [f.id, f]));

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
  const [lead, ...rest] = shows;

  const mark = (show: Show, ep: Episode) => {
    lib.markWatched(show.id, episodeKey(ep));
    setAnnouncement(`Marked ${show.title} S${ep.season} E${ep.number} watched`);
  };

  const notice = statusNotice[catalog.status];
  const upcoming = upcomingFor(lib, catalog.get, 30);

  return (
    <main className="screen home">
      {lead ? (
        <UpNextHero
          show={lead}
          next={lead.loaded ? nextEpisode(lead, lib.watchedSet(lead.id)) : null}
          upcoming={nextUpcoming(lead)}
          onMark={(ep) => lib.markWatched(lead.id, episodeKey(ep))}
          onAnnounce={setAnnouncement}
          onOpen={() => open(lead.id)}
        />
      ) : (
        <section className="home-empty">
          <span className="logo">
            Still Watching<span className="logo__mark">?</span>
          </span>
          <h1 className="t-page-title">Start your list</h1>
          <p>Add the shows you’re watching and we’ll keep track of what’s next. Movies too.</p>
          <Button variant="primary" icon={<Icon name="search" size={18} strokeWidth={2.2} />} onClick={() => navigate({ name: 'search' })}>
            Find a Show
          </Button>
        </section>
      )}

      <div className="home__sections">
        {notice && <p className="home__notice">{notice}</p>}

        {rest.length > 0 && (
          <section className="section" aria-labelledby="your-shows">
            <div className="section__head">
              <h2 id="your-shows" className="t-section-title">
                Your Shows
              </h2>
              <button type="button" className="section__link" onClick={() => navigate({ name: 'search' })}>
                Add
              </button>
            </div>
            <div className="rail">
              {rest.map((show) => {
                const watched = lib.watchedSet(show.id);
                return (
                  <ShowCard
                    key={show.id}
                    show={show}
                    next={show.loaded ? nextEpisode(show, watched) : null}
                    upcoming={nextUpcoming(show)}
                    progress={showProgress(show, watched)}
                    onMark={(ep) => mark(show, ep)}
                    onOpen={() => open(show.id)}
                  />
                );
              })}
            </div>
          </section>
        )}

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

        <MoviesToWatch />

        <section className="section" aria-labelledby="friends-feed">
          <div className="section__head">
            <h2 id="friends-feed" className="t-section-title">
              Friends
            </h2>
            <button type="button" className="section__link" onClick={() => comingSoon('The full friends feed')}>
              See all
            </button>
          </div>
          <ul className="friend-list">
            {activity.map((item) => {
              const friend = friendsById.get(item.friendId);
              if (!friend) return null;
              const showId = item.showId;
              return (
                <FriendRow
                  key={item.id}
                  item={item}
                  friend={friend}
                  show={showId ? catalog.get(showId) : undefined}
                  onOpen={() => (showId ? open(showId) : comingSoon('Shared lists'))}
                />
              );
            })}
          </ul>
        </section>

        <footer className="credits">
          <a className="credits__tmdb" href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">
            TMDB
          </a>
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming data from JustWatch.</p>
          <a className="credits__link" href={`${import.meta.env.BASE_URL}privacy.html`}>
            Privacy Policy
          </a>
        </footer>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </main>
  );
}
