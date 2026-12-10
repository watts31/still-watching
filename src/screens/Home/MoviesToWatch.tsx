import { titleHold } from '../../components/TitleActions';
import { ratedToast } from '../../components/RateMore';
import { useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { RatingScreen } from '../../components/RatingScreen';
import { MOVIE_KEY, type Show } from '../../data/types';
import { toStored } from '../../lib/rating';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { kindOf, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

/**
 * Your movie watchlist on Home. Tap ✓ when you've seen one: it's marked watched and the rating
 * screen opens. The row keeps its order while you're here (no jumping); watched movies leave next visit.
 */
export function MoviesToWatch({ exclude }: { exclude?: string } = {}) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const [ids] = useState(() => lib.shows.filter((id) => kindOf(id) === 'movie' && !lib.watchedSet(id).has(MOVIE_KEY)));
  const [rating, setRating] = useState<Show | null>(null);

  const movies = ids
    .filter((id) => lib.shows.includes(id) && id !== exclude)
    .map((id) => catalog.get(id))
    .filter((m): m is Show => Boolean(m));
  if (movies.length === 0) return null;

  return (
    <section className="section" aria-labelledby="movies-to-watch">
      <div className="section__head">
        <h2 id="movies-to-watch" className="t-section-title">
          Movies to Watch
        </h2>
        <button type="button" className="section__link" onClick={() => navigate({ name: 'discover' })}>
          Find more
        </button>
      </div>
      <div className="rail">
        {movies.map((movie) => {
          const seen = lib.watchedSet(movie.id).has(MOVIE_KEY);
          return (
            <div key={movie.id} className={`movie-tile${seen ? ' is-seen' : ''}`}>
              <button type="button" className="movie-tile__open" {...titleHold(movie.id)} onClick={() => navigate({ name: 'show', id: movie.id })}>
                <Artwork art={movie.artwork} kind="poster" size="w342" alt="" />
                <span className="movie-tile__title">{movie.title || ' '}</span>
              </button>
              <button
                type="button"
                className="movie-tile__check"
                aria-pressed={seen}
                aria-label={seen ? `${movie.title} watched. Tap to undo` : `Mark ${movie.title} watched`}
                onClick={() => {
                  if (seen) {
                    lib.unmarkWatched(movie.id, MOVIE_KEY);
                    return;
                  }
                  lib.markWatched(movie.id, MOVIE_KEY);
                  if (lib.ratings[movie.id]) showToast(`Watched ${movie.title}`);
                  else setRating(movie);
                }}
              >
                <Icon name="check" size={18} strokeWidth={2.6} />
              </button>
            </div>
          );
        })}
      </div>

      {rating && (
        <RatingScreen
          title={rating.title}
          subtitle="You watched it. How was it?"
          art={rating.artwork}
          onClose={() => setRating(null)}
          onCommit={(stars) => {
            lib.rate(rating.id, toStored(stars));
            ratedToast(rating.id, rating.title, stars);
          }}
        />
      )}
    </section>
  );
}
