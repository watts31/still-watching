import { useLibrary } from '../state/library';
import { Icon } from './Icon';

const toInput = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const today = () => toInput(new Date().toISOString());

/** "Watched Dec 12, 2026": tap to change the date (or add one, for things marked as already seen). */
export function WatchedOn({ showId, watchKey, round, className = '' }: { showId: string; watchKey: string; round?: number; className?: string }) {
  const lib = useLibrary();
  const at = lib.watchDate(showId, watchKey, round);
  const label = at ? new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : null;
  return (
    <label className={`watched-on ${className}`}>
      <Icon name="calendar" size={15} strokeWidth={2} />
      <span className="watched-on__text">{label ? <>Watched {label}</> : <>Watched · <span className="watched-on__add">Add the date</span></>}</span>
      <input
        type="date"
        className="watched-on__input"
        value={toInput(at)}
        max={today()}
        aria-label="When you watched it"
        onChange={(e) => lib.setWatchDate(showId, watchKey, e.target.value ? new Date(`${e.target.value}T12:00:00`).toISOString() : null, round)}
      />
    </label>
  );
}
