import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';

/** Turn a guest account into a real one (Google or email). Everything they have stays. */
export function SaveAccountSheet({ onClose }: { onClose: () => void }) {
  const account = useAccount();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Save your account" subtitle="Keep your shows, ratings and friends on any phone. Nothing you have changes." onClose={onClose}>
      {sent ? (
        <div className="save-acct__sent">
          <span className="save-acct__check" aria-hidden="true">
            <Icon name="check" size={22} strokeWidth={3} />
          </span>
          <p>
            Check <b>{email.trim()}</b> and tap the link to confirm. Then your account is saved.
          </p>
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <div className="save-acct">
          <Button
            variant="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const err = await account.saveWithGoogle();
              setBusy(false);
              if (err) showToast(err);
            }}
          >
            Continue with Google
          </Button>
          <p className="save-acct__or">or use your email</p>
          <form
            className="save-acct__email"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!/\S+@\S+\.\S+/.test(email)) return showToast('Enter your email address');
              setBusy(true);
              const err = await account.saveWithEmail(email);
              setBusy(false);
              if (err) return showToast(err);
              setSent(true);
            }}
          >
            <input className="text-input" type="email" inputMode="email" autoComplete="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button variant="secondary" type="submit" disabled={busy}>
              Send Link
            </Button>
          </form>
        </div>
      )}
    </Sheet>
  );
}
