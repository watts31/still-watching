import { titleHold } from './TitleActions';
import type { Episode, Show } from '../data/types';
import { airDayLabel, epLabel } from '../lib/progress';
import { useFlash } from '../lib/useFlash';
import { Artwork } from './Artwork';
import { CheckButton } from './CheckButton';
import { ProgressBar } from './ProgressBar';

interface ShowCardProps {
  show: Show;
  next: Episode | null;
  upcoming: Episode | null;
  progress: number;
  onMark: (ep: Episode) => void;
  onOpen: () => void;
  /** Part of a rewatch: shows a small tag. */
  rewatch?: boolean;
}

/** 16:9 card in "Your Shows" with a one-tap ✓ for the next episode. */
export function ShowCard({ show, next, upcoming, progress, onMark, onOpen, rewatch }: ShowCardProps) {
  const [flash, trigger] = useFlash();
  const meta = !show.loaded
    ? '\u00a0'
    : next
    ? `Next: ${epLabel(next)}`
    : upcoming
      ? `New episode ${airDayLabel(upcoming.airDate)}`
      : 'All caught up';

  return (
    <article className="show-card">
      <button type="button" className="show-card__open" {...titleHold(show.id, show.title, show.artwork.posterPath)} onClick={onOpen} aria-label={`Open ${show.title}`}>
        <Artwork art={show.artwork} kind="backdrop" size="w780" alt="" className="show-card__art">
          <ProgressBar value={progress} label={`${show.title} progress`} className="progress--edge" />
        </Artwork>
      </button>
      <div className="show-card__meta">
        <button type="button" className="show-card__text" onClick={onOpen} tabIndex={-1} aria-hidden="true">
          <span className="t-row-title show-card__title">{show.title}</span>
          <span className="t-caption">
            {rewatch && <span className="rewatch-tag">Rewatch</span>}
            {meta}
          </span>
        </button>
        {next && (
          <CheckButton
            label={`Mark ${show.title} ${epLabel(next)} watched`}
            checked={flash}
            onClick={() => {
              trigger();
              onMark(next);
            }}
          />
        )}
      </div>
    </article>
  );
}
