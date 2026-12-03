import { useState } from 'react';
import { FriendRow } from '../../components/FriendRow';
import { ShowCard } from '../../components/ShowCard';
import { activity, friends, starterShows } from '../../data/starter';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { nextEpisode, nextUpcoming, showProgress } from '../../lib/progress';
import { comingSoon } from '../../lib/toast';
import { useCatalog, type CatalogStatus } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { UpNextHero } from './UpNextHero';

const libraryIds = new Set(starterShows.filter((s) => s.inLibrary).map((s) => s.id));
const friendsById = new Map(friends.map((f) => [f.id, f]));

const statusNotice: Partial<Record<CatalogStatus, string>> = {
  'no-token': 'Real show data is off. Add a TMDB token (VITE_TMDB_TOKEN) to load shows.',
  offline: 'Can’t reach TMDB right now. Showing what’s saved on this device.',
};

export function Home() {
  const lib = useLibrary();
  const catalog = useCatalog();
  // Order is fixed when Home opens, so cards don't jump around as you log episodes.
  const [order] = useState(() => lib.recent.filter((id) => libraryIds.has(id)));
  const [announcement, setAnnouncement] = useState('');

  const shows = order.map((id) => catalog.get(id)).filter((s): s is Show => Boolean(s));
  const [lead, ...rest] = shows;

  const mark = (show: Show, ep: Episode) => {
    lib.markWatched(show.id, episodeKey(ep));
    setAnnouncement(`Marked ${show.title} S${ep.season} E${ep.number} watched`);
  };

  const notice = statusNotice[catalog.status];

  return (
    <main className="screen home">
      {lead && (
        <UpNextHero
          show={lead}
          next={lead.loaded ? nextEpisode(lead, lib.watchedSet(lead.id)) : null}
          upcoming={nextUpcoming(lead)}
          onMark={(ep) => lib.markWatched(lead.id, episodeKey(ep))}
          onAnnounce={setAnnouncement}
        />
      )}

      <div className="home__sections">
        {notice && <p className="home__notice">{notice}</p>}

        <section className="section" aria-labelledby="your-shows">
          <div className="section__head">
            <h2 id="your-shows" className="t-section-title">
              Your Shows
            </h2>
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
                  onOpen={() => comingSoon('Show pages')}
                />
              );
            })}
          </div>
        </section>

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
              return (
                <FriendRow
                  key={item.id}
                  item={item}
                  friend={friend}
                  show={item.showId ? catalog.get(item.showId) : undefined}
                  onOpen={() => comingSoon(item.showId ? 'Show pages' : 'Shared lists')}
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
        </footer>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </main>
  );
}
