import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { showToast } from '../../lib/toast';
import { useLibrary } from '../../state/library';
import { cleanUsername, USERNAME_RE, useFriends } from '../../state/friends';

/** A starting suggestion from your name: "Ryan Watts" → "ryanwatts". */
const fromName = (n: string) =>
  n
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 20);

/** Live checks for a username as you type: format, then availability. */
export function useHandleCheck(value: string) {
  const fr = useFriends();
  const name = cleanUsername(value);
  const same = name === fr.myUsername;
  const [state, setState] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'bad'>('idle');
  useEffect(() => {
    if (!name || same) return setState('idle');
    if (!USERNAME_RE.test(name)) return setState('bad');
    setState('checking');
    let alive = true;
    const t = setTimeout(() => fr.isTaken(name).then((taken) => alive && setState(taken ? 'taken' : 'ok')), 350);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [name, same]); // eslint-disable-line react-hooks/exhaustive-deps
  const hint =
    state === 'bad'
      ? name.length < 3
        ? 'At least 3 characters.'
        : 'Only letters, numbers, dots and underscores.'
      : state === 'taken'
        ? 'Taken. Try another.'
        : state === 'ok'
          ? 'Available'
          : state === 'checking'
            ? 'Checking…'
            : 'Friends can search for this to add you.';
  return { name, same, state, setState, hint };
}

/** The "@ yourname" input with a green check when it's free. */
export function UsernameField({ value, onChange, state, hint }: { value: string; onChange: (v: string) => void; state: string; hint: string }) {
  return (
    <>
      <label className={`handle-field is-${state}`}>
        <span className="handle-field__at">@</span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\s/g, '').toLowerCase())}
          maxLength={21}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          placeholder="yourname"
          aria-label="Username"
        />
        {state === 'ok' && <Icon name="check" size={18} strokeWidth={3} />}
      </label>
      <p className={`handle-hint is-${state}`}>{hint}</p>
    </>
  );
}

export const usernameFromName = fromName;

/** Pick or change your @username, with a live "available" check. */
export function UsernameSheet({ onClose }: { onClose: () => void }) {
  const fr = useFriends();
  const lib = useLibrary();
  const [value, setValue] = useState(fr.myUsername ?? fromName(lib.name));
  const { name, same, state, setState, hint } = useHandleCheck(value);
  const [busy, setBusy] = useState(false);

  return (
    <Sheet title={fr.myUsername ? 'Change Username' : 'Pick a Username'} subtitle="Your handle, like @ryan. Friends search it to add you." onClose={onClose}>
      <form
        className="edit-profile"
        onSubmit={async (e) => {
          e.preventDefault();
          if (same) return onClose();
          setBusy(true);
          const err = await fr.setUsername(name);
          setBusy(false);
          if (err) {
            if (/taken/.test(err)) setState('taken');
            return showToast(err);
          }
          showToast(`You’re @${name}`);
          onClose();
        }}
      >
        <UsernameField value={value} onChange={setValue} state={state} hint={hint} />
        <Button variant="primary" type="submit" disabled={busy || (!same && state !== 'ok')}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </form>
    </Sheet>
  );
}
