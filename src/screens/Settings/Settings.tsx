import { readAuthLog } from '../../lib/supabase';
import { useEffect, useState } from 'react';
import { currentSubscription, disablePush, enablePush, needsHomeScreen, PUSH_KINDS, pushReady, pushSupported, setPushKinds, type PushKind } from '../../lib/push';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ProviderLogo } from '../../components/WhereToWatchSheet';
import type { Provider } from '../../data/types';
import { isMine, serviceChoices, serviceGroup } from '../../lib/services';
import { showToast } from '../../lib/toast';
import { useAccount, type SyncStatus } from '../../state/account';
import { useFriends } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { QuietButton, QuietSheet } from '../../components/QuietSheet';
import { SignInSheet } from '../Profile/SignInSheet';

const syncText: Record<SyncStatus, string> = {
  off: '',
  loading: 'Loading your library…',
  saved: 'Saved',
  saving: 'Saving…',
  offline: 'Offline · will save when you’re back online',
  error: 'Couldn’t save. Will try again',
};

/** Pick your streaming services: popular ones first, search for the rest. */
export function ServicesPicker() {
  const lib = useLibrary();
  const [choices, setChoices] = useState<Provider[] | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    serviceChoices().then(setChoices);
  }, []);

  const toggle = (p: Provider) => {
    const on = isMine(p, lib.services);
    lib.setServices(on ? lib.services.filter((s) => !isMine(s, [p])) : [...lib.services, p]);
  };

  return (
      <section className="settings__section" aria-label="Your streaming services">
        <p className="settings__note">Pick what you have. They show up first everywhere, and titles on them get an “On your …” label.</p>
        {choices === null ? (
          <div className="service-grid" aria-busy="true">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="service is-skeleton" />
            ))}
          </div>
        ) : choices.length === 0 ? (
          <p className="settings__note">Can’t load the list right now. Check your connection.</p>
        ) : (
          <>
            <label className="search__field settings__search">
              <Icon name="search" size={16} />
              <span className="visually-hidden">Find a service</span>
              <input type="search" placeholder="Find a service" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            {(() => {
              const term = q.trim().toLowerCase();
              const shown = term ? choices.filter((p) => p.name.toLowerCase().includes(term)) : choices;
              const groups = term
                ? [{ label: '', items: shown }]
                : (['Popular', 'Live TV', 'Free', 'More'] as const).map((label) => ({ label, items: shown.filter((p) => serviceGroup(p) === label) }));
              if (!shown.length) return <p className="settings__note">No service matches “{q.trim()}”.</p>;
              return groups.filter((g) => g.items.length).map((g) => (
                <div key={g.label || 'results'}>
                  {g.label && <p className="t-eyebrow settings__group">{g.label}</p>}
                  <div className="service-grid">
                    {g.items.map((p) => {
                      const on = isMine(p, lib.services);
                      return (
                        <button key={p.id} type="button" className={`service${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggle(p)}>
                          <span className="service__logo">
                            <ProviderLogo provider={p} size={52} />
                            {on && (
                              <span className="service__check" aria-hidden="true">
                                <Icon name="check" size={12} strokeWidth={3.4} />
                              </span>
                            )}
                          </span>
                          <span className="service__name">{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ));
            })()}
          </>
        )}
        {lib.services.length > 0 && <p className="settings__note">{lib.services.length} selected</p>}
      </section>
  );
}

/** Sign-in status, saving status and Sign Out (or Sign In). */
export function AccountPanel() {
  const account = useAccount();
  const [signingIn, setSigningIn] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  return (
    <>
      <section className="settings__section" aria-label="Account">
        {account.session ? (
          <div className="settings__rows">
            <div className="settings__row">
              <span>Signed in as</span>
              <span className="settings__value">{account.email ?? 'Guest account'}</span>
            </div>
            <div className="settings__row">
              <span>Library</span>
              <span className="settings__value">
                <span className={`sync-dot sync-dot--${account.sync}`} aria-hidden="true" />
                {syncText[account.sync]}
              </span>
            </div>
            {account.sync === 'error' && account.syncError && <p className="sync-error">{account.syncError}</p>}
            <PrivacyToggles />
            <BlockedList />
            <button
              type="button"
              className="sheet__text-btn is-danger settings__signout"
              onClick={async () => {
                if (!confirmOut) return setConfirmOut(true);
                await account.signOut();
                setConfirmOut(false);
                showToast('Signed out. Your library is safe in your account');
              }}
            >
              {confirmOut ? 'Tap again to sign out' : 'Sign Out'}
            </button>
            {confirmOut && <p className="settings__note">This phone goes back to a fresh start. Sign in again anytime to get everything back.</p>}
          </div>
        ) : (
          <div className="settings__rows">
            <p className="settings__note">Sign in to keep your library safe, use it on any device, and add friends.</p>
            <Button variant="primary" onClick={() => setSigningIn(true)}>
              Sign In
            </Button>
          </div>
        )}
      </section>
      <AuthLogSection />
      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
    </>
  );
}

function Toggle({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="settings__row toggle-row" onClick={() => onChange(!on)}>
      <span className="toggle-row__text">
        <span>{label}</span>
        <span className="t-caption">{detail}</span>
      </span>
      <span className={`switch${on ? ' is-on' : ''}`} aria-hidden="true">
        <span className="switch__knob" />
      </span>
    </button>
  );
}

/** Who can find you. Only shows once usernames are set up (10_usernames.sql). */
function PrivacyToggles() {
  const fr = useFriends();
  if (!fr.usernamesReady) return null;
  const set = async (p: { discoverable?: boolean; suggestable?: boolean }) => {
    const err = await fr.setPrivacy(p);
    if (err) showToast(err);
  };
  return (
    <>
      <p className="settings__subhead">Privacy</p>
      <Toggle label="Find me by username" detail="People can search your @username or name to send a request." on={fr.discoverable} onChange={(v) => set({ discoverable: v })} />
    </>
  );
}

/** People you've blocked, with Unblock. Only shows when there's someone on it. */
function BlockedList() {
  const fr = useFriends();
  if (!fr.blocked.length) return null;
  return (
    <>
      <p className="settings__subhead">Blocked</p>
      {fr.blocked.map((p) => (
        <div key={p.id} className="settings__row">
          <span>{p.name}</span>
          <button
            type="button"
            className="pill-btn"
            onClick={async () => {
              const err = await fr.unblock(p.id);
              showToast(err ?? `Unblocked ${p.name.split(' ')[0]}`);
            }}
          >
            Unblock
          </button>
        </div>
      ))}
    </>
  );
}

/** Alerts about suggestions: hear when friends watch yours, and let them hear when you watch theirs. */
export function NotifyToggles() {
  const lib = useLibrary();
  const [quiet, setQuiet] = useState(false);
  return (
    <section className="settings__section">
      <PushSettings />
      <p className="settings__subhead">Go Quiet</p>
      <p className="settings__note">Watch for a while without friends getting updates. It turns itself back off.</p>
      <QuietButton className="quiet-btn--wide" onClick={() => setQuiet(true)} />
      {quiet && <QuietSheet onClose={() => setQuiet(false)} />}
      <p className="settings__subhead">Ratings</p>
      <Toggle
        label="Ask me to rate as I watch"
        detail="After you mark an episode, a small bar offers to rate it, or the season or show when you finish one."
        on={lib.data.askToRate !== false}
        onChange={(v) => lib.setPrefs({ askToRate: v })}
      />
      <p className="settings__subhead">Suggestions</p>
      <Toggle
        label="When friends watch my suggestions"
        detail="Get an alert when a friend starts, finishes or rates something you suggested."
        on={lib.data.recAlerts !== false}
        onChange={(v) => lib.setPrefs({ recAlerts: v })}
      />
      <Toggle
        label="Tell friends when I watch theirs"
        detail="Let friends get that alert when you watch something they suggested."
        on={lib.data.shareRecProgress !== false}
        onChange={(v) => lib.setPrefs({ shareRecProgress: v })}
      />
    </section>
  );
}

const KINDS_KEY = 'still-watching.pushKinds';
const loadKinds = (): PushKind[] => {
  try {
    const k = JSON.parse(localStorage.getItem(KINDS_KEY) ?? 'null');
    if (Array.isArray(k)) return k;
  } catch {
    /* fall through */
  }
  return PUSH_KINDS.map((k) => k.kind);
};

/** Phone notifications for this device: off until you turn them on, then pick which kinds. */
function PushSettings() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [kinds, setKinds] = useState<PushKind[]>(loadKinds);
  useEffect(() => {
    currentSubscription().then((s) => setOn(Boolean(s)));
  }, []);
  if (!pushReady || !pushSupported()) return null;
  return (
    <>
      <p className="settings__subhead">Phone Notifications</p>
      <Toggle
        label="Notifications on this phone"
        detail={needsHomeScreen() ? 'On iPhone, add Still Watching? to your Home Screen first, then turn this on there.' : 'Get a buzz for messages, friend requests and more. Off until you turn it on.'}
        on={Boolean(on)}
        onChange={async (v) => {
          if (busy) return;
          setBusy(true);
          if (v) {
            const err = await enablePush(kinds);
            if (err) showToast(err, 4000);
            else {
              setOn(true);
              showToast('Notifications are on');
            }
          } else {
            await disablePush();
            setOn(false);
            showToast('Notifications are off');
          }
          setBusy(false);
        }}
      />
      {on &&
        PUSH_KINDS.map((k) => (
          <Toggle
            key={k.kind}
            label={k.label}
            detail={k.detail}
            on={kinds.includes(k.kind)}
            onChange={(v) => {
              const next = v ? [...kinds, k.kind] : kinds.filter((x) => x !== k.kind);
              setKinds(next);
              try {
                localStorage.setItem(KINDS_KEY, JSON.stringify(next));
              } catch {
                /* ignore */
              }
              setPushKinds(next);
            }}
          />
        ))}
    </>
  );
}

/** TEMPORARY: what happened to the saved sign-in on this phone. Remove once sign-outs are fixed. */
function AuthLogSection() {
  const [open, setOpen] = useState(false);
  return (
    <section className="settings__section">
      <button type="button" className="sheet__text-btn" onClick={() => setOpen(!open)}>
        {open ? 'Hide Sign-in Log' : 'Sign-in Log'}
      </button>
      {open && <pre className="settings__authlog">{readAuthLog().slice().reverse().join('\n')}</pre>}
    </section>
  );
}
