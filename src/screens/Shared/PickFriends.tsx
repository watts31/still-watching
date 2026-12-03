import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import type { Person } from '../../state/friends';

/** Checkbox list of friends. */
export function PickFriends({ people, picked, onToggle }: { people: Person[]; picked: string[]; onToggle: (id: string) => void }) {
  return (
    <ul className="pick-lists">
      {people.map((p) => {
        const on = picked.includes(p.id);
        return (
          <li key={p.id}>
            <button type="button" className="pick-list" role="checkbox" aria-checked={on} onClick={() => onToggle(p.id)}>
              <Avatar person={p} size={32} />
              <span className="pick-list__name">{p.name}</span>
              <span className={`pick-list__box${on ? ' is-on' : ''}`} aria-hidden="true">
                {on && <Icon name="check" size={14} strokeWidth={3} />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
