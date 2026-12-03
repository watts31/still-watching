const scale = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

interface RatingPickerProps {
  value?: number;
  onPick: (n: number) => void;
  label: string;
}

/** 1–10 in two rows of five. Your pick fills with the accent color. */
export function RatingPicker({ value, onPick, label }: RatingPickerProps) {
  return (
    <>
      <div className="rate-grid" role="radiogroup" aria-label={label}>
        {scale.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} className={`rate-grid__n${value === n ? ' is-on' : ''}`} onClick={() => onPick(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="rate-grid__scale t-caption" aria-hidden="true">
        <span>Not for me</span>
        <span>All-time favorite</span>
      </div>
    </>
  );
}
