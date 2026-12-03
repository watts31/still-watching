import { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useChat } from '../../state/chat';
import { useFriends } from '../../state/friends';
import { PickFriends } from '../Shared/PickFriends';
import { since } from './chatUtils';

/** "Talk about this" on a show or movie: jump into a chat you already have about it, or start one. */
export function TalkSheet({ titleId, title, onClose }: { titleId: string; title: string; onClose: () => void }) {
  const account = useAccount();
  const fr = useFriends();
  const chat = useChat();
  const me = account.userId;
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const existing = chat.conversations.filter((c) => c.titleId === titleId);

  const go = (id: string) => {
    onClose();
    navigate({ name: 'chat', id });
  };

  if (!me || fr.friends.length === 0) {
    return (
      <Sheet title={`Talk about ${title}`} onClose={onClose}>
        <div className="shared-form__none">
          <p>{me ? 'Add a friend first, then you can chat about anything you’re watching.' : 'Sign in and add friends to chat about what you’re watching.'}</p>
          <Button variant="secondary" onClick={() => go2(me ? 'friends' : 'account')}>
            {me ? 'Go to Friends' : 'Sign In'}
          </Button>
        </div>
      </Sheet>
    );
  }
  function go2(where: 'friends' | 'account') {
    onClose();
    navigate(where === 'friends' ? { name: 'friends' } : { name: 'me', id: 'account' });
  }

  return (
    <Sheet title={`Talk about ${title}`} subtitle="A chat just for this. Spoilers stay blurred for anyone who’s behind." onClose={onClose}>
      {existing.length > 0 && (
        <ul className="thread-list talk-existing">
          {existing.map((c) => {
            const others = c.members.filter((m) => m.id !== me);
            return (
              <li key={c.id}>
                <button type="button" className={`thread-row${c.unread ? ' is-unread' : ''}`} onClick={() => go(c.id)}>
                  {others[0] && <Avatar person={others[0]} size={36} />}
                  <span className="thread-row__text">
                    <span className="t-row-title">With {others.map((p) => p.name.split(' ')[0]).join(', ') || 'just you'}</span>
                    <span className="t-caption thread-row__sub">{c.last ? `${c.last.body}` : 'No messages yet'}</span>
                  </span>
                  <span className="chat-row__meta">
                    <span className="t-caption">{c.last ? since(c.last.at) : ''}</span>
                    {c.unread > 0 && <span className="unread-dot" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="shared-form">
        {existing.length > 0 && <p className="talk-label">Start a new one with</p>}
        <PickFriends people={fr.friends} picked={picked} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />
        <Button
          variant="primary"
          disabled={!picked.length || busy}
          icon={<Icon name="chat" size={18} />}
          onClick={async () => {
            setBusy(true);
            const res = await chat.openTitle(titleId, picked);
            setBusy(false);
            if (res.error || !res.id) return showToast(res.error ?? 'Couldn’t start the chat');
            go(res.id);
          }}
        >
          {busy ? 'Opening…' : 'Start Chat'}
        </Button>
      </div>
    </Sheet>
  );
}
