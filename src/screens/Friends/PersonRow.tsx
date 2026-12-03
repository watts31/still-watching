import type { ReactNode } from 'react';
import { Avatar } from '../../components/Avatar';
import type { Person } from '../../state/friends';

/** A person with actions on the right (Add, Accept, …). Tapping the name opens them if `onOpen` is given. */
export function PersonRow({ person, sub, onOpen, children }: { person: Person; sub?: string; onOpen?: () => void; children?: ReactNode }) {
  const body = (
    <>
      <Avatar person={person} size={44} />
      <span className="person-row__text">
        <span className="t-row-title">{person.name}</span>
        {sub && <span className="t-caption">{sub}</span>}
      </span>
    </>
  );
  return (
    <li className="person-row">
      {onOpen ? (
        <button type="button" className="person-row__main" onClick={onOpen}>
          {body}
        </button>
      ) : (
        <span className="person-row__main">{body}</span>
      )}
      {children && <span className="person-row__actions">{children}</span>}
    </li>
  );
}
