import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { rememberInvite, useFriends } from '../../state/friends';
import { SignInSheet } from '../Profile/SignInSheet';

/** Opened a friend's invite link: one tap to become friends (signing in first if needed). */
export function InvitePage({ code }: { code: string }) {
  const account = useAccount();
  const fr = useFriends();
  const [name, setName] = useState<string | null | undefined>(undefined);
  const [lookupError, setLookupError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    fr.inviteInfo(code).then((r) => {
      // If the lookup itself failed, still let them accept: accepting checks the code again.
      setLookupError(r.error);
      setName(r.error ? 'Your friend' : r.name);
    });
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const accept = async () => {
    setBusy(true);
    const res = await fr.acceptInvite(code);
    setBusy(false);
    if (res.error) return showToast(res.error);
    showToast(`You and ${res.name ?? 'your friend'} are now friends`);
    navigate({ name: 'friends' }, { replace: true });
  };

  return (
    <main className="screen invite-page">
      <section className="friends-hero">
        <span className="friends-hero__icon" aria-hidden="true">
          <Icon name="friends" size={30} />
        </span>
        {name === undefined ? (
          <h2>&nbsp;</h2>
        ) : name === null ? (
          <>
            <h2>This invite link isn’t valid</h2>
            <p>Ask your friend to send their link again.</p>
          </>
        ) : (
          <>
            <h2>{name} invited you</h2>
            {lookupError && <p className="sync-error">{lookupError}</p>}
            <p>Be friends on Still Watching? to see what each other is watching and rating.</p>
            {account.session ? (
              <Button variant="primary" disabled={busy} onClick={accept}>
                {busy ? 'Adding…' : `Add ${name}`}
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  rememberInvite(code); // accepted automatically once you're signed in
                  setSigningIn(true);
                }}
              >
                Sign In to Accept
              </Button>
            )}
          </>
        )}
        <button type="button" className="section__link" onClick={() => navigate({ name: 'home' }, { replace: true })}>
          Not now
        </button>
      </section>
      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
    </main>
  );
}
