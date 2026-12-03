import { Icon } from '../../components/Icon';
import type { Episode } from '../../data/types';
import { hasAired } from '../../lib/progress';

interface EpisodeRowProps {
  ep: Episode;
  watched: boolean;
  isNext: boolean;
  meta: string;
  onToggle: () => void;
}

/** One episode: number, title, date, and the ✓ ring (filled when watched, accent when up next). */
export function EpisodeRow({ ep, watched, isNext, meta, onToggle }: EpisodeRowProps) {
  const aired = hasAired(ep);
  const cls = ['episode', watched && 'is-watched', isNext && 'is-next', !aired && 'is-upcoming'].filter(Boolean).join(' ');
  return (
    <li className={cls}>
      <span className="episode__num">E{ep.number}</span>
      <span className="episode__text">
        <span className="episode__title">{ep.title || `Episode ${ep.number}`}</span>
        <span className="t-caption">{meta}</span>
      </span>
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
