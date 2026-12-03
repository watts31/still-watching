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
  const [showCode, setShowCode] = useState(false);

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
      subtitle={step === 'email' ? 'New here? This creates your account.' : `We sent a sign-in link to ${email.trim()}`}
      onClose={onClose}
    >
      {step === 'email' ? (
        <form className="signin" onSubmit={send}>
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
          <p className="signin__note">No password needed. We’ll email you a sign-in link.</p>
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
              Open the email (from <b>Supabase Auth</b>) and tap <b>Sign in</b>. It brings you right back here, signed in.
            </p>
            <p className="signin__note">Not there? Check spam or promotions. It can take a minute.</p>
          </div>
          {!showCode && (
            <button type="button" className="section__link signin__code-toggle" onClick={() => { setShowCode(true); setTimeout(() => codeInput.current?.focus(), 50); }}>
              Got a code instead?
            </button>
          )}
          {showCode && <>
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
            placeholder="••••••"
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              setCode(v);
              if (v.length === 6 || v.length === 8) verify(v); // pasted or fully typed: go
            }}
          />
          <Button variant="primary" type="submit" disabled={code.length < 6 || busy}>
            {busy ? 'Checking…' : 'Sign In'}
          </Button>
          </>}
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
