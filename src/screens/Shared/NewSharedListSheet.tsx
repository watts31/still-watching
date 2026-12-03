import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useFriends } from '../../state/friends';
import { useSharedLists } from '../../state/sharedLists';
import { shareInvite } from '../Friends/Friends';
import { PickFriends } from './PickFriends';

/** Make a list with friends: name it, pick who's in. Optionally start it with a title. */
export function NewSharedListSheet({
  onClose,
  firstTitleId,
  titleIds,
  initialName = '',
  onCreated,
  stay = false,
}: {
  onClose: () => void;
  firstTitleId?: string;
  /** Start it with these titles (sharing one of your lists). */
  titleIds?: string[];
  initialName?: string;
  onCreated?: (id: string) => void;
  stay?: boolean;
}) {
  const fr = useFriends();
  const shared = useSharedLists();
  const [name, setName] = useState(initialName);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const res = await shared.create(name, picked, titleIds ?? firstTitleId);
    setBusy(false);
    if (res.error) return showToast(res.error);
    showToast(`Made ${name.trim()}${picked.length ? ` with ${picked.length} friend${picked.length === 1 ? '' : 's'}` : ''}`);
    if (res.id) onCreated?.(res.id);
    onClose();
    if (!stay && res.id) navigate({ name: 'shared', id: res.id });
  };

  return (
    <Sheet title="New shared list" subtitle="Everyone on it can add and remove titles." onClose={onClose}>
      <form className="shared-form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="shared-name">
          List name
        </label>
        <input id="shared-name" className="text-input" placeholder="e.g. Movie Night" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <p className="t-eyebrow shared-form__label">Who’s in</p>
        {fr.friends.length === 0 ? (
          <div className="shared-form__none">
            <p>Add friends first, then share lists with them.</p>
            <Button variant="secondary" onClick={() => shareInvite(fr.inviteLink)}>
              Share Invite Link
            </Button>
          </div>
        ) : (
          <PickFriends people={fr.friends} picked={picked} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />
        )}
        <Button variant="primary" type="submit" disabled={!name.trim() || busy}>
          {busy ? 'Making…' : 'Create'}
        </Button>
      </form>
    </Sheet>
  );
}
