import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ProviderLogo } from '../../components/WhereToWatchSheet';
import type { Provider } from '../../data/types';
import { goBack } from '../../lib/router';
import { baseName, isMine, MAJOR, serviceChoices } from '../../lib/services';
import { showToast } from '../../lib/toast';
import { useAccount, type SyncStatus } from '../../state/account';
import { useLibrary } from '../../state/library';
import { SignInSheet } from '../Profile/SignInSheet';

const syncText: Record<SyncStatus, string> = {
  off: '',
  loading: 'Loading your library…',
  saved: 'Saved',
  saving: 'Saving…',
  offline: 'Offline · will save when you’re back online',
  error: 'Couldn’t save. Will try again',
};

/** Settings: your streaming services, your account, and the fine print. */
export function Settings() {
  const lib = useLibrary();
  const account = useAccount();
  const [choices, setChoices] = useState<Provider[] | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    serviceChoices().then(setChoices);
  }, []);

  const toggle = (p: Provider) => {
    const on = isMine(p, lib.services);
    lib.setServices(on ? lib.services.filter((s) => !isMine(s, [p])) : [...lib.services, p]);
  };

  return (
    <main className="screen settings">
      <header className="list-detail__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
      </header>
      <div className="list-detail__head">
        <h1 className="t-page-title">Settings</h1>
      </div>

      <section className="settings__section" aria-labelledby="services">
        <h2 id="services" className="t-section-title">
          Your Streaming Services
        </h2>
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
              const majorKeys = new Set(MAJOR.map((m) => baseName(m.name)));
              const groups = term
                ? [{ label: '', items: shown }]
                : [
                    { label: 'Popular', items: shown.filter((p) => majorKeys.has(baseName(p.name))) },
                    { label: 'More services', items: shown.filter((p) => !majorKeys.has(baseName(p.name))) },
                  ];
              if (!shown.length) return <p className="settings__note">No service matches “{q.trim()}”.</p>;
              return groups.map((g) => (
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

      <section className="settings__section" aria-labelledby="account">
        <h2 id="account" className="t-section-title">
          Account
        </h2>
        {account.session ? (
          <div className="settings__rows">
            <div className="settings__row">
              <span>Signed in as</span>
              <span className="settings__value">{account.email}</span>
            </div>
            <div className="settings__row">
              <span>Library</span>
              <span className="settings__value">
                <span className={`sync-dot sync-dot--${account.sync}`} aria-hidden="true" />
                {syncText[account.sync]}
              </span>
            </div>
            {account.sync === 'error' && account.syncError && <p className="sync-error">{account.syncError}</p>}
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

      <section className="settings__section" aria-labelledby="about">
        <h2 id="about" className="t-section-title">
          About
        </h2>
        <div className="settings__rows">
          <a className="settings__row settings__link" href={`${import.meta.env.BASE_URL}privacy.html`}>
            <span>Privacy Policy</span>
            <Icon name="chevronRight" size={18} />
          </a>
          <p className="settings__note">Show and movie data from TMDB (not endorsed or certified by TMDB). Streaming data from JustWatch.</p>
        </div>
      </section>
      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
    </main>
  );
}
