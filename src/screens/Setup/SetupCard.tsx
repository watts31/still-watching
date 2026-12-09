import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { navigate } from '../../lib/router';
import { hideSetupCard, setupCardHidden } from '../../lib/setup';
import { useAccount } from '../../state/account';
import { useFriends } from '../../state/friends';
import { useLibrary } from '../../state/library';

/** Home: "Finish setting up" — what's left, each one tap away. Gone once everything's done (or dismissed). */
export function SetupCard() {
  const account = useAccount();
  const lib = useLibrary();
  const fr = useFriends();
  const [hidden, setHidden] = useState(setupCardHidden);
  const signedIn = Boolean(account.session);
  const guest = account.isGuest;
  // Wait until friends have loaded, or "Add a friend" flashes on every refresh.
  if (hidden || account.session === undefined || (signedIn && !fr.ready)) return null;

  const items = [
    { key: 'account', label: guest ? 'Save your guest account' : 'Create your account', done: signedIn && !guest, step: 'account' },
    { key: 'name', label: 'Add your name', done: Boolean(lib.name), step: 'you' },
    ...(signedIn && !guest && fr.usernamesReady ? [{ key: 'username', label: 'Pick a username', done: Boolean(fr.myUsername), step: 'you' }] : []),
    { key: 'services', label: 'Choose your streaming services', done: lib.services.length > 0, step: 'services' },
    { key: 'titles', label: 'Add 3 shows or movies', done: lib.shows.length >= 3, step: lib.data.focus === 'movie' ? 'movies' : 'shows' },
    ...(signedIn ? [{ key: 'friend', label: 'Add a friend', done: fr.friends.length > 0, step: 'friends' }] : []),
  ];
  const left = items.filter((i) => !i.done);
  if (!left.length) return null;
  const done = items.length - left.length;

  return (
    <section className="setup-card" aria-labelledby="setup-card">
      <div className="setup-card__head">
        <div>
          <h2 id="setup-card" className="setup-card__title">
            Finish setting up
          </h2>
          <p className="setup-card__sub">
            {done} of {items.length} done
          </p>
        </div>
        <button
          type="button"
          className="icon-btn setup-card__x"
          aria-label="Hide setup checklist"
          onClick={() => {
            hideSetupCard();
            setHidden(true);
          }}
        >
          <Icon name="close" size={16} strokeWidth={2.2} />
        </button>
      </div>
      <div className="setup-card__bar" aria-hidden="true">
        <span style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      <ul className="setup-card__list">
        {left.slice(0, 3).map((i) => (
          <li key={i.key}>
            <button type="button" className="setup-card__item" onClick={() => navigate({ name: 'setup', id: `${i.step}-only` })}>
              <span className="setup-card__dot" aria-hidden="true" />
              <span>{i.label}</span>
              <Icon name="chevronRight" size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
