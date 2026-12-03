import { Icon } from './Icon';

interface CheckButtonProps {
  label: string;
  checked?: boolean;
  onClick: () => void;
}

/** The ✓ ring: 30px to look at, 44px to tap. */
export function CheckButton({ label, checked = false, onClick }: CheckButtonProps) {
  return (
    <button type="button" className={`check-btn${checked ? ' is-checked' : ''}`} aria-label={label} aria-pressed={checked} onClick={onClick}>
      <span className="check-btn__ring">
        <Icon name="check" size={14} strokeWidth={2.8} />
      </span>
    </button>
  );
}
