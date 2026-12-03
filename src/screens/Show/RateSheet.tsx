import { Sheet } from '../../components/Sheet';

interface RateSheetProps {
  title: string;
  current?: number;
  onRate: (rating: number | null) => void;
  onClose: () => void;
}

const scale = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function RateSheet({ title, current, onRate, onClose }: RateSheetProps) {
  return (
    <Sheet title="Your rating" subtitle={title} onClose={onClose}>
      <div className="rate-grid" role="radiogroup" aria-label="Rating out of 10">
        {scale.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={current === n}
            className={`rate-grid__n${current === n ? ' is-on' : ''}`}
            onClick={() => onRate(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="rate-grid__scale t-caption" aria-hidden="true">
        <span>Not for me</span>
        <span>All-time favorite</span>
      </div>
      {current && (
        <button type="button" className="sheet__text-btn" onClick={() => onRate(null)}>
          Remove rating
        </button>
      )}
    </Sheet>
  );
}
