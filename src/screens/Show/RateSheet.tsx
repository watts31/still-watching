import { RatingPicker } from '../../components/RatingPicker';
import { Sheet } from '../../components/Sheet';

interface RateSheetProps {
  title: string;
  current?: number;
  onRate: (rating: number | null) => void;
  onClose: () => void;
}

export function RateSheet({ title, current, onRate, onClose }: RateSheetProps) {
  return (
    <Sheet title="Your rating" subtitle={title} onClose={onClose}>
      <RatingPicker value={current} onPick={onRate} label="Rating out of 10" />
      {current && (
        <button type="button" className="sheet__text-btn" onClick={() => onRate(null)}>
          Remove rating
        </button>
      )}
    </Sheet>
  );
}
