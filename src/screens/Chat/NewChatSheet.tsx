import { useState } from 'react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useChat } from '../../state/chat';
import { useFriends } from '../../state/friends';
import { shareInvite } from '../Friends/Friends';
import { PickFriends } from '../Shared/PickFriends';

/** Pick one friend for a one-on-one chat, or several for a group (with an optional name). */
export function NewChatSheet({ onClose }: { onClose: () => void }) {
  const fr = useFriends();
  const chat = useChat();
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const group = picked.length > 1;

  const start = async () => {
    setBusy(true);
    const res = group ? await chat.createGroup(name, picked) : await chat.openDirect(picked[0]);
    setBusy(false);
    if (res.error || !res.id) return showToast(res.error ?? 'Couldn’t start the chat');
    onClose();
    navigate({ name: 'chat', id: res.id });
  };

  return (
    <Sheet title="New chat" subtitle="Pick one friend, or a few for a group." onClose={onClose}>
      {fr.friends.length === 0 ? (
        <div className="shared-form__none">
          <p>Add friends first, then you can chat.</p>
          <Button variant="secondary" onClick={() => shareInvite(fr.inviteLink)}>
            Share Invite Link
          </Button>
        </div>
      ) : (
        <div className="shared-form">
          <PickFriends people={fr.friends} picked={picked} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />
          {group && (
            <>
              <label className="visually-hidden" htmlFor="group-name">
                Group name
              </label>
              <input id="group-name" className="text-input" placeholder="Group name (optional), e.g. Bear Watchers" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            </>
          )}
          <Button variant="primary" disabled={!picked.length || busy} onClick={start}>
            {busy ? 'Starting…' : group ? 'Start Group Chat' : 'Start Chat'}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
