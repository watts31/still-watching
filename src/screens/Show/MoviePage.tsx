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

type OpenSheet = null | 'watch' | 'trailer' | 'rate' | 'lists' | 'talk' | 'rec' | 'share';

/** A movie: same look as a show page, but one Mark Watched instead of seasons and episodes. */
export function MovieDetail({ show: movie, lib }: { show: Show; lib: ReturnType<typeof useLibrary> }) {
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const close = useCallback(() => setSheet(null), []);
  const watched = lib.watchedSet(movie.id).has(MOVIE_KEY);
  const onWatchlist = lib.has(movie.id);
  const myRating = lib.ratings[movie.id];
  const friendRatings = useFriends().ratingsFor(movie.id);
  const inCustomLists = lib.top.includes(movie.id) || lib.lists.some((l) => l.showIds.includes(movie.id));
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
              variant="secondary"
              grow
              className="is-on"
              aria-pressed="true"
              icon={<Icon name="check" size={18} strokeWidth={2.4} />}
              onClick={() => {
                lib.unmarkWatched(movie.id, MOVIE_KEY);
                showToast('Marked as not watched');
              }}
            >
              Watched
            </Button>
          ) : (
            <Button
              variant="primary"
              grow
              icon={<Icon name="check" size={18} strokeWidth={2.4} />}
              onClick={() => {
                lib.markWatched(movie.id, MOVIE_KEY);
                showToast(`Watched ${movie.title}`);
                if (!myRating) setSheet('rate'); // offer a rating right away
              }}
            >
              Mark Watched
            </Button>
          )}
          <Button
            variant="secondary"
            iconOnly
            className={inCustomLists ? 'is-on' : undefined}
            aria-label="Add to list"
            icon={<Icon name="lists" size={20} strokeWidth={2} />}
            onClick={() => setSheet('lists')}
          />
          <Button
            variant="secondary"
            iconOnly
            aria-label="Share with friends"
            icon={<Icon name="send" size={19} strokeWidth={2} />}
            onClick={() => setSheet('share')}
          />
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
        </div>

        <RatingTrio mine={myRating} everyone={movie.rating} friends={friendRatings} title={movie.title} onRate={() => setSheet('rate')} />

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
      </div>

      {sheet === 'watch' && <WhereToWatchSheet show={movie} onClose={close} />}
      {sheet === 'lists' && <AddToListSheet show={movie} onClose={close} />}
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
