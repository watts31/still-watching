import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';

/** Sign in or sign up in one flow: type your email, get a code, type the code. No passwords. */
export function SignInSheet({ onClose }: { onClose: () => void }) {
  const account = useAccount();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);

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
    setTimeout(() => codeInput.current?.focus(), 50);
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
      title={step === 'email' ? 'Sign in' : 'Enter your code'}
      subtitle={step === 'email' ? 'New here? This creates your account.' : `We sent a code to ${email.trim()}`}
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
            {busy ? 'Sending…' : 'Send Code'}
          </Button>
          <p className="signin__note">No password needed. We’ll email you a code each time you sign in.</p>
        </form>
      ) : (
        <form
          className="signin"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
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
          {error && <p className="signin__error" role="alert">{error}</p>}
          <Button variant="primary" type="submit" disabled={code.length < 6 || busy}>
            {busy ? 'Checking…' : 'Sign In'}
          </Button>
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
