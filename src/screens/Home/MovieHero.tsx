import { titleHold } from '../../components/TitleActions';
import { useEffect, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { WhereToWatchSheet } from '../../components/WhereToWatchSheet';
import { MOVIE_KEY, type Show } from '../../data/types';
import { navigate } from '../../lib/router';
import { isMine } from '../../lib/services';
import { discoverRails, type SearchResult } from '../../lib/tmdb';
import { showToast } from '../../lib/toast';
import { showIdFor, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { fmtRuntime } from '../Show/parts';

/**
 * The big banner for people who mostly watch movies: the next movie on your list, or — if your
 * list is empty — a popular one (on your services when we know them) as a suggestion.
 */
/** The movie the banner features: the one you added most recently and haven't watched. */
export const heroMovieId = (lib: ReturnType<typeof useLibrary>) =>
  [...lib.recent, ...lib.shows].find((id) => id.startsWith('movie-') && lib.shows.includes(id) && !lib.watchedSet(id).has(MOVIE_KEY));

export function MovieHero() {
  const lib = useLibrary();
  const catalog = useCatalog();
  const [sheet, setSheet] = useState(false);
  const [suggested, setSuggested] = useState<string | null>(null);

  const mine = heroMovieId(lib);
  useEffect(() => {
    if (mine || suggested) return;
    discoverRails.movie[0]
      .load()
      .then((rs: SearchResult[]) => {
        const pick = rs.find((r) => !lib.has(showIdFor(r.tmdbId, 'movie'))) ?? rs[0];
        if (!pick) return;
        catalog.ensure({ kind: 'movie', tmdbId: pick.tmdbId, title: pick.title, posterPath: pick.posterPath, backdropPath: pick.backdropPath });
        setSuggested(showIdFor(pick.tmdbId, 'movie'));
      })
      .catch(() => {});
  }, [mine, suggested]); // eslint-disable-line react-hooks/exhaustive-deps

  const id = mine ?? suggested;
  const movie: Show | undefined = id ? catalog.get(id) : undefined;
  if (!id || !movie) return <section className="hero hero--empty" aria-hidden="true"><div className="hero__bar" /></section>;

  const onYours = (movie.watch?.stream ?? []).find((p) => isMine(p, lib.services));
  const eyebrow = mine ? (onYours ? `On your ${onYours.name}` : 'Next on your list') : 'Popular right now';
  const detail = [movie.year, movie.genres.slice(0, 2).join(', ') || undefined, movie.runtimeMin ? fmtRuntime(movie.runtimeMin) : undefined].filter(Boolean).join(' · ');

  return (
    <section className="hero" aria-label={`${eyebrow}: ${movie.title}`}>
      <Artwork art={movie.artwork} kind="backdrop" size="w1280" className="hero__art" priority />
      <div className="hero__scrim-top" aria-hidden="true" />
      <div className="hero__scrim" aria-hidden="true" />
      <div className="hero__bar" aria-hidden="true" />
      <div className="hero__body">
        <p className="t-eyebrow hero__eyebrow">{eyebrow}</p>
        <h1 className="t-hero-title">
          <button type="button" className="hero__title-btn" {...titleHold(id)} onClick={() => navigate({ name: 'show', id })}>
            {movie.title}
          </button>
        </h1>
        {detail && <p className="hero__detail">{detail}</p>}
        <div className="hero__buttons">
          {mine ? (
            <Button
              variant="primary"
              grow
              icon={<Icon name="check" size={18} strokeWidth={2.4} />}
              onClick={() => {
                lib.markWatched(id, MOVIE_KEY);
                showToast(`Marked ${movie.title} watched`);
              }}
            >
              Watched It
            </Button>
          ) : (
            <Button
              variant="primary"
              grow
              icon={<Icon name="plus" size={18} strokeWidth={2.4} />}
              onClick={() => {
                lib.addShow(id);
                showToast(`Added ${movie.title} to Movies to Watch`);
              }}
            >
              Add to My List
            </Button>
          )}
          <Button variant="frosted" grow disabled={!movie.loaded} onClick={() => setSheet(true)}>
            Where to Watch
          </Button>
        </div>
      </div>
      {sheet && <WhereToWatchSheet show={movie} onClose={() => setSheet(false)} />}
    </section>
  );
}
