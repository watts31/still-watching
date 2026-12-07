import { useEffect, useState } from 'react';
import { navigate, type Route } from '../lib/router';
import { useLibrary } from '../state/library';
import { AlertsBell } from './AlertsBell';
import { Icon } from './Icon';
import { useChat } from '../state/chat';
import { Avatar, initialsOf } from './Avatar';
import { Logo } from './Logo';

/** Tabs that get the shared top bar. Full-screen pages (shows, chats, Flick Pick, setup) keep their own. */
export const HEADER_ROUTES: Route['name'][] = ['home', 'discover', 'lists', 'friends'];

/**
 * The bar across the top of every tab: logo (back to Home), the alerts bell and
 * your profile (the same on every tab). Slides away as you scroll down and comes back as soon as you scroll up. On Home it's
 * see-through over the artwork until you scroll.
 */
export function AppHeader({ route }: { route: Route }) {
  const lib = useLibrary();
  const home = route.name === 'home';
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(!home);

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
          <ChatsButton />
          <AlertsBell />
          <button type="button" className="icon-btn" aria-label="Your profile" onClick={() => navigate({ name: 'profile' })}>
            <Avatar person={{ id: 'me', name: lib.name || 'You', initials: initialsOf(lib.name), avatarColor: 'var(--avatar-3)' }} size={30} />
          </button>
        </div>
      </header>
    </>
  );
}

/** Chats, one tap from anywhere, with a count of unread messages. */
function ChatsButton() {
  const chat = useChat();
  const n = chat.unreadTotal;
  return (
    <button
      type="button"
      className="icon-btn bell"
      aria-label={n ? `Chats, ${n} unread` : 'Chats'}
      onClick={() => {
        navigate({ name: 'friends' });
        // Land on the chats, just under your friends.
        setTimeout(() => document.getElementById('chats')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
      }}
    >
      <Icon name="chat" size={22} strokeWidth={1.9} />
      {n > 0 && <span className="bell__badge">{n > 9 ? '9+' : n}</span>}
    </button>
  );
}
