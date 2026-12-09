import { useEffect, useState, type ReactNode } from 'react';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { navigate } from '../../lib/router';
import { saveSetupStep, SETUP_STEPS, type SetupStep } from '../../lib/setup';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useFriends, type Person } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { shareInvite } from '../Friends/Friends';
import { UsernameField, useHandleCheck, usernameFromName } from '../Friends/UsernameSheet';
import { AvatarPicker } from '../Profile/AvatarPicker';
import { SignInSheet } from '../Profile/SignInSheet';
import { ServicesPicker } from '../Settings/Settings';
import { TitleGrid } from './TitleGrid';
import { SaveAccountSheet } from '../Profile/SaveAccountSheet';
import { FocusPicker } from '../../components/FocusPicker';

/**
 * First-time setup, one screen per step: account → you → services → shows → movies → friends → done.
 * Every step can be skipped. `id` is the step to start on; "<step>-only" does just that one step.
 */
export function Setup({ id }: { id: string }) {
  const account = useAccount();
  const lib = useLibrary();
  const only = id.endsWith('-only');
  const start = (SETUP_STEPS as readonly string[]).includes(id.replace(/-only$/, '')) ? (id.replace(/-only$/, '') as SetupStep) : 'account';
  const [step, setStep] = useState<SetupStep>(start);
  const signedIn = Boolean(account.session);

  // Steps that need an account are skipped without one; movie people pick movies before shows.
  const steps = SETUP_STEPS.filter((s) => signedIn || s !== 'friends').map((s) =>
    lib.focus === 'movie' && s === 'shows' ? 'movies' : lib.focus === 'movie' && s === 'movies' ? 'shows' : s,
  ) as SetupStep[];
  const index = steps.indexOf(step);

  useEffect(() => {
    if (!only) saveSetupStep(step === 'done' ? null : step);
  }, [step, only]);

  const finish = () => {
    saveSetupStep(null);
    navigate({ name: 'home' }, { replace: true });
  };
  const next = () => {
    if (only) return finish();
    const n = steps[index + 1];
    if (n) setStep(n);
    else finish();
  };
  const back = () => {
    const p = steps[index - 1];
    if (p) setStep(p);
  };

  // Already signed in? The account step has nothing to do.
  useEffect(() => {
    if (step === 'account' && signedIn && !account.isGuest) next();
  }, [step, signedIn, account.isGuest]); // eslint-disable-line react-hooks/exhaustive-deps

  const progress = Math.max(0, Math.min(1, index / (steps.length - 1)));

  return (
    <main className="setup" aria-label="Set up Still Watching?">
      {step !== 'done' && (
        <header className="setup__top">
          {index > 0 && !only ? (
            <button type="button" className="icon-btn" aria-label="Back" onClick={back}>
              <Icon name="chevronLeft" size={24} strokeWidth={2} />
            </button>
          ) : (
            <button type="button" className="icon-btn" aria-label="Close setup" onClick={finish}>
              <Icon name="close" size={20} strokeWidth={2} />
            </button>
          )}
          {!only && (
            <div className="setup__bar" aria-hidden="true">
              <span style={{ width: `${progress * 100}%` }} />
            </div>
          )}
          <button type="button" className="setup__skip" onClick={next}>
            {only ? 'Close' : 'Skip'}
          </button>
        </header>
      )}
      <div className="setup__body" key={step}>
        {step === 'account' && <AccountStep onNext={next} />}
        {step === 'you' && <YouStep onNext={next} />}
        {step === 'focus' && (
          <Step title="What do you watch more?" body="We’ll put that front and center. You can change it anytime in your profile." cta="Continue" onNext={next}>
            <FocusPicker />
          </Step>
        )}
        {step === 'services' && (
          <Step title="What do you stream on?" body="We’ll show what’s on your services first." cta="Continue" onNext={next}>
            <ServicesPicker />
          </Step>
        )}
        {step === 'shows' && (
          <Step title="What are you watching?" body="Tap the shows you’re watching or want to start. Movies are next." cta={countCta(lib.shows.filter((s) => s.startsWith('tv-')).length)} onNext={next} wide>
            <TitleGrid kind="tv" />
          </Step>
        )}
        {step === 'movies' && (
          <Step title="Any movies on your list?" body="Tap the ones you want to see. They go to Movies to Watch." cta={countCta(lib.shows.filter((s) => s.startsWith('movie-')).length)} onNext={next} wide>
            <TitleGrid kind="movie" />
          </Step>
        )}
        {step === 'friends' && <FriendsStep onNext={next} />}
        {step === 'done' && <DoneStep onDone={finish} />}
      </div>
    </main>
  );
}

