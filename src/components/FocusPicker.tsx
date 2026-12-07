import { Icon } from './Icon';
import type { Focus } from '../state/library';
import { useLibrary } from '../state/library';

const options: { id: Focus; title: string; body: string; icon: 'play' | 'film' | 'lists' }[] = [
  { id: 'tv', title: 'Mostly shows', body: 'Your next episode leads Home.', icon: 'play' },
  { id: 'movie', title: 'Mostly movies', body: 'Movies lead Home, and Discover opens on Movies.', icon: 'film' },
  { id: 'both', title: 'Both equally', body: 'A bit of everything.', icon: 'lists' },
];

/** "What do you watch more?" Three big choices; used in setup and on your profile. */
export function FocusPicker({ onPick }: { onPick?: (f: Focus) => void }) {
  const lib = useLibrary();
  const current = lib.focus ?? 'both';
  return (
    <div className="focus-picker" role="radiogroup" aria-label="What do you watch more?">
      {options.map((o) => {
        const on = current === o.id && Boolean(lib.focus || o.id === 'both');
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            className={`focus-option${on ? ' is-on' : ''}`}
            onClick={() => {
              lib.setFocus(o.id);
              onPick?.(o.id);
            }}
          >
            <span className="focus-option__icon" aria-hidden="true">
              <Icon name={o.icon} size={20} />
            </span>
            <span className="focus-option__text">
              <b>{o.title}</b>
              <span>{o.body}</span>
            </span>
            <span className="focus-option__radio" aria-hidden="true">
              {on && <Icon name="check" size={14} strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
