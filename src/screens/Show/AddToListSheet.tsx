import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import type { Show } from '../../data/types';
import { showToast } from '../../lib/toast';
import { countTitles } from '../../state/catalog';
import { useLibrary } from '../../state/library';

interface AddToListSheetProps {
  show: Show;
  onClose: () => void;
}

/** Put a show or movie in your custom lists, make a new list, or drop / resume a show. */
export function AddToListSheet({ show, onClose }: AddToListSheetProps) {
  const lib = useLibrary();
  const [naming, setNaming] = useState(lib.lists.length === 0);
  const [name, setName] = useState('');
  const dropped = lib.isDropped(show.id);

  const create = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    lib.createList(name, show.id);
    showToast(`Added to ${name.trim()}`);
    setName('');
    setNaming(false);
  };

  return (
    <Sheet title="Add to list" subtitle={show.title} onClose={onClose}>
      {lib.lists.length > 0 && (
        <ul className="pick-lists">
          {lib.lists.map((l) => {
            const on = l.showIds.includes(show.id);
            return (
              <li key={l.id}>
                <button type="button" className="pick-list" role="checkbox" aria-checked={on} onClick={() => lib.toggleInList(l.id, show.id)}>
                  <span className="pick-list__name">{l.name}</span>
                  <span className="t-caption">{countTitles(l.showIds)}</span>
                  <span className={`pick-list__box${on ? ' is-on' : ''}`} aria-hidden="true">
                    {on && <Icon name="check" size={14} strokeWidth={3} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {naming ? (
        <form className="new-list" onSubmit={create}>
          <label className="visually-hidden" htmlFor="new-list-name">
            List name
          </label>
          <input
            id="new-list-name"
            className="text-input"
            placeholder="New list name, e.g. Comfort watches"
            value={name}
            maxLength={60}
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
          <Button variant="primary" type="submit" disabled={!name.trim()}>
            Create
          </Button>
        </form>
      ) : (
        <button type="button" className="pick-list pick-list--new" onClick={() => setNaming(true)}>
          <Icon name="plus" size={18} strokeWidth={2.2} />
          <span className="pick-list__name">New list</span>
        </button>
      )}

      {show.kind !== 'movie' && (
        <>
        <div className="sheet__divider" />
        <button
          type="button"
          className={`sheet__text-btn${dropped ? '' : ' is-danger'}`}
          onClick={() => {
            lib.setDropped(show.id, !dropped);
            showToast(dropped ? `${show.title} is back in Your Shows` : `Dropped ${show.title}`);
            onClose();
          }}
        >
          {dropped ? 'Resume this show' : 'Drop this show'}
        </button>
        </>
      )}
    </Sheet>
  );
}
