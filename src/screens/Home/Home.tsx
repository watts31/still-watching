import { useState } from 'react';
import { FriendRow } from '../../components/FriendRow';
import { ShowCard } from '../../components/ShowCard';
import { activity, friends, shows } from '../../data/mock';
import { episodeKey, type Show } from '../../data/types';
import { nextEpisode, nextUpcoming, showProgress } from '../../lib/progress';
import { comingSoon } from '../../lib/toast';
import { useLibrary } from '../../state/library';
import { UpNextHero } from './UpNextHero';

const showsById = new Map(shows.map((s) => [s.id, s]));
const friendsById = new Map(friends.map((f) => [f.id, f]));

export function Home() {
  const lib = useLibrary();
  // Order is fixed when Home opens, so cards don't jump around as you log episodes.
  const [order] = useState(() => lib.recent.filter((id) => showsById.has(id)));
  const [announcement, setAnnouncement] = useState('');

  const lead = showsById.get(order[0]);
  const rest = order.slice(1).map((id) => showsById.get(id)!) as Show[];

  const mark = (show: Show) => (ep: Parameters<typeof episodeKey>[0]) => lib.markWatched(show.id, episodeKey(ep));

  return (
    <main className="screen home">
      {lead && (
        <UpNextHero
          show={lead}
          next={nextEpisode(lead, lib.watchedSet(lead.id))}
          upcoming={nextUpcoming(lead)}
          onMark={mark(lead)}
          onAnnounce={setAnnouncement}
        />
      )}

      <div className="home__sections">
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
                  next={nextEpisode(show, watched)}
                  upcoming={nextUpcoming(show)}
                  progress={showProgress(show, watched)}
                  onOpen={() => comingSoon('Show pages')}
                  onMark={(ep) => {
                    mark(show)(ep);
                    setAnnouncement(`Marked ${show.title} S${ep.season} E${ep.number} watched`);
                  }}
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
                  show={item.showId ? showsById.get(item.showId) : undefined}
                  onOpen={() => comingSoon(item.showId ? 'Show pages' : 'Shared lists')}
                />
              );
            })}
          </ul>
        </section>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </main>
  );
}
