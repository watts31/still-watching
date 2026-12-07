import { showToast } from '../lib/toast';
import { isQuiet, useLibrary } from '../state/library';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const hour = 36e5;
const tomorrowMorning = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(8, 0, 0, 0);
  return d;
};
const options: { label: string; until: () => string }[] = [
  { label: 'For 3 hours', until: () => new Date(Date.now() + 3 * hour).toISOString() },
  { label: 'Until tomorrow morning', until: () => tomorrowMorning().toISOString() },
  { label: 'For a week', until: () => new Date(Date.now() + 7 * 24 * hour).toISOString() },
  { label: 'Until I turn it off', until: () => 'on' },
];

/** "Until 7:30 PM", "until Tue 8 AM", or "until you turn it off". */
export function quietLabel(until?: string) {
  if (!until || until === 'on') return 'until you turn it off';
  const d = new Date(until);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined });
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? `until ${time}` : `until ${d.toLocaleDateString([], { weekday: 'short' })} ${time}`;
}

/** Go Quiet: watch without your friends getting updates. Turns itself back off. */
export function QuietSheet({ onClose }: { onClose: () => void }) {
  const lib = useLibrary();
  const on = isQuiet(lib.data);
  return (
    <Sheet title="Go Quiet" subtitle="Watch without your friends getting updates." onClose={onClose}>
      {on && (
        <div className="quiet-now">
          <Icon name="moon" size={18} />
          <span>You’re quiet {quietLabel(lib.data.quietUntil)}</span>
        </div>
      )}
      <ul className="quiet-what">
        <li>Nothing you watch or rate shows up in friends’ feeds</li>
        <li>Friends don’t get alerts when you watch their suggestions, even later</li>
        <li>Your profile and Swap Lists still show your progress if someone looks</li>
      </ul>
      <div className="me-menu">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            className="me-row"
            onClick={() => {
              const until = o.until();
              lib.setPrefs({ quietUntil: until });
              showToast(`Quiet ${quietLabel(until)}`);
              onClose();
            }}
          >
            <span className="me-row__label">{o.label}</span>
          </button>
        ))}
      </div>
      {on && (
        <button
          type="button"
          className="quiet-off"
          onClick={() => {
            lib.setPrefs({ quietUntil: undefined });
            showToast('Quiet is off');
            onClose();
          }}
        >
          Turn Off Quiet
        </button>
      )}
    </Sheet>
  );
}

/** The Go Quiet button: shows the moon and the end time when it's on. */
export function QuietButton({ className, onClick }: { className?: string; onClick: () => void }) {
  const lib = useLibrary();
  const on = isQuiet(lib.data);
  return (
    <button type="button" className={`quiet-btn${on ? ' is-on' : ''}${className ? ` ${className}` : ''}`} aria-label={on ? `Quiet ${quietLabel(lib.data.quietUntil)}. Change` : 'Go Quiet'} onClick={onClick}>
      <Icon name="moon" size={18} />
      <span>{on ? `Quiet ${quietLabel(lib.data.quietUntil)}` : 'Go Quiet'}</span>
    </button>
  );
}
