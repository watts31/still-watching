import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';

/**
 * Sign in or sign up in one flow, no passwords: type your email, then tap the link in the email.
 * (If the email has a code instead, it can be typed here.)
 */
export function SignInSheet({ onClose }: { onClose: () => void }) {
  const account = useAccount();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);
  // iPhone Home Screen apps can't receive sign-in links (they open in Safari), so lead with the code there.
  const homeScreenIphone = (navigator as Navigator & { standalone?: boolean }).standalone === true;

  // The link signs you in (here or in another tab of the app): close once it does.
  useEffect(() => {
    if (step === 'code' && account.session) {
      showToast('Signed in. Your library is saved to your account');
      onClose();
    }
  }, [step, account.session, onClose]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!validEmail || busy) return;
    setBusy(true);
    setError(null);
    const err = await account.sendCode(email);
    setBusy(false);
    if (err) return setError(err);
    setStep('code');
    setWait(60);
  };

  const verify = async (value = code) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length < 6 || busy) return;
    setBusy(true);
    setError(null);
    const err = await account.verifyCode(email, digits);
    setBusy(false);
    if (err) return setError(err);
    showToast('Signed in. Your library is saved to your account');
    onClose();
  };

  return (
    <Sheet
      title={step === 'email' ? 'Sign in' : 'Check your email'}
      subtitle={step === 'email' ? 'New here? This creates your account.' : `We sent a link and a code to ${email.trim()}`}
      onClose={onClose}
    >
      {step === 'email' ? (
        <form className="signin" onSubmit={send}>
          <button
            type="button"
            className="google-btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              const err = await account.signInWithGoogle(); // leaves for Google, then comes back signed in
              if (err) {
                setBusy(false);
                setError(err);
              }
            }}
          >
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            Continue with Google
          </button>
          <div className="signin__or" aria-hidden="true">
            <span>or use email</span>
          </div>
          <label className="visually-hidden" htmlFor="signin-email">
            Email
          </label>
          <input
            id="signin-email"
            className="text-input"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error && <p className="signin__error" role="alert">{error}</p>}
          <Button variant="primary" type="submit" disabled={!validEmail || busy}>
            {busy ? 'Sending…' : 'Send Link'}
          </Button>
          <p className="signin__note">No password needed. We’ll email you a sign-in link and code.</p>
          <p className="legal-note">
            By continuing, you agree to the <a href={`${import.meta.env.BASE_URL}terms.html`}>Terms of Use</a> and{' '}
            <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy Policy</a>.
          </p>
        </form>
      ) : (
        <form
          className="signin"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          <div className="signin__check">
            <span className="signin__mail" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m4 7 8 6 8-6" />
              </svg>
            </span>
            <p>
              {homeScreenIphone ? (
                <>
                  Open the email (from <b>Still Watching?</b>) and type the <b>code</b> below. On iPhone, the link opens in Safari instead of here.
                </>
              ) : (
                <>
                  Open the email (from <b>Still Watching?</b>) and tap <b>Sign in</b>, or type the <b>code</b> below.
                </>
              )}
            </p>
            <p className="signin__note">Not there? Check spam or promotions. It can take a minute.</p>
          </div>
          <label className="visually-hidden" htmlFor="signin-code">
            Code from your email
          </label>
          <input
            id="signin-code"
            ref={codeInput}
            className="text-input signin__code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            placeholder="8-digit code"
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              setCode(v);
              // Codes are 8 digits. Go when it's complete, or when a whole code was pasted or autofilled at once.
              if (v.length === 8 || (v.length >= 6 && v.length - code.length > 1)) verify(v);
            }}
          />
          <Button variant="primary" type="submit" disabled={code.length < 6 || busy}>
            {busy ? 'Checking…' : 'Sign In'}
          </Button>
          {error && <p className="signin__error" role="alert">{error}</p>}
          <div className="signin__row">
            <button type="button" className="section__link" onClick={() => { setStep('email'); setCode(''); setError(null); }}>
              Use a different email
            </button>
            <button type="button" className="section__link" disabled={wait > 0 || busy} onClick={() => send()}>
              {wait > 0 ? `Resend in ${wait}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
