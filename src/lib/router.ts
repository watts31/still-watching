import { markPush } from './scrollMemory';
import { setupInProgress } from './setup';
/**
 * Tiny hash router. Every screen change is a browser history entry,
 * so the phone's back button and swipe-back work as expected.
 *
 *   #/            Home        #/search        Search
 *   #/discover    Discover    #/show/tv-123   Show page
 *   #/lists       Lists
 *   #/friends     Friends     #/list/watching List page (built-in or custom)
 *   #/profile     Your profile    #/upcoming      Coming Up
 */
import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'discover' }
  | { name: 'lists' }
  | { name: 'friends' }
  | { name: 'search' }
  | { name: 'profile' }
  | { name: 'upcoming' }
  | { name: 'settings' }
  | { name: 'admin' }
  | { name: 'me'; id: string }
  | { name: 'friend'; id: string }
  | { name: 'shared'; id: string }
  | { name: 'chat'; id: string }
  | { name: 'chats'; id: string }
  | { name: 'swap'; id: string }
  | { name: 'setup'; id: string }
  | { name: 'pick'; id: string }
  | { name: 'pickNew' }
  | { name: 'invite'; id: string }
  | { name: 'show'; id: string }
  | { name: 'person'; id: string }
  | { name: 'list'; id: string }
  | { name: 'chrono'; id: string };

export function parse(hash: string): Route {
  // Returning from a sign-in link: back into setup if that's where they were, else to the profile.
  if (/access_token=|error_description=/.test(hash)) return setupInProgress() ? { name: 'setup', id: 'you' } : { name: 'profile' };
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  switch (parts[0]) {
    case 'discover':
    case 'lists':
    case 'friends':
    case 'search':
    case 'profile':
    case 'upcoming':
    case 'settings':
    case 'admin':
      return { name: parts[0] };
    case 'show':
    case 'person':
    case 'list':
    case 'chrono':
    case 'friend':
    case 'invite':
    case 'shared':
    case 'chat':
    case 'chats':
    case 'swap':
    case 'me':
      return parts[1] ? { name: parts[0], id: decodeURIComponent(parts[1]) } : { name: 'home' };
    case 'setup':
      return { name: 'setup', id: parts[1] ? decodeURIComponent(parts[1]) : 'account' };
    case 'pick':
      return parts[1] === 'new' ? { name: 'pickNew' } : parts[1] ? { name: 'pick', id: decodeURIComponent(parts[1]) } : { name: 'home' };
    default:
      return { name: 'home' };
  }
}

export const href = (r: Route) =>
  r.name === 'pickNew' ? '#/pick/new' : r.name === 'home' ? '#/' : r.name === 'show' || r.name === 'person' || r.name === 'list' || r.name === 'chrono' || r.name === 'friend' || r.name === 'invite' || r.name === 'shared' || r.name === 'chat' || r.name === 'chats' || r.name === 'swap' || r.name === 'setup' || r.name === 'pick' || r.name === 'me' ? `#/${r.name}/${encodeURIComponent(r.id)}` : `#/${r.name}`;

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');
  return parse(hash);
}

// How many screens deep we've gone inside the app this session (for the in-app back arrow).
let depth = 0;

/** Go to a screen (adds a history entry). `replace` swaps the current one instead. */
export function navigate(r: Route, { replace = false } = {}) {
  const next = href(r);
  if (window.location.hash === next) return;
  markPush();
  if (replace) {
    window.location.replace(next);
  } else {
    depth++;
    window.location.hash = next;
  }
}

/** In-app back arrow: step back if we came from inside the app, otherwise go Home. */
export function goBack() {
  if (depth > 0) {
    depth--;
    window.history.back();
  } else {
    navigate({ name: 'home' }, { replace: true });
  }
}
