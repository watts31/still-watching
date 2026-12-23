/**
 * Two full-screen stops in front of the app:
 *  - Waiting for approval: Still Watching is invite-only. New accounts (guests too) wait until
 *    Chris approves them from the email the server sends. A friend's invite link lets you in at once.
 *  - Moving (old address only): saves any unsaved changes, then takes you and your sign-in to the new address.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MOVED_TO, arrivedFromOld, moveToNewHome, supabase } from '../lib/supabase';
import { SignInSheet } from '../screens/Profile/SignInSheet';
import { markToursSeen } from './Tour';
import { readMeta, useAccount } from '../state/account';

// People arriving from the old address already know the app: skip the welcome tour.
if (arrivedFromOld && !MOVED_TO) markToursSeen();

export function AccessGate({ children }: { children: ReactNode }) {
  const account = useAccount();
  const [welcomed, setWelcomed] = useState(false);
  if (MOVED_TO) return <Moving to={MOVED_TO} />;
  if (arrivedFromOld && account.session === null && !welcomed) return <NewHome onDone={() => setWelcomed(true)} />;
  if (account.session && (account.access === 'pending' || account.access === 'denied')) return <Waiting />;
  return <>{children}</>;
}

function Waiting() {
  const account = useAccount();
  const [checking, setChecking] = useState(false);
  const told = useRef(false);
  const denied = account.access === 'denied';

  // Let Chris know once (the server makes sure it's only ever one email per person).
  useEffect(() => {
    if (denied || told.current) return;
    told.current = true;
    void supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token;
      if (token) fetch('/api/access/notify', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    });
  }, [denied]);

  // Look again on its own: often at first (an invite link approves you within seconds), then every 30s.
  useEffect(() => {
    if (denied) return;
    let n = 0;
    let t = 0;
    const tick = () => {
      n++;
      void account.checkAccess();
      t = window.setTimeout(tick, n < 12 ? 5000 : 30000);
    };
    t = window.setTimeout(tick, 3000);
    const onShow = () => document.visibilityState === 'visible' && void account.checkAccess();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [denied, account]);

  return (
    <main className="gate" aria-live="polite">
      <img className="gate__logo" src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width={72} height={72} />
      {denied ? (
        <>
          <h1 className="gate__title">This account wasn’t approved</h1>
          <p className="gate__body">Still Watching is invite-only for now. If you think that’s a mistake, ask the friend who told you about it to send you an invite link.</p>
        </>
      ) : (
        <>
          <h1 className="gate__title">You’re on the list</h1>
          <p className="gate__body">Still Watching is invite-only for now. We’ve passed your request along, and this screen opens up by itself as soon as you’re approved.</p>
          <p className="gate__body gate__body--soft">Got an invite link from a friend? Open it and you’re in right away.</p>
          <button
            type="button"
            className="btn btn--primary gate__btn"
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              await account.checkAccess();
              setChecking(false);
            }}
          >
            {checking ? 'Checking…' : 'Check Again'}
          </button>
        </>
      )}
      <button type="button" className="gate__link" onClick={() => void account.signOut()}>
        {account.isGuest ? 'Leave' : 'Sign Out'}
      </button>
    </main>
  );
}

function Moving({ to }: { to: string }) {
  const account = useAccount();
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (account.session === undefined) return; // still checking who's signed in
    if (!account.session) return void moveToNewHome(to);
    // Signed in: wait until everything on this phone is saved to the account, then hand over.
    const go = () => !readMeta()?.dirty && account.sync !== 'saving' && account.sync !== 'loading';
    if (go()) return void moveToNewHome(to);
    const t = window.setTimeout(() => setStuck(true), 12000);
    return () => window.clearTimeout(t);
  }, [account.session, account.sync, to]);

  return (
    <main className="gate" aria-live="polite">
      <img className="gate__logo" src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width={72} height={72} />
      <h1 className="gate__title">Still Watching has moved</h1>
      <p className="gate__body">{stuck ? 'Still saving your latest changes. Check your connection; we’ll carry on as soon as they’re saved.' : 'Bringing you and your library to the new home…'}</p>
      <p className="gate__body gate__body--soft">{to.replace(/^https?:\/\//, '')}</p>
    </main>
  );
}

/** Arrived from the old address but the sign-in didn't come with it: one tap to get the library back. */
function NewHome({ onDone }: { onDone: () => void }) {
  const [signingIn, setSigningIn] = useState(false);
  return (
    <main className="gate" aria-live="polite">
      <img className="gate__logo" src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width={72} height={72} />
      <h1 className="gate__title">Welcome to the new home</h1>
      <p className="gate__body">Still Watching lives here now. Sign in once and your shows, lists and friends come right back. They’re all saved in your account.</p>
      <p className="gate__body gate__body--soft">Tip: add this page to your home screen, then remove the old icon.</p>
      <button type="button" className="btn btn--primary gate__btn" onClick={() => setSigningIn(true)}>
        Sign In
      </button>
      <button type="button" className="gate__link" onClick={onDone}>
        Not now
      </button>
      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
    </main>
  );
}
