import { Artwork } from '../../components/Artwork';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { useState } from 'react';
import { RatingScreen } from '../../components/RatingScreen';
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
  const [rating_open, setRating] = useState(false);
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
        <button type="button" className="ep-sheet__rate-row" onClick={() => setRating(true)}>
          <span className="t-eyebrow ep-sheet__rate-label">Your rating</span>
          <span className={`ep-sheet__rate-value${rating ? '' : ' is-empty'}`}>{rating ? `★ ${fmtStars(toStars(rating))}` : '★ Rate'}</span>
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </button>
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

      {rating_open && (
        <RatingScreen
          title={ep.title || `Episode ${ep.number}`}
          subtitle={`${show.title} · ${epLabel(ep)}`}
          art={ep.stillPath ? { tone: show.artwork.tone, backdropPath: ep.stillPath } : show.artwork}
          value={rating ? toStars(rating) : undefined}
          onClose={() => setRating(false)}
          onCommit={(stars) => {
            lib.rateEpisode(show.id, key, toStored(stars));
            // Rating an episode means you've seen it.
            if (!watched) lib.markWatched(show.id, key);
            showToast(`Rated ${epLabel(ep)} ★ ${fmtStars(stars)}`);
          }}
          onRemove={() => lib.rateEpisode(show.id, key, null)}
        />
      )}
    </Sheet>
  );
}