const countCta = (n: number) => (n ? `Continue with ${n}` : 'Continue');

function Step({ title, body, cta, onNext, children, wide }: { title: string; body: string; cta: string; onNext: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <>
      <div className="setup__head">
        <h1 className="setup__title">{title}</h1>
        <p className="setup__lede">{body}</p>
      </div>
      <div className={`setup__content${wide ? ' is-wide' : ''}`}>{children}</div>
      <div className="setup__foot">
        <Button variant="primary" onClick={onNext}>
          {cta}
        </Button>
      </div>
    </>
  );
}

function AccountStep({ onNext }: { onNext: () => void }) {
  const account = useAccount();
  const [signingIn, setSigningIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  if (account.isGuest) {
    return (
      <>
        <div className="setup__head setup__head--center">
          <span className="setup__icon" aria-hidden="true">
            <img src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" />
          </span>
          <h1 className="setup__title">Save your account</h1>
          <p className="setup__lede">You’re using a guest account. Save it with Google or email so you never lose your shows, ratings or friends.</p>
        </div>
        <div className="setup__foot">
          <Button variant="primary" onClick={() => setSaving(true)}>
            Save My Account
          </Button>
          <button type="button" className="setup__later" onClick={onNext}>
            Not now
          </button>
        </div>
        {saving && <SaveAccountSheet onClose={() => setSaving(false)} />}
      </>
    );
  }
  return (
    <>
      <div className="setup__head setup__head--center">
        <span className="setup__icon" aria-hidden="true">
          <img src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" />
        </span>
        <h1 className="setup__title">Let’s get you set up</h1>
        <p className="setup__lede">Make a free account so your shows are saved, work on any phone, and friends can find you.</p>
      </div>
      <ul className="setup__perks">
        <li>
          <Icon name="check" size={16} strokeWidth={3} /> Never lose your progress
        </li>
        <li>
          <Icon name="check" size={16} strokeWidth={3} /> Add friends, chat, and share lists
        </li>
        <li>
          <Icon name="check" size={16} strokeWidth={3} /> No password. Just Google or an email link
        </li>
      </ul>
      <div className="setup__foot">
        <Button
          variant="primary"
          onClick={() => {
            saveSetupStep('account');
            setSigningIn(true);
          }}
        >
          Create Account or Sign In
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={async () => {
            saveSetupStep('you');
            setBusy(true);
            const err = await account.signInAsGuest();
            setBusy(false);
            if (err) return showToast(err);
            onNext();
          }}
        >
          {busy ? 'One sec…' : 'Continue as Guest'}
        </Button>
        <button type="button" className="setup__later" onClick={onNext}>
          Not now
        </button>
        <p className="legal-note">
          By continuing, you agree to the <a href={`${import.meta.env.BASE_URL}terms.html`}>Terms of Use</a> and{' '}
          <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy Policy</a>.
        </p>
      </div>
      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
    </>
  );
}

function YouStep({ onNext }: { onNext: () => void }) {
  const lib = useLibrary();
  const fr = useFriends();
  const account = useAccount();
  const [name, setName] = useState(lib.name);
  const [handle, setHandle] = useState(fr.myUsername ?? '');
  const [touched, setTouched] = useState(Boolean(fr.myUsername));
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const check = useHandleCheck(handle);
  const wantsHandle = Boolean(account.session) && !account.isGuest && fr.usernamesReady;

  // Suggest a username from the name until they type their own.
  useEffect(() => {
    if (!touched && !fr.myUsername) setHandle(usernameFromName(name));
  }, [name, touched, fr.myUsername]);

  const save = async () => {
    if (name.trim()) lib.setName(name.trim());
    if (wantsHandle && !check.same && check.state === 'ok') {
      setBusy(true);
      const err = await fr.setUsername(check.name);
      setBusy(false);
      if (err) return showToast(err);
    }
    onNext();
  };
  const me: Person = { id: 'me', name: name || 'You', initials: (name || 'You').slice(0, 1).toUpperCase(), avatarColor: 'var(--avatar-3)' };

  return (
    <>
      <div className="setup__head setup__head--center">
        <button type="button" className="setup__avatar" aria-label="Add a profile picture" onClick={() => setPicking(true)}>
          <Avatar person={me} size={88} />
          <span className="setup__avatar-edit" aria-hidden="true">
            <Icon name="plus" size={16} strokeWidth={2.6} />
          </span>
        </button>
        <h1 className="setup__title">Who’s watching?</h1>
        <p className="setup__lede">This is how friends will see you.</p>
      </div>
      <div className="setup__content setup__form">
        <label className="field">
          <span className="field__label">Name</span>
          <input className="text-input" value={name} maxLength={40} autoComplete="name" placeholder="Your name" onChange={(e) => setName(e.target.value)} />
        </label>
        {wantsHandle && (
          <div className="field">
            <span className="field__label">Username</span>
            <UsernameField
              value={handle}
              onChange={(v) => {
                setTouched(true);
                setHandle(v);
              }}
              state={check.state}
              hint={check.hint}
            />
          </div>
        )}
      </div>
      <div className="setup__foot">
        {/* A name is required: it's how friends see you (in the app and in notifications). */}
        <Button variant="primary" disabled={busy || !name.trim() || (wantsHandle && handle !== '' && !check.same && (check.state === 'taken' || check.state === 'bad'))} onClick={save}>
          {busy ? 'Saving…' : 'Continue'}
        </Button>
      </div>
      {picking && <AvatarPicker onClose={() => setPicking(false)} />}
    </>
  );
}

function FriendsStep({ onNext }: { onNext: () => void }) {
  const fr = useFriends();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Person[] | null>(null);
  const [sent, setSent] = useState<string[]>([]);

  useEffect(() => {
    if (q.trim().replace(/^@/, '').length < 2) return setResults(null);
    let alive = true;
    const t = setTimeout(() => fr.search(q).then((r) => alive && setResults(r)), 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const people = results ?? [];
  const status = (id: string) => (fr.friends.some((p) => p.id === id) ? 'Friends' : fr.outgoing.some((p) => p.id === id) || sent.includes(id) ? 'Requested' : null);

  return (
    <>
      <div className="setup__head">
        <h1 className="setup__title">Bring your friends</h1>
        <p className="setup__lede">See what they’re watching, swap recommendations, and pick something together.</p>
      </div>
      <div className="setup__content">
        <Button variant="secondary" icon={<Icon name="send" size={18} />} onClick={() => shareInvite(fr.inviteLink)}>
          Text Friends Your Invite Link
        </Button>
        <label className="search__field setup-search">
          <Icon name="search" size={18} />
          <input type="search" placeholder="Search @username or name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCapitalize="none" />
        </label>
        {fr.friends.length > 0 && !results && (
          <p className="setup__note">
            You’re already friends with {fr.friends.map((f) => f.name.split(' ')[0]).slice(0, 3).join(', ')}
            {fr.friends.length > 3 ? ` +${fr.friends.length - 3}` : ''}.
          </p>
        )}
        {results && results.length === 0 && <p className="setup__note">No one found. Your invite link always works.</p>}
        <ul className="person-list setup__people">
          {people.slice(0, 8).map((p) => {
            const st = status(p.id);
            return (
              <li key={p.id} className="person-row">
                <span className="person-row__main">
                  <Avatar person={p} size={40} />
                  <span className="person-row__text">
                    <span className="t-row-title">{p.name}</span>
                    {p.username && <span className="t-caption">@{p.username}</span>}
                  </span>
                </span>
                {st ? (
                  <span className="person-row__state">{st}</span>
                ) : (
                  <button
                    type="button"
                    className="pill-btn is-primary"
                    onClick={async () => {
                      const err = await fr.request(p.id);
                      if (err) return showToast(err);
                      setSent((s) => [...s, p.id]);
                    }}
                  >
                    Add
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="setup__foot">
        <Button variant="primary" onClick={onNext}>
          Continue
        </Button>
      </div>
    </>
  );
}

function DoneStep({ onDone }: { onDone: () => void }) {
  const lib = useLibrary();
  const shows = lib.shows.filter((s) => s.startsWith('tv-')).length;
  const movies = lib.shows.filter((s) => s.startsWith('movie-')).length;
  return (
    <div className="setup__done">
      <span className="setup__done-mark" aria-hidden="true">
        <Icon name="check" size={40} strokeWidth={3} />
      </span>
      <h1 className="setup__title">You’re all set{lib.name ? `, ${lib.name.split(' ')[0]}` : ''}!</h1>
      <p className="setup__lede">
        {shows || movies
          ? `${[shows && `${shows} show${shows > 1 ? 's' : ''}`, movies && `${movies} movie${movies > 1 ? 's' : ''}`].filter(Boolean).join(' and ')} ready to go. Tap ✓ on Home each time you watch an episode.`
          : 'Search for anything you’re watching and tap + to add it.'}
      </p>
      <Button variant="primary" onClick={onDone}>
        Go to Home
      </Button>
    </div>
  );
}
