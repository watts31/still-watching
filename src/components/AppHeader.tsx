import { useEffect, useState } from 'react';
import { navigate, type Route } from '../lib/router';
import { useLibrary } from '../state/library';
import { FlickPickSheet } from '../screens/Pick/PickOnHome';
import { AlertsBell } from './AlertsBell';
import { Avatar, initialsOf } from './Avatar';
import { Icon } from './Icon';
import { Logo } from './Logo';

/** Tabs that get the shared top bar. Full-screen pages (shows, chats, Flick Pick, setup) keep their own. */
export const HEADER_ROUTES: Route['name'][] = ['home', 'discover', 'lists', 'friends'];

/**
 * The bar across the top of every tab: logo (back to Home), Flick Pick on Home, the alerts bell and
 * your profile. Slides away as you scroll down and comes back as soon as you scroll up. On Home it's
 * see-through over the artwork until you scroll.
 */
export function AppHeader({ route }: { route: Route }) {
  const lib = useLibrary();
  const home = route.name === 'home';
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(!home);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    setHidden(false);
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setSolid(!home || y > 40);
      if (y < 80) setHidden(false);
      else if (Math.abs(y - last) > 200) {
        /* a jump (coming back to where you were), not a swipe: leave it as is */
      } else if (y > last + 6) setHidden(true);
      else if (y < last - 6) setHidden(false);
      last = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [home, route.name]);

  return (
    <>
      <header className={`app-header${hidden ? ' is-hidden' : ''}${solid ? ' is-solid' : ''}`}>
        <button
          type="button"
          className="app-header__logo"
          aria-label="Still Watching? Home"
          onClick={() => (home ? window.scrollTo({ top: 0, behavior: 'smooth' }) : navigate({ name: 'home' }))}
        >
          <Logo />
        </button>
        <div className="hero__actions">
          {home && (
            <button type="button" className="pick-pill" onClick={() => setPicking(true)}>
              <Icon name="spark" size={15} strokeWidth={2.2} />
              Flick Pick
            </button>
          )}
          <AlertsBell />
          <button type="button" className="icon-btn" aria-label="Your profile" onClick={() => navigate({ name: 'profile' })}>
            <Avatar person={{ id: 'me', name: lib.name || 'You', initials: initialsOf(lib.name), avatarColor: 'var(--avatar-3)' }} size={30} />
          </button>
        </div>
      </header>
      {picking && <FlickPickSheet onClose={() => setPicking(false)} />}
    </>
  );
}
