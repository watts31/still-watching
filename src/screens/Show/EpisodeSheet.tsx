import { Artwork } from '../../components/Artwork';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ArcRating } from '../../components/ArcRating';
import { Sheet } from '../../components/Sheet';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { airDayLabel, epLabel, hasAired, shortDate } from '../../lib/progress';
import { fmtStars, toStars, toStored } from '../../lib/rating';
import { showToast } from '../../lib/toast';
import { useLibrary } from '../../state/library';

interface EpisodeSheetProps {
  show: Show;
  ep: Episode;
  /** Mark or unmark (the show page decides whether to offer catching up). */
  onToggle: (ep: Episode) => void;
  onClose: () => void;
}

/** One episode up close: still, description, your rating and watched state. */
export function EpisodeSheet({ show, ep, onToggle, onClose }: EpisodeSheetProps) {
  const lib = useLibrary();
  const key = episodeKey(ep);
  const watched = lib.watchedSet(show.id).has(key);
  const rating = lib.episodeRating(show.id, key);
  const aired = hasAired(ep);
  const meta = [ep.runtimeMin ? `${ep.runtimeMin}m` : '', aired ? shortDate(ep.airDate) : ep.airDate ? `Airs ${airDayLabel(ep.airDate)}` : 'Date to be announced']
    .filter(Boolean)
    .join(' · ');

  return (
    <Sheet title={ep.title || `Episode ${ep.number}`} subtitle={`${show.title} · ${epLabel(ep)}`} onClose={onClose}>
      {ep.stillPath && (
        <Artwork art={{ tone: show.artwork.tone, backdropPath: ep.stillPath }} kind="backdrop" size="original" className="ep-sheet__still" />
      )}
      <p className="t-caption ep-sheet__meta">{meta}</p>
      <p className="ep-sheet__overview">{ep.overview || 'No description yet.'}</p>

      {aired && (
        <section className="ep-sheet__rate" aria-label="Rate this episode">
          <div className="ep-sheet__rate-head">
            <h3 className="t-eyebrow">Your rating</h3>
            {rating && (
              <button type="button" className="ep-sheet__clear" onClick={() => lib.rateEpisode(show.id, key, null)}>
                Clear
              </button>
            )}
          </div>
          <ArcRating
            value={rating ? toStars(rating) : undefined}
            label={`Rate ${epLabel(ep)}`}
            onCommit={(stars) => {
              lib.rateEpisode(show.id, key, toStored(stars));
              // Rating an episode means you've seen it.
              if (!watched) lib.markWatched(show.id, key);
              showToast(`Rated ${epLabel(ep)} ★ ${fmtStars(stars)}`);
            }}
          />
        </section>
      )}

      <div className="ep-sheet__actions">
        {aired ? (
          <Button
            variant={watched ? 'secondary' : 'primary'}
            icon={<Icon name="check" size={18} strokeWidth={2.4} />}
            onClick={() => {
              onClose();
              onToggle(ep);
            }}
          >
            {watched ? 'Watched · Tap to unmark' : `Mark ${epLabel(ep)} Watched`}
          </Button>
        ) : (
          <p className="t-caption ep-sheet__upcoming">You can log this once it airs.</p>
        )}
      </div>
    </Sheet>
  );
}
