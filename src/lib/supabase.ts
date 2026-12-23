/**
 * Supabase: accounts and saving your library online.
 * The URL and publishable key are meant to be public (they ship inside every copy of the app);
 * what each person can read or change is enforced by row-level security rules in the database.
 */
import { freeSpace, safeSet, storageUsed } from './storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://wqhykctqhffczztoyyms.supabase.co';
const KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? 'sb_publishable_ZzG7M_I0dOo61T-K3nOqUg_7NZxETdR';

/** Did this page open from a sign-in email link? Read before the client tidies up the address. */
export const openedFromSignInLink = typeof window !== 'undefined' && /access_token=|error_description=/.test(window.location.hash);
/** Why a sign-in link didn't work (expired, already used), if it didn't. */
export const signInLinkError =
  typeof window !== 'undefined' && /error_description=/.test(window.location.hash)
    ? decodeURIComponent((/error_description=([^&]*)/.exec(window.location.hash)?.[1] ?? '').replace(/\+/g, ' '))
    : null;

/**
 * MOVING HOUSE (Dec 2026): the app moved from watts31.github.io/still-watching to
 * stillwatching.ravenwirelabs.com. The old address hands over its sign-in in the link
 * (#handoff=<refresh token>&to=<screen>) so nobody has to sign in again, guests included.
 * Taken out of the address straight away, before anything else reads it.
 */
let handoffToken: string | null = null;
/** Came here from the old address (signed in there or not). */
export let arrivedFromOld = false;
let oldHadSession = false;
if (typeof window !== 'undefined' && /^#(handoff|moved)=/.test(window.location.hash)) {
  const params = new URLSearchParams(window.location.hash.slice(1));
  arrivedFromOld = true;
  handoffToken = params.get('handoff');
  oldHadSession = Boolean(handoffToken);
  const to = params.get('to') ?? '';
  window.history.replaceState(null, '', `${window.location.pathname}${to.startsWith('#') ? to : ''}`);
}

/** The old address's build: where the app lives now. Unset in the real app. */
export const MOVED_TO = (import.meta.env.VITE_MOVED_TO as string | undefined) || null;

/** Where sign-in links send you back to: this app. */
export const appUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}`;

/**
 * TEMPORARY sign-in log: what happens to the saved sign-in on this phone (saved, read, removed and why),
 * so we can see why it disappears. Shown in Settings → Sign-in Log. No tokens are recorded.
 */
const LOG_KEY = 'still-watching.authlog';
export function authLog(msg: string) {
  try {
    const list = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]') as string[];
    const t = new Date();
    list.push(`${t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })} ${msg}`);
    localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(-40)));
  } catch {
    /* ignore */
  }
}
export const readAuthLog = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]') as string[];
  } catch {
    return ['(log unreadable)'];
  }
};
const describe = (v: string | null) => {
  if (!v) return 'nothing';
  try {
    const o = JSON.parse(v) as { expires_at?: number; refresh_token?: string; user?: { email?: string } };
    const mins = o.expires_at ? Math.round((o.expires_at * 1000 - Date.now()) / 60000) : NaN;
    return `session (${o.user?.email ?? 'no email'}, expires in ${mins} min, refresh ${o.refresh_token ? 'yes' : 'NO'})`;
  } catch {
    return `${v.length} chars`;
  }
};
const where = () =>
  (new Error().stack ?? '')
    .split('\n')
    .slice(2, 6)
    .map((l) => l.trim().replace(/https?:\/\/[^ )]*\//g, '').slice(0, 60))
    .join(' < ');
const loggedStorage = {
  getItem: (k: string) => {
    const v = localStorage.getItem(k);
    if (k === 'still-watching.auth') authLog(`read: ${describe(v)}`);
    return v;
  },
  setItem: (k: string, v: string) => {
    if (!safeSet(k, v) && k === 'still-watching.auth') authLog('save FAILED: storage full');
    if (k === 'still-watching.auth') authLog(`saved: ${describe(v)} · check ${describe(localStorage.getItem(k)) === describe(v) ? 'ok' : 'FAILED'}`);
  },
  removeItem: (k: string) => {
    if (k === 'still-watching.auth') authLog(`REMOVED (${where()})`);
    localStorage.removeItem(k);
  },
};
if (typeof window !== 'undefined') {
  // Make room first if storage filled up (a full storage silently drops your sign-in).
  const before = storageUsed();
  const after = freeSpace();
  authLog(`storage ${Math.round(before / 1024)} KB${after < before - 1024 ? ` → cleared to ${Math.round(after / 1024)} KB` : ''}`);
  authLog(`app opened at ${window.location.hash.replace(/access_token=[^&]*/, 'access_token=…').slice(0, 40) || '/'} · ${(window.matchMedia?.('(display-mode: standalone)').matches ? 'installed app' : 'browser tab')}`);
  document.addEventListener('visibilitychange', () => authLog(document.visibilityState === 'visible' ? 'app shown' : 'app hidden'));
}

export const supabase: SupabaseClient = createClient(URL, KEY, {
  auth: {
    storage: loggedStorage,
    storageKey: 'still-watching.auth',
    persistSession: true,
    autoRefreshToken: true,
    // Sign-in emails contain a link back to the app; the sign-in arrives in the address (#access_token=…).
    // Implicit flow (not PKCE) so the link works even if it opens in a different browser tab or app.
    flowType: 'implicit',
    detectSessionInUrl: true,
  },
});

/** Sign in with the sign-in handed over from the old address, if there was one. */
export async function takeHandoff(): Promise<void> {
  const token = handoffToken;
  handoffToken = null;
  if (arrivedFromOld && !oldHadSession && !moveReported) reportMove('not signed in on the old address');
  if (!token) return;
  const { error } = await supabase.auth.refreshSession({ refresh_token: token });
  authLog(error ? `handoff from old address failed: ${error.message}` : 'signed in from the old address');
  reportMove(error ? `sign-in refused: ${error.message}` : 'signed in');
}

/** Tells the server how the move went (no tokens or personal details), so problems show up in the logs. */
let moveReported = false;
function reportMove(result: string) {
  moveReported = true;
  try {
    void fetch('/api/moved', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ result: result.slice(0, 200) }), keepalive: true }).catch(() => {});
  } catch {
    /* ignore */
  }
}

/**
 * Old address only: hand this phone's sign-in to the new address and go there.
 * The saved sign-in is removed here WITHOUT signing out on the server (that would end it
 * for the new address too), so the two can never both use it.
 */
export async function moveToNewHome(to: string) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.refresh_token;
  try {
    localStorage.removeItem('still-watching.auth');
  } catch {
    /* ignore */
  }
  const route = window.location.hash.startsWith('#/') ? window.location.hash : '';
  const params = new URLSearchParams();
  if (token) params.set('handoff', token);
  else params.set('moved', '1');
  if (route) params.set('to', route);
  const q = params.toString();
  window.location.replace(`${to.replace(/\/$/, '')}/#${q}`);
}
