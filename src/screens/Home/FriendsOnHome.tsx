import { useState } from 'react';
import { Button } from '../../components/Button';
import { navigate } from '../../lib/router';
import { useAccount } from '../../state/account';
import { useFriends } from '../../state/friends';
import { FeedList, relevantToMe } from '../Friends/FeedList';
import { useLibrary } from '../../state/library';
import { shareInvite } from '../Friends/Friends';
import { SignInSheet } from '../Profile/SignInSheet';

/** Home's Friends section: what friends are watching, or how to get friends here. */
export function FriendsOnHome() {
  const account = useAccount();
  const fr = useFriends();
  const [signingIn, setSigningIn] = useState(false);
  const lib = useLibrary();
  const items = fr.feed.filter((a) => relevantToMe(a, lib)).slice(0, 6);

  return (
    <section className="section" aria-labelledby="friends-feed">
      <div className="section__head">
        <h2 id="friends-feed" className="t-section-title">
          From Friends
        </h2>
        {account.session && (
          <button type="button" className="section__link" onClick={() => navigate({ name: 'friends' })}>
            {fr.incoming.length ? `${fr.incoming.length} request${fr.incoming.length === 1 ? '' : 's'}` : 'See all'}
          </button>
        )}
      </div>
      {account.session === null ? (
        <div className="home-cta">
          <p>Sign in to see what your friends are watching and how they rate it.</p>
          <Button variant="secondary" onClick={() => setSigningIn(true)}>
            Sign In
          </Button>
        </div>
      ) : !fr.ready ? null : items.length > 0 ? (
        <FeedList items={items} />
      ) : (
        <div className="home-cta">
          <p>{fr.friends.length ? 'When friends rate or finish something, it shows up here.' : 'Invite friends to see what they’re watching.'}</p>
          {!fr.friends.length && (
            <Button variant="secondary" onClick={() => shareInvite(fr.inviteLink)}>
              Share Invite Link
            </Button>
          )}
        </div>
      )}
      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
    </section>
  );
}
