import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useFriends, type Person } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { SignInSheet } from '../Profile/SignInSheet';
import { PersonRow } from './PersonRow';
import { UsernameSheet } from './UsernameSheet';
import { ChatList } from '../Chat/ChatList';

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
  const lib = useLibrary();
  const [signingIn, setSigningIn] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Person[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pickingName, setPickingName] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) return setResults(null);
    let alive = true;
    const t = setTimeout(() => fr.search(q).then((r) => alive && setResults(r)), 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const isFriend = (id: string) => fr.friends.some((p) => p.id === id);
  const isOutgoing = (id: string) => fr.outgoing.some((p) => p.id === id);
  const isIncoming = (id: string) => fr.incoming.some((p) => p.id === id);
  const stats = (id: string) => {
    const l = fr.libraryOf(id);
    if (!l) return undefined;
    const rated = Object.keys(l.ratings).length;
    return `${l.shows.length} titles · ${rated} rated`;
  };

  return (
    <main className="screen friends">
      <header className="page-head">
        <h1 className="t-page-title">Friends</h1>
        <button type="button" className="icon-btn page-head__action" aria-label="Share your invite link" onClick={() => shareInvite(fr.inviteLink)}>
          <Icon name="plus" size={22} strokeWidth={2} />
        </button>
      </header>

      {!lib.name && (
        <button type="button" className="name-nudge" onClick={() => navigate({ name: 'profile' })}>
          <span>
            <b>Add your name</b> so friends know it’s you. Right now you show up as “New friend.”
          </span>
          <Icon name="chevronRight" size={18} />
        </button>
      )}

      {lib.name && fr.usernamesReady && !fr.myUsername && (
        <button type="button" className="name-nudge handle-nudge" onClick={() => setPickingName(true)}>
          <span className="handle-nudge__at" aria-hidden="true">
            @
          </span>
          <span>
            <b>Pick a username</b> so friends can find and add you.
          </span>
          <Icon name="chevronRight" size={18} />
        </button>
      )}

      <ChatList />

      <section className="invite-card">
        <div>
          <p className="invite-card__title">Invite friends</p>
          <p className="invite-card__body">Text them your link. When they open it, you’re friends.</p>
        </div>
        <Button variant="primary" onClick={() => shareInvite(fr.inviteLink)}>
          Share Invite Link
        </Button>
      </section>

      <div className="friends__search">
        <label className="search__field">
          <Icon name="search" size={18} />
          <span className="visually-hidden">Find friends by username or name</span>
          <input type="search" placeholder="Search @username or name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCapitalize="none" />
        </label>
      </div>

      {results && (
        <section className="friends__section" aria-label="Search results">
          {results.length === 0 ? (
            <p className="friends__empty">No one found for “{q.trim()}”. Check the spelling, or share your invite link instead.</p>
          ) : (
            <ul className="person-list">
              {results.map((p) => (
                <PersonRow key={p.id} person={p} sub={p.username ? `@${p.username}` : undefined} onOpen={isFriend(p.id) ? () => navigate({ name: 'friend', id: p.id }) : undefined}>
                  {isFriend(p.id) ? (
                    <span className="person-row__state">Friends</span>
                  ) : isOutgoing(p.id) ? (
                    <span className="person-row__state">Requested</span>
                  ) : (
                    <button type="button" className="pill-btn is-primary" disabled={busy === p.id} onClick={() => act(p.id, () => fr.request(p.id), isIncoming(p.id) ? `You and ${p.name} are now friends` : `Request sent to ${p.name}`)}>
                      {isIncoming(p.id) ? 'Accept' : 'Add'}
                    </button>
                  )}
                </PersonRow>
              ))}
            </ul>
          )}
        </section>
      )}

      {fr.incoming.length > 0 && (
        <section className="friends__section" aria-labelledby="requests">
          <h2 id="requests" className="t-section-title friends__head">
            Requests <span className="count-badge">{fr.incoming.length}</span>
          </h2>
          <ul className="person-list">
            {fr.incoming.map((p) => (
              <PersonRow key={p.id} person={p} sub="Wants to be friends">
                <button type="button" className="pill-btn is-primary" disabled={busy === p.id} onClick={() => act(p.id, () => fr.accept(p.id), `You and ${p.name} are now friends`)}>
                  Accept
                </button>
                <button type="button" className="icon-btn pill-x" aria-label={`Decline ${p.name}`} disabled={busy === p.id} onClick={() => act(p.id, () => fr.remove(p.id), 'Request declined')}>
                  <Icon name="close" size={16} strokeWidth={2.2} />
                </button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}

      <section className="friends__section" aria-labelledby="your-friends">
        <h2 id="your-friends" className="t-section-title friends__head">
          Your Friends {fr.friends.length > 0 && <span className="t-caption">{fr.friends.length}</span>}
        </h2>
        {!fr.ready ? (
          <p className="friends__empty">Loading…</p>
        ) : fr.friends.length === 0 ? (
          <p className="friends__empty">No friends yet. Search for someone’s @username above, or share your invite link.</p>
        ) : (
          <ul className="person-list">
            {fr.friends.map((p) => (
              <PersonRow key={p.id} person={p} sub={stats(p.id)} onOpen={() => navigate({ name: 'friend', id: p.id })}>
                <Icon name="chevronRight" size={18} className="person-row__chev" />
              </PersonRow>
            ))}
          </ul>
        )}
      </section>

      {fr.outgoing.length > 0 && (
        <section className="friends__section" aria-labelledby="sent">
          <h2 id="sent" className="t-section-title friends__head">
            Sent
          </h2>
          <ul className="person-list">
            {fr.outgoing.map((p) => (
              <PersonRow key={p.id} person={p} sub="Waiting for them to accept">
                <button type="button" className="pill-btn" disabled={busy === p.id} onClick={() => act(p.id, () => fr.remove(p.id), 'Request canceled')}>
                  Cancel
                </button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}

      {fr.suggestions.length > 0 && (
        <section className="friends__section" aria-labelledby="may-know">
          <h2 id="may-know" className="t-section-title friends__head">
            People You May Know
          </h2>
          <ul className="person-list">
            {fr.suggestions.map(({ person: p, mutual, via }) => (
              <PersonRow
                key={p.id}
                person={p}
                sub={`${p.username ? `@${p.username} · ` : ''}Friends with ${via}${mutual > 1 ? ` +${mutual - 1}` : ''}`}
              >
                <button type="button" className="pill-btn is-primary" disabled={busy === p.id} onClick={() => act(p.id, () => fr.request(p.id), `Request sent to ${p.name}`)}>
                  Add
                </button>
                <button type="button" className="icon-btn person-row__x" aria-label={`Hide ${p.name}`} onClick={() => fr.dismissSuggestion(p.id)}>
                  <Icon name="close" size={16} strokeWidth={2.2} />
                </button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}
      {pickingName && <UsernameSheet onClose={() => setPickingName(false)} />}
    </main>
  );
}
