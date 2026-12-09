import { useCallback, useState } from 'react';
import { Button } from '../../components/Button';
import { TalkSheet } from '../Chat/TalkSheet';
import { RecommendSheet } from '../Swaps/RecommendSheet';
import { ShareSheet } from '../Swaps/ShareSheet';
import { Icon } from '../../components/Icon';
import { RatingScreen } from '../../components/RatingScreen';
import { TrailerPlayer } from '../../components/TrailerPlayer';
import { WhereToWatchSheet } from '../../components/WhereToWatchSheet';
import { MOVIE_KEY, type Show } from '../../data/types';
import { shortDate } from '../../lib/progress';
import { fmtPublic, fmtStars, toStars, toStored } from '../../lib/rating';
import { showToast } from '../../lib/toast';
import type { useLibrary } from '../../state/library';
import { AddToListSheet } from './AddToListSheet';
import { Overview, TitleHero, WhereToWatchSection, fmtRuntime } from './parts';
import { useFriends } from '../../state/friends';
import { RatingTrio } from './RatingTrio';
import { MoreSheet, RewatchBanner, WatchHistory } from './MoreSheet';
import { Related } from './Related';

type OpenSheet = null | 'watch' | 'trailer' | 'rate' | 'lists' | 'talk' | 'rec' | 'share' | 'more';

/** A movie: same look as a show page, but one Mark Watched instead of seasons and episodes. */
export function MovieDetail({ show: movie, lib }: { show: Show; lib: ReturnType<typeof useLibrary> }) {
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const close = useCallback(() => setSheet(null), []);
  const watched = lib.watchedSet(movie.id).has(MOVIE_KEY);
  const onWatchlist = lib.has(movie.id);
  const myRating = lib.ratings[movie.id];
  const friendRatings = useFriends().ratingsFor(movie.id);
  const upcoming = movie.releaseDate && movie.releaseDate > new Date().toISOString().slice(0, 10);

  const meta = [
    movie.year,
    movie.genres.slice(0, 2).join(', ') || undefined,
    fmtRuntime(movie.runtimeMin),
    movie.rating ? `★ ${fmtPublic(movie.rating)}` : undefined,
  ];

  return (
    <main className="screen show">
      <TitleHero show={movie} meta={meta} onTrailer={() => setSheet('trailer')} />

      <div className="show__body">
        <div className="show__actions">
          {!movie.loaded ? (
            <p className="show__status">{' '}</p>
          ) : upcoming ? (
            <p className="show__status">Out {shortDate(movie.releaseDate!)}</p>
          ) : watched ? (
            <Button
              variant="primary"
              grow
              icon={<Icon name="rewatch" size={18} strokeWidth={2.2} />}
              onClick={() => {
                lib.startRewatch(movie.id);
                showToast('Rewatch started. Your old rating is hidden until you finish');
              }}
            >
              Rewatch
            </Button>
          ) : (
            <Button
              variant="primary"
              grow
              icon={<Icon name="check" size={18} strokeWidth={2.4} />}
              onClick={() => {
                lib.markWatched(movie.id, MOVIE_KEY);
                showToast(`Watched ${movie.title}`);
                if (!myRating && !lib.rewatchOf(movie.id)) setSheet('rate'); // offer a rating right away (a rewatch asks at the reveal)
              }}
            >
              Mark Watched
            </Button>
          )}
          <Button
            variant="secondary"
            iconOnly
            className={onWatchlist ? 'is-on' : undefined}
            aria-pressed={onWatchlist}
            aria-label={onWatchlist ? 'In Movies to Watch. Tap to remove' : 'Add to Movies to Watch'}
            icon={<Icon name={onWatchlist ? 'check' : 'plus'} size={20} strokeWidth={2.2} />}
            onClick={() => {
              if (onWatchlist) {
                lib.removeShow(movie.id);
                showToast(`Removed ${movie.title} from Movies to Watch`);
              } else {
                lib.addShow(movie.id);
                showToast(`Added ${movie.title} to Movies to Watch`);
              }
            }}
          />
          <Button variant="secondary" iconOnly aria-label="More options" icon={<Icon name="more" size={22} strokeWidth={2.4} />} onClick={() => setSheet('more')} />
        </div>
        <RewatchBanner id={movie.id} onOptions={() => setSheet('more')} />

        <RatingTrio mine={myRating} everyone={movie.rating} friends={friendRatings} title={movie.title} onRate={() => setSheet('rate')} />
        <WatchHistory id={movie.id} fmt={(r) => fmtStars(toStars(r))} />

        <WhereToWatchSection show={movie} onOpen={() => setSheet('watch')} />

        <Overview text={movie.overview} />

        {(movie.director || (movie.cast && movie.cast.length > 0)) && (
          <section className="show__section credits-list">
            {movie.director && (
              <p>
                <span className="t-eyebrow">Directed by</span>
                {movie.director}
              </p>
            )}
            {movie.cast && movie.cast.length > 0 && (
              <p>
                <span className="t-eyebrow">Starring</span>
                {movie.cast.join(', ')}
              </p>
            )}
          </section>
        )}
        {movie.loaded && <Related show={movie} />}
      </div>

      {sheet === 'watch' && <WhereToWatchSheet show={movie} onClose={close} />}
      {sheet === 'lists' && <AddToListSheet show={movie} onClose={close} />}
      {sheet === 'more' && <MoreSheet show={movie} onClose={close} onLists={() => setSheet('lists')} onShare={() => setSheet('share')} />}
      {sheet === 'trailer' && movie.trailer && <TrailerPlayer youtubeKey={movie.trailer.youtubeKey} title={movie.title} onClose={close} />}
      {sheet === 'rate' && (
        <RatingScreen
          title={movie.title}
          art={movie.artwork}
          value={myRating ? toStars(myRating) : undefined}
          onClose={close}
          onCommit={(stars) => {
            lib.rate(movie.id, toStored(stars));
            if (!watched) lib.markWatched(movie.id, MOVIE_KEY); // rating it means you've seen it
            showToast(`Rated ${movie.title} ★ ${fmtStars(stars)}`);
          }}
          onRemove={() => {
            lib.rate(movie.id, null);
            showToast('Rating removed');
          }}
        />
      )}
      {sheet === 'talk' && <TalkSheet titleId={movie.id} title={movie.title} onClose={close} />}
      {sheet === 'rec' && <RecommendSheet titleId={movie.id} title={movie.title} onClose={close} />}
      {sheet === 'share' && <ShareSheet title={movie.title} onClose={close} onRecommend={() => setSheet('rec')} onTalk={() => setSheet('talk')} />}
    </main>
  );
}
