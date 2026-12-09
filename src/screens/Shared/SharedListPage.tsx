import { titleHold } from '../../components/TitleActions';
import { useEffect, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import type { Show } from '../../data/types';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { countTitles, kindOf, useCatalog } from '../../state/catalog';
import { useFriends } from '../../state/friends';
import { useSharedLists } from '../../state/sharedLists';
import { PickFriends } from './PickFriends';

/** A list shared with friends: who's on it, what's on it, and who added each title. */
export function SharedListPage({ id }: { id: string }) {
  const account = useAccount();
  const shared = useSharedLists();
  const fr = useFriends();
  const catalog = useCatalog();
  const list = shared.get(id);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(list?.name ?? '');
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<'all' | 'tv' | 'movie'>('all');

  useEffect(() => {
    if (list) setName(list.name);
  }, [list?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  // Opening a list: pick up friends' latest additions.
  useEffect(() => {
    shared.refresh();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!list) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">{shared.ready ? 'List not found' : ' '}</h1>
        {shared.ready && <p>It may have been deleted, or you’re no longer on it.</p>}
      </main>
    );
  }

  const me = account.userId;
  const owner = list.ownerId === me;
  const ids = list.items.map((i) => i.titleId);
  const showCount = ids.filter((t) => kindOf(t) === 'tv').length;
  const mixed = showCount > 0 && showCount < ids.length;
  const active = mixed ? filter : 'all';
  const items = list.items.filter((i) => active === 'all' || kindOf(i.titleId) === active);
  const who = (uid?: string) => (uid === me ? 'You' : list.members.find((m) => m.id === uid)?.name.split(' ')[0] ?? 'A friend');
  const canAdd = fr.friends.filter((f) => !list.members.some((m) => m.id === f.id));

  return (
    <main className="screen list-detail shared-page">
      <header className="list-detail__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <button
          type="button"
          className="list-detail__edit"
          onClick={() => {
            if (editing && name.trim() && name.trim() !== list.name) shared.rename(id, name.trim());
            setEditing((e) => !e);
            setConfirm(false);
          }}
        >
          {editing ? 'Done' : 'Edit'}
        </button>
      </header>

      <div className="list-detail__head">
        {editing ? (
          <>
            <label className="visually-hidden" htmlFor="rename-shared">
              List name
            </label>
            <input id="rename-shared" className="text-input list-detail__rename" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </>
        ) : (
          <h1 className="t-page-title">{list.name}</h1>
        )}
        <p className="t-caption">{ids.length ? countTitles(ids) : 'No titles yet'} · shared</p>
      </div>

      <div className="shared-members">
        <span className="shared-members__stack">
          {list.members.slice(0, 6).map((m) => (
            <Avatar key={m.id} person={m} size={32} />
          ))}
        </span>
        <span className="shared-members__names">{list.members.map((m) => m.name.split(' ')[0]).join(', ')}</span>
        <button type="button" className="pill-btn" onClick={() => setAdding(true)}>
          + Add
        </button>
      </div>

      {mixed && (
        <div className="list-filter" role="tablist" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['tv', 'Shows'],
              ['movie', 'Movies'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={active === k} className={`genre-chip${active === k ? ' is-active' : ''}`} onClick={() => setFilter(k)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <p className="list-detail__empty">Add shows and movies from their pages: tap the list button and pick “{list.name}.”</p>
      ) : (
        <ul className="poster-grid">
          {items.map((it) => {
            const show: Show | undefined = catalog.get(it.titleId);
            return (
              <li key={it.titleId} className="poster-grid__item">
                <button type="button" className="poster-grid__open" {...titleHold(it.titleId)} onClick={() => navigate({ name: 'show', id: it.titleId })} disabled={editing}>
                  <Artwork art={show?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" alt="">
                    {mixed && active === 'all' && kindOf(it.titleId) === 'movie' && <span className="poster-kind">Movie</span>}
                  </Artwork>
                  <span className="poster-grid__title">{show?.title || ' '}</span>
                  <span className="t-caption">Added by {who(it.addedBy)}</span>
                </button>
                {editing && (
                  <button type="button" className="poster-grid__remove" aria-label={`Remove ${show?.title ?? 'title'}`} onClick={() => shared.toggleItem(id, it.titleId)}>
                    <Icon name="close" size={14} strokeWidth={2.6} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <section className="shared-edit">
          <p className="t-eyebrow">Members</p>
          <ul className="person-list">
            {list.members.map((m) => (
              <li key={m.id} className="person-row">
                <span className="person-row__main">
                  <Avatar person={m} size={36} />
                  <span className="person-row__text">
                    <span className="t-row-title">{m.name}</span>
                    {m.id === list.ownerId && <span className="t-caption">Made this list</span>}
                  </span>
                </span>
                {owner && m.id !== me && (
                  <button type="button" className="pill-btn" onClick={async () => showToast((await shared.removeMember(id, m.id)) ?? `Removed ${m.name}`)}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="sheet__text-btn is-danger"
            onClick={async () => {
              if (!confirm) return setConfirm(true);
              const err = owner ? await shared.remove(id) : await shared.leave(id);
              if (err) return showToast(err);
              showToast(owner ? `Deleted ${list.name}` : `Left ${list.name}`);
              navigate({ name: 'lists' }, { replace: true });
            }}
          >
            {confirm ? (owner ? 'Tap again to delete for everyone' : 'Tap again to leave') : owner ? 'Delete List' : 'Leave List'}
          </button>
        </section>
      )}

      {adding && <AddMembersSheet listId={id} candidates={canAdd} onClose={() => setAdding(false)} />}
    </main>
  );
}

function AddMembersSheet({ listId, candidates, onClose }: { listId: string; candidates: ReturnType<typeof useFriends>['friends']; onClose: () => void }) {
  const shared = useSharedLists();
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <Sheet title="Add friends to this list" onClose={onClose}>
      {candidates.length === 0 ? (
        <p className="friends__empty" style={{ padding: 0 }}>
          All your friends are already on it. Add more friends from the Friends tab.
        </p>
      ) : (
        <div className="shared-form">
          <PickFriends people={candidates} picked={picked} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />
          <Button
            variant="primary"
            disabled={!picked.length}
            onClick={async () => {
              const err = await shared.addMembers(listId, picked);
              showToast(err ?? `Added ${picked.length} friend${picked.length === 1 ? '' : 's'}`);
              onClose();
            }}
          >
            Add
          </Button>
        </div>
      )}
    </Sheet>
  );
}
