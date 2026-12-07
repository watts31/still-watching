import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useFriends, type Person } from '../../state/friends';
import { SignInSheet } from '../Profile/SignInSheet';
import { PersonRow } from './PersonRow';
import { ChatList } from '../Chat/ChatList';
import { NewChatSheet } from '../Chat/NewChatSheet';
import { Avatar } from '../../components/Avatar';
import { Sheet } from '../../components/Sheet';
import { useLongPress } from '../../lib/useLongPress';
import { PersonMenu } from './SafetySheets';

/** Share your invite link: the phone's share menu, or copy it. */
export async function shareInvite(getLink: () => Promise<string | null>) {
  const url = await getLink();
  if (!url) return showToast('Couldn’t make your invite link. Try again');
  // The link goes inside the text (no separate url/title): Android's share preview otherwise fetches the
  // main icon for watts31.github.io, which belongs to another app.
  const text = `Add me on Still Watching? so we can see what each other is watching.\n${url}`;
  try {
    if (navigator.share) return await navigator.share({ text });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return; // closed the share menu
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast('Invite link copied');
  } catch {
    showToast(url);
  }
}

export function Friends() {
  const account = useAccount();
  const fr = useFriends();
  const [signingIn, setSigningIn] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [held, setHeld] = useState<Person | null>(null);
  const [composing, setComposing] = useState(false);

  if (account.session === null) {
    return (
      <main className="screen friends">
        <header className="page-head">
          <h1 className="t-page-title">Friends</h1>
        </header>
        <section className="friends-hero">
          <span className="friends-hero__icon" aria-hidden="true">
            <Icon name="friends" size={30} />
          </span>
          <h2>Watch together, even apart</h2>
          <p>See what friends are watching and how they rate it, share lists, and pick something to watch together.</p>
          <Button variant="primary" onClick={() => setSigningIn(true)}>
            Sign In to Add Friends
          </Button>
        </section>
        {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
      </main>
    );
  }

  const act = async (id: string, fn: () => Promise<string | null>, ok: string) => {
    setBusy(id);
    const err = await fn();
    setBusy(null);
    showToast(err ?? ok);
  };
  const noOne = fr.ready && fr.friends.length === 0 && fr.incoming.length === 0;

  return (
    <main className="screen friends">
      <header className="page-head">
        <h1 className="t-page-title">Friends</h1>
        <div className="page-head__actions">
          <button type="button" className="icon-btn page-head__action" aria-label="Add friends" onClick={() => setAdding(true)}>
            <Icon name="userPlus" size={21} strokeWidth={1.9} />
          </button>
          <button type="button" className="icon-btn page-head__action" aria-label="New chat" onClick={() => setComposing(true)}>
            <Icon name="compose" size={20} strokeWidth={1.9} />
          </button>
        </div>
      </header>

      {fr.incoming.length > 0 && (
        <ul className="req-banners" aria-label="Friend requests">
          {fr.incoming.slice(0, 3).map((p) => (
            <li key={p.id} className="req-banner">
              <Avatar person={p} size={34} />
              <span className="req-banner__text">
                <b>{p.name}</b> wants to be friends
              </span>
              <button type="button" className="pill-btn is-primary" disabled={busy === p.id} onClick={() => act(p.id, () => fr.accept(p.id), `You and ${p.name} are now friends`)}>
                Accept
              </button>
              <button type="button" className="icon-btn req-banner__x" aria-label={`Decline ${p.name}`} disabled={busy === p.id} onClick={() => act(p.id, () => fr.remove(p.id), 'Request declined')}>
                <Icon name="close" size={16} strokeWidth={2.2} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {noOne ? (
        <section className="friends-empty">
          <span className="friends-hero__icon" aria-hidden="true">
            <Icon name="friends" size={30} />
          </span>
          <h2>Bring your friends</h2>
          <p>See what they’re watching, swap recommendations, and chat without spoilers.</p>
          <Button variant="primary" icon={<Icon name="send" size={18} />} onClick={() => shareInvite(fr.inviteLink)}>
            Share Invite Link
          </Button>
          <Button variant="secondary" icon={<Icon name="search" size={18} />} onClick={() => setAdding(true)}>
            Find by Username
          </Button>
        </section>
      ) : (
        <>
          {fr.friends.length > 0 && (
            <div className="friend-strip" role="list" aria-label="Your friends">
              {fr.friends.map((p) => (
                <StripFriend key={p.id} person={p} onHold={() => setHeld(p)} />
              ))}
              <button type="button" className="friend-strip__item friend-strip__add" onClick={() => setAdding(true)}>
                <span className="friend-strip__plus" aria-hidden="true">
                  <Icon name="plus" size={22} strokeWidth={2} />
                </span>
                <span>Add</span>
              </button>
            </div>
          )}
          <ChatList />
        </>
      )}

      {adding && <AddFriendsSheet onClose={() => setAdding(false)} />}
      {held && <PersonMenu person={held} onClose={() => setHeld(null)} />}
      {composing && <NewChatSheet onClose={() => setComposing(false)} />}
    </main>
  );
}

/** Everything for growing your list in one place: search, your invite link, requests you've sent. */
function AddFriendsSheet({ onClose }: { onClose: () => void }) {
  const fr = useFriends();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Person[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (q.trim().replace(/^@/, '').length < 2) return setResults(null);
    let alive = true;
    const t = setTimeout(() => fr.search(q).then((r) => alive && setResults(r)), 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (id: string, fn: () => Promise<string | null>, ok: string) => {
    setBusy(id);
    const err = await fn();
    setBusy(null);
    showToast(err ?? ok);
  };
  const isFriend = (id: string) => fr.friends.some((p) => p.id === id);
  const isOutgoing = (id: string) => fr.outgoing.some((p) => p.id === id);
  const isIncoming = (id: string) => fr.incoming.some((p) => p.id === id);

  return (
    <Sheet title="Add Friends" onClose={onClose}>
      <label className="search__field add-friends__search">
        <Icon name="search" size={18} />
        <span className="visually-hidden">Search by username or name</span>
        <input type="search" placeholder="Search @username or name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCapitalize="none" />
      </label>

      {results !== null ? (
        results.length === 0 ? (
          <p className="add-friends__note">No one found for “{q.trim()}”. Check the spelling, or send your invite link.</p>
        ) : (
          <ul className="person-list add-friends__list">
            {results.map((p) => (
              <PersonRow key={p.id} person={p} sub={p.username ? `@${p.username}` : undefined}>
                {isFriend(p.id) ? (
                  <span className="person-row__state">Friends</span>
                ) : isOutgoing(p.id) ? (
                  <span className="person-row__state">Requested</span>
                ) : isIncoming(p.id) ? (
                  <button type="button" className="pill-btn is-primary" disabled={busy === p.id} onClick={() => act(p.id, () => fr.accept(p.id), `You and ${p.name} are now friends`)}>
                    Accept
                  </button>
                ) : (
                  <button type="button" className="pill-btn is-primary" disabled={busy === p.id} onClick={() => act(p.id, () => fr.request(p.id), `Request sent to ${p.name}`)}>
                    Add
                  </button>
                )}
              </PersonRow>
            ))}
          </ul>
        )
      ) : (
        <>
          <button type="button" className="add-friends__invite" onClick={() => shareInvite(fr.inviteLink)}>
            <span className="add-friends__invite-icon" aria-hidden="true">
              <Icon name="send" size={18} />
            </span>
            <span className="add-friends__invite-text">
              <b>Share your invite link</b>
              <span>Anyone who opens it becomes your friend</span>
            </span>
            <Icon name="chevronRight" size={18} />
          </button>
          {fr.outgoing.length > 0 && (
            <>
              <p className="add-friends__label">Sent requests</p>
              <ul className="person-list add-friends__list">
                {fr.outgoing.map((p) => (
                  <PersonRow key={p.id} person={p} sub="Waiting for them to accept">
                    <button type="button" className="pill-btn" disabled={busy === p.id} onClick={() => act(p.id, () => fr.remove(p.id), 'Request canceled')}>
                      Cancel
                    </button>
                  </PersonRow>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

/** A friend in the strip: tap for their profile, press and hold for quick actions. */
function StripFriend({ person, onHold }: { person: Person; onHold: () => void }) {
  const { handlers, fired } = useLongPress(onHold);
  return (
    <button type="button" role="listitem" className="friend-strip__item" {...handlers} onClick={() => !fired.current && navigate({ name: 'friend', id: person.id })}>
      <Avatar person={person} size={58} />
      <span>{person.name.split(' ')[0]}</span>
    </button>
  );
}
