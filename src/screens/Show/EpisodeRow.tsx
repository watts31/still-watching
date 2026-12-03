import { Icon } from '../../components/Icon';
import type { Episode } from '../../data/types';
import { hasAired } from '../../lib/progress';
import { fmtStars, toStars } from '../../lib/rating';

interface EpisodeRowProps {
  ep: Episode;
  watched: boolean;
  isNext: boolean;
  meta: string;
  rating?: number;
  onToggle: () => void;
  onOpen: () => void;
}

/** One episode: number, title, date and your rating; tap for details. The ✓ ring logs it. */
export function EpisodeRow({ ep, watched, isNext, meta, rating, onToggle, onOpen }: EpisodeRowProps) {
  const aired = hasAired(ep);
  const cls = ['episode', watched && 'is-watched', isNext && 'is-next', !aired && 'is-upcoming'].filter(Boolean).join(' ');
  return (
    <li className={cls}>
      <button type="button" className="episode__open" onClick={onOpen} aria-label={`S${ep.season} E${ep.number}: ${ep.title || 'Episode ' + ep.number}. Details`}>
        <span className="episode__num">E{ep.number}</span>
        <span className="episode__text">
          <span className="episode__title">{ep.title || `Episode ${ep.number}`}</span>
          <span className="t-caption">
            {meta}
            {rating ? <span className="episode__rating"> · ★ {fmtStars(toStars(rating))}</span> : null}
          </span>
        </span>
      </button>
      <button
        type="button"
        className="episode__tick"
        disabled={!aired}
        aria-pressed={watched}
        aria-label={`${watched ? 'Unmark' : 'Mark'} S${ep.season} E${ep.number} watched`}
        onClick={onToggle}
      >
        <span className="episode__ring">{watched && <Icon name="check" size={14} strokeWidth={3} />}</span>
      </button>
    </li>
  );
}
