import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { epLabel, hasAired } from '../../lib/progress';
import { useCatalog } from '../../state/catalog';
import { useLibrary, type LibraryEvent } from '../../state/library';
import { EpisodeRateScreen, SeasonRateScreen, ShowRateScreen } from './RateTargets';

type Target = { kind: 'episode'; show: Show; ep: Episode } | { kind: 'season'; show: Show; season: number } | { kind: 'show'; show: Show };

/**
 * After you mark one episode: a small bar offering to rate it. Never blocks, fades on its own.
 * A season finale asks about the season; the last episode of a show that's ended asks about the show.
 * Marking several at once (catching up) asks nothing. Turn it off in Sharing & Alerts.
 */
export function RatePrompt() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const libRef = useRef(lib);
  libRef.current = lib;
  const getRef = useRef(get);
  getRef.current = get;
  const [offer, setOffer] = useState<Target | null>(null);
  const [rating, setRating] = useState<Target | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(
    () =>
      lib.subscribe((e: LibraryEvent) => {
        if (e.type !== 'mark' || e.quiet || e.keys.length !== 1 || e.showId.startsWith('movie-')) return;
        if (libRef.current.data.askToRate === false) return;
        // Wait a beat so the library has the new episode.
        setTimeout(() => {
          const l = libRef.current;
          const show = getRef.current(e.showId);
          const ep = show?.episodes.find((x) => episodeKey(x) === e.keys[0]);
          if (!show?.loaded || !ep) return;
          const seen = l.watchedSet(show.id);
          const aired = show.episodes.filter((x) => hasAired(x));
          const rewatching = Boolean(l.rewatchOf(show.id));
          let next: Target | null = null;
          if (!rewatching) {
            const seasonEps = show.episodes.filter((x) => x.season === ep.season);
            const seasonDone = seasonEps.length > 0 && seasonEps.every((x) => hasAired(x) && seen.has(episodeKey(x)));
            const showDone = show.ended && aired.length > 0 && aired.every((x) => seen.has(episodeKey(x)));
            if (showDone && !l.ratings[show.id]) next = { kind: 'show', show };
            else if (seasonDone && !l.seasonRating(show.id, ep.season)) next = { kind: 'season', show, season: ep.season };
          }
          if (!next && !l.episodeRating(show.id, episodeKey(ep))) next = { kind: 'episode', show, ep };
          if (!next) return;
          setOffer(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setOffer(null), 6500);
        }, 60);
      }),
    [lib.subscribe], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => () => clearTimeout(timer.current), []);

  const label = (t: Target) =>
    t.kind === 'episode' ? `Rate ${epLabel(t.ep)}?` : t.kind === 'season' ? `Season ${t.season} done. Rate it?` : `You finished ${t.show.title}! Rate the show?`;

  return (
    <>
      {offer && !rating && (
        <div className="rate-prompt" role="status">
          <button
            type="button"
            className="rate-prompt__go"
            onClick={() => {
              clearTimeout(timer.current);
              setRating(offer);
              setOffer(null);
            }}
          >
            <span className="rate-prompt__star">
              <Icon name="star" size={18} strokeWidth={2} />
            </span>
            <span className="rate-prompt__text">
              <strong>{label(offer)}</strong>
              <span>{offer.show.title}</span>
            </span>
          </button>
          <button type="button" className="rate-prompt__x" aria-label="Not now" onClick={() => setOffer(null)}>
            <Icon name="close" size={16} strokeWidth={2.4} />
          </button>
        </div>
      )}
      {rating?.kind === 'episode' && <EpisodeRateScreen show={rating.show} ep={rating.ep} onClose={() => setRating(null)} />}
      {rating?.kind === 'season' && <SeasonRateScreen show={rating.show} season={rating.season} onClose={() => setRating(null)} />}
      {rating?.kind === 'show' && <ShowRateScreen show={rating.show} subtitle="How was the whole show?" onClose={() => setRating(null)} />}
    </>
  );
}
