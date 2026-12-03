import { ArcRating } from '../../components/ArcRating';
import { Sheet } from '../../components/Sheet';
import { toStars, toStored } from '../../lib/rating';

interface RateSheetProps {
  title: string;
  /** Stored rating, 1–10. */
  current?: number;
  /** Stored rating 1–10, or null to remove. */
  onRate: (rating: number | null) => void;
  onClose: () => void;
}

export function RateSheet({ title, current, onRate, onClose }: RateSheetProps) {
  return (
    <Sheet title="Your rating" subtitle={title} onClose={onClose}>
      <ArcRating value={current ? toStars(current) : undefined} label={`Rate ${title}`} onCommit={(stars) => onRate(toStored(stars))} />
      {current && (
        <button type="button" className="sheet__text-btn" onClick={() => onRate(null)}>
          Remove rating
        </button>
      )}
    </Sheet>
  );
}
