import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import type { Show } from '../../data/types';
import { showToast } from '../../lib/toast';
import { countTitles } from '../../state/catalog';
import { TOP_MAX, useLibrary } from '../../state/library';
import { useSharedLists } from '../../state/sharedLists';

interface AddToListSheetProps {
  show: Show;
  onClose: () => void;
}

/** Put a show or movie in your Top 10 or your custom lists, make a new list, or drop / resume a show. */
export function AddToListSheet({ show, onClose }: AddToListSheetProps) {
  const lib = useLibrary();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const dropped = lib.isDropped(show.id);
  const shared = useSharedLists();
  const rank = lib.top.indexOf(show.id) + 1;
  const topFull = !rank && lib.top.length >= TOP_MAX;

  const toggleTop = () => {
    if (rank) {
      lib.setTop(lib.top.filter((id) => id !== show.id));
      showToast('Removed from your Top 10');
    } else if (topFull) {
      showToast('Your Top 10 is full. Remove one on your profile first');
    } else {
      lib.setTop([...lib.top, show.id]);
      showToast(`Added to your Top 10 at #${lib.top.length + 1}`);
    }
  };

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
      <button type="button" className={`pick-list pick-list--top${topFull ? ' is-full' : ''}`} role="checkbox" aria-checked={rank > 0} onClick={toggleTop}>
        <span className="pick-list__name">Your Top 10</span>
        <span className="t-caption">{rank ? `#${rank}` : topFull ? 'Full' : `${lib.top.length} of ${TOP_MAX}`}</span>
        <span className={`pick-list__box${rank ? ' is-on' : ''}`} aria-hidden="true">
          {rank > 0 && <Icon name="check" size={14} strokeWidth={3} />}
        </span>
      </button>
      <div className="sheet__divider" />
      {shared.lists.length > 0 && (
        <>
          <p className="t-eyebrow pick-lists__label">Shared with friends</p>
          <ul className="pick-lists">
            {shared.lists.map((l) => {
              const on = l.items.some((i) => i.titleId === show.id);
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    className="pick-list"
                    role="checkbox"
                    aria-checked={on}
                    onClick={async () => {
                      const err = await shared.toggleItem(l.id, show.id);
                      if (err) showToast(err);
                    }}
                  >
                    <span className="pick-list__name">{l.name}</span>
                    <span className="t-caption">{l.members.length} people</span>
                    <span className={`pick-list__box${on ? ' is-on' : ''}`} aria-hidden="true">
                      {on && <Icon name="check" size={14} strokeWidth={3} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="t-eyebrow pick-lists__label">Your lists</p>
        </>
      )}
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
