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
}

/** 16:9 card in "Your Shows" with a one-tap ✓ for the next episode. */
export function ShowCard({ show, next, upcoming, progress, onMark }: ShowCardProps) {
  const [flash, trigger] = useFlash();
  const meta = next
    ? `Next: ${epLabel(next)}`
    : upcoming
      ? `New episode ${airDayLabel(upcoming.airDate)}`
      : 'All caught up';

  return (
    <article className="show-card">
      <Artwork art={show.artwork} kind="backdrop" alt="" className="show-card__art">
        <ProgressBar value={progress} label={`${show.title} progress`} className="progress--edge" />
      </Artwork>
      <div className="show-card__meta">
        <div className="show-card__text">
          <h3 className="t-row-title show-card__title">{show.title}</h3>
          <p className="t-caption">{meta}</p>
        </div>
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
