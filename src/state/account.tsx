/**
 * Your account: sign in with a code sent to your email, and your library is saved to your account.
 *
 * Signed out, everything works exactly as before (saved on this phone only).
 * Signed in, every change is saved online a moment later, and opening the app on another device
 * picks up where you left off. With no signal, changes wait and save once you're back online.
 */
import { clearSnap } from '../lib/snapshot';
import { safeSet } from '../lib/storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { navigate } from '../lib/router';
import { setupInProgress } from '../lib/setup';
import { showToast } from '../lib/toast';
import { appUrl, authLog, openedFromSignInLink, signInLinkError, supabase, takeHandoff } from '../lib/supabase';
import { fingerprint, isPristine, mergeLibraries } from '../lib/sync';
import { normalize, starterLibrary, useLibrary, type LibraryState } from './library';

export type AccessStatus = 'approved' | 'pending' | 'denied';
export type SyncStatus = 'off' | 'loading' | 'saved' | 'saving' | 'offline' | 'error';

interface AccountApi {
  /** undefined while we check for a saved sign-in */
  session: Session | null | undefined;
  email?: string;
  userId?: string;
  sync: SyncStatus;
  /** The server's reason when saving or loading failed (for troubleshooting). */
  syncError?: string;
  sendCode: (email: string) => Promise<string | null>;
  /** Leaves the app for Google's sign-in page, then comes back signed in. */
  signInWithGoogle: () => Promise<string | null>;
  verifyCode: (email: string, code: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Permanently delete your account and everything in it. Returns an error message, or null. */
  deleteAccount: () => Promise<string | null>;
  /** Signed in as a guest (no email yet): works like an account, but lost if this phone's data is cleared. */
  isGuest: boolean;
  /** Start a guest account: one tap, no email. */
  signInAsGuest: () => Promise<string | null>;
  /** Keep a guest's account for good by adding Google (leaves the app and comes back). */
  saveWithGoogle: () => Promise<string | null>;
  /** Keep a guest's account for good by adding an email (they confirm with a link). */
  saveWithEmail: (email: string) => Promise<string | null>;
  /** Can open the Admin screen (decided by the server; the app just hides the door). */
  isAdmin: boolean;
  /** Invite-only access: 'pending' / 'denied' block the app until you approve them. Unknown while loading. */
  access: AccessStatus | undefined;
  /** Look again (after an approval, or after accepting an invite). */
  checkAccess: () => Promise<AccessStatus | undefined>;
  /** Premium is on for this account (set by an admin for now). */
  premium: boolean;
}

const AccountContext = createContext<AccountApi | null>(null);

/** Which account this phone last synced with, and whether there are changes not saved online yet. */
interface SyncMeta {
  userId: string;
  dirty: boolean;
}
const META_KEY = 'still-watching.sync';
export const readMeta = (): SyncMeta | null => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) ?? 'null') as SyncMeta | null;
  } catch {
    return null;
  }
};
const writeMeta = (m: SyncMeta | null) => {
  try {
    if (m) safeSet(META_KEY, JSON.stringify(m));
    else localStorage.removeItem(META_KEY);
  } catch {
    /* ignore */
  }
};

const friendlyError = (message: string) => {
  const m = message.toLowerCase();
  // The app's email sending is limited to a couple of emails an hour (shared by everyone), so say so plainly.
  if (m.includes('email rate limit') || m.includes('over_email_send_rate_limit') || m.includes('not authorized'))
    return 'Sign-in emails are busy right now. Use Continue with Google, or try email again in an hour.';
  if (m.includes('security purposes')) return 'Wait a minute before asking for another code.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Wait a minute, then try again.';
  if (m.includes('expired') || m.includes('invalid') || m.includes('token')) return 'That code didn’t work. Check it, or send a new one.';
  if (m.includes('fetch') || m.includes('network')) return 'Can’t connect. Check your signal and try again.';
  if (m.includes('email')) return 'Check the email address and try again.';
  return 'Something went wrong. Try again in a moment.';
};

export function AccountProvider({ children }: { children: ReactNode }) {
  const lib = useLibrary();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [sync, setSync] = useState<SyncStatus>('off');
  const [syncError, setSyncError] = useState<string>();
  const userId = session?.user.id;

  // Latest library, readable from async code without re-running effects.
  const latest = useRef(lib.data);
  latest.current = lib.data;
  const replaceAll = lib.replaceAll;
  /** What the account has (as far as we know), so we only save real changes. */
  const synced = useRef<string | null>(null);
  const ready = useRef(false);
  const pushing = useRef(false);

  useEffect(() => {
    // Arrived from the old address? Use the sign-in it handed over first.
    takeHandoff().then(() => supabase.auth.getSession()).then(({ data, error }) => {
      authLog(`startup: ${data.session ? `signed in (${data.session.user.email ?? 'guest'})` : 'NOT signed in'}${error ? ` · error: ${error.message}` : ''}`);
      setSession(data.session);
      if (openedFromSignInLink) {
        // Tidy the address (it held the sign-in) and land on your profile.
        const resume = setupInProgress();
        navigate(resume ? { name: 'setup', id: resume === 'account' ? 'you' : resume } : { name: 'profile' }, { replace: true });
        if (data.session) showToast('Signed in. Your library is saved to your account');
        else if (signInLinkError) showToast(/expired|invalid/i.test(signInLinkError) ? 'That sign-in link expired. Send a new one' : 'That sign-in link didn’t work. Send a new one');
      }
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      authLog(`event ${event}${s ? '' : ' (no session)'}`);
      setSession(s);
      if (event === 'USER_UPDATED' && s?.user.is_anonymous === false && s.user.identities?.length) supabase.auth.refreshSession().catch(() => {});
    });
    return () => data.subscription.unsubscribe();
  }, []);

  /** Save the library to the account. */
  const push = useCallback(async (uid: string) => {
    if (pushing.current) return;
    const state = latest.current;
    const print = fingerprint(state);
    if (print === synced.current) {
      writeMeta({ userId: uid, dirty: false });
      return setSync('saved');
    }
    pushing.current = true;
    setSync('saving');
    const { error } = await supabase.from('libraries').upsert({ user_id: uid, data: state }, { onConflict: 'user_id' });
    pushing.current = false;
    if (error) {
      setSyncError(`${error.message}${'code' in error && error.code ? ` (${String(error.code)})` : ''}`);
      setSync(navigator.onLine ? 'error' : 'offline');
      return;
    }
    setSyncError(undefined);
    synced.current = print;
    // More changes came in while saving: save again.
    if (fingerprint(latest.current) !== print) return push(uid);
    writeMeta({ userId: uid, dirty: false });
    setSync('saved');
    // Keep your name findable by friends.
    supabase.from('profiles').upsert({ id: uid, name: state.name }, { onConflict: 'id' }).then(() => {}); // creates it if missing
  }, []);

  /** Load the account's library and combine it with this phone's. */
  const pull = useCallback(
    async (uid: string) => {
      const { data, error } = await supabase.from('libraries').select('data').eq('user_id', uid).maybeSingle();
      if (error) {
        setSyncError(`${error.message}${'code' in error && error.code ? ` (${String(error.code)})` : ''}`);
        setSync(navigator.onLine ? 'error' : 'offline');
        return false;
      }
      setSyncError(undefined);
      const local = latest.current;
      const meta = readMeta();
      const sameAccount = meta?.userId === uid;
      if (!data) {
        // First time on this account: it starts with what's on this phone.
        synced.current = null;
        ready.current = true;
        await push(uid);
        return true;
      }
      const remote = normalize(data.data as Partial<LibraryState>);
      synced.current = fingerprint(remote);
      let next: LibraryState;
      if (sameAccount && !meta.dirty) next = remote; // nothing new here: the account is the truth
      else if (isPristine(local)) next = remote; // new phone: just load the account
      else next = mergeLibraries(local, remote); // changes here not saved yet (or a different account's data): combine
      if (fingerprint(next) !== fingerprint(local)) replaceAll(next);
      latest.current = next;
      ready.current = true;
      if (fingerprint(next) !== synced.current) await push(uid);
      else {
        writeMeta({ userId: uid, dirty: false });
        setSync('saved');
      }
      // Make sure friends see your current name (also creates your profile if it's missing).
      if (next.name) supabase.from('profiles').upsert({ id: uid, name: next.name }, { onConflict: 'id' }).then(() => {});
      return true;
    },
    [push, replaceAll],
  );

  // Signed in with Google and no name yet: use the name on the Google account.
  const setName = lib.setName;
  const hasName = Boolean(lib.name);
  useEffect(() => {
    const full = (session?.user as { user_metadata?: { full_name?: string; name?: string } } | undefined)?.user_metadata;
    const googleName = full?.full_name || full?.name;
    if (ready.current && !hasName && googleName) setName(googleName);
  }, [session, hasName, setName, sync]);

  // Signed in: load from the account, then keep it updated.
  useEffect(() => {
    if (!userId) {
      ready.current = false;
      setSync('off');
      return;
    }
    setSync('loading');
    pull(userId);
    const refresh = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      // Coming back to the app: save anything pending, then pick up changes from other devices.
      if (readMeta()?.dirty) push(userId);
      else pull(userId);
    };
    const online = () => (readMeta()?.dirty ? push(userId) : pull(userId));
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', online);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', online);
    };
  }, [userId, pull, push]);

  // Every change: mark it, then save a moment later (many quick taps become one save).
  useEffect(() => {
    if (!userId || !ready.current) return;
    if (fingerprint(lib.data) === synced.current) return;
    writeMeta({ userId, dirty: true });
    setSync(navigator.onLine ? 'saving' : 'offline');
    const t = setTimeout(() => push(userId), 1200);
    return () => clearTimeout(t);
  }, [lib.data, userId, push]);

  const sendCode = useCallback(async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: appUrl() } });
    return error ? friendlyError(error.message) : null;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl() } });
    return error ? friendlyError(error.message) : null;
  }, []);

  const signInAsGuest = useCallback(async () => {
    const { error } = await supabase.auth.signInAnonymously();
    if (!error) return null;
    return /anonymous.*disabled|not enabled/i.test(error.message) ? 'Guest accounts aren’t turned on yet.' : friendlyError(error.message);
  }, []);

  const saveWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: appUrl() } });
    if (!error) return null;
    if (/manual linking/i.test(error.message)) return 'Saving guest accounts isn’t turned on yet.';
    if (/already|exists|linked/i.test(error.message)) return 'That Google account already has its own account here. Use a different one, or save with email.';
    return friendlyError(error.message);
  }, []);

  const saveWithEmail = useCallback(async (email: string) => {
    const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: appUrl() });
    if (!error) return null;
    if (/already|exists|registered/i.test(error.message)) return 'That email already has an account. Use a different email, or save with Google.';
    return friendlyError(error.message);
  }, []);

  const verifyCode = useCallback(async (email: string, code: string) => {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' });
    return error ? friendlyError(error.message) : null;
  }, []);

  const signOut = useCallback(async () => {
    authLog('you tapped Sign Out');
    if (userId && readMeta()?.dirty) await push(userId);
    await supabase.auth.signOut();
    // Your library stays in your account; this phone goes back to a fresh start.
    writeMeta(null);
    clearSnap('friends');
    clearSnap('recs');
    synced.current = null;
    ready.current = false;
    replaceAll(starterLibrary());
  }, [userId, push, replaceAll]);

  const deleteAccount = useCallback(async () => {
    if (!userId) return 'You’re not signed in.';
    await supabase.storage.from('avatars').remove([`${userId}/avatar.jpg`]).catch(() => {});
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return /function|does not exist|schema cache/i.test(error.message) ? 'Deleting accounts isn’t set up yet (11_delete_account.sql).' : 'Couldn’t delete your account. Try again.';
    // Nothing left to save: sign out locally and start this phone fresh.
    clearSnap('friends');
    clearSnap('recs');
    writeMeta(null);
    synced.current = null;
    ready.current = false;
    await supabase.auth.signOut().catch(() => {});
    replaceAll(starterLibrary());
    return null;
  }, [userId, replaceAll]);

  // Invite-only access: are you approved? (Everyone who joined before the lock is.)
  const [access, setAccess] = useState<AccessStatus | undefined>();
  const accessUser = session?.user.id;
  const checkAccess = useCallback(async (): Promise<AccessStatus | undefined> => {
    if (!accessUser) return undefined;
    const { data, error } = await supabase.from('access').select('status').eq('user_id', accessUser).maybeSingle();
    // No lock set up yet, or no row (shouldn't happen): let them in; the database is the real gate anyway.
    const status: AccessStatus = error || !data ? 'approved' : ((data as { status: AccessStatus }).status ?? 'approved');
    setAccess((old) => {
      // Just approved: start fresh so everything loads now that the door is open.
      if (old && old !== 'approved' && status === 'approved') window.setTimeout(() => window.location.reload(), 50);
      return status;
    });
    return status;
  }, [accessUser]);
  useEffect(() => {
    setAccess(undefined);
    if (accessUser) void checkAccess();
  }, [accessUser, checkAccess]);

  // Admin and Premium come from the server whenever who's signed in changes.
  const [isAdmin, setIsAdmin] = useState(false);
  const [premium, setPremium] = useState(false);
  const flagUser = session?.user.id;
  useEffect(() => {
    setIsAdmin(false);
    setPremium(false);
    if (!flagUser) return;
    let alive = true;
    supabase.rpc('is_admin').then(({ data, error }) => alive && !error && setIsAdmin(data === true));
    supabase
      .from('account_flags')
      .select('premium, premium_until')
      .eq('user_id', flagUser)
      .maybeSingle()
      .then(({ data, error }) => {
        const f = data as { premium: boolean; premium_until: string | null } | null;
        if (alive && !error && f) setPremium(f.premium && (!f.premium_until || Date.parse(f.premium_until) > Date.now()));
      });
    return () => {
      alive = false;
    };
  }, [flagUser]);

  const api = useMemo<AccountApi>(
    () => ({
      isAdmin,
      access: session === null ? undefined : access,
      checkAccess,
      premium,
      session,
      email: session?.user.email || undefined,
      userId,
      sync,
      syncError,
      sendCode,
      signInWithGoogle,
      verifyCode,
      signOut,
      deleteAccount,
      isGuest: Boolean(session?.user.is_anonymous),
      signInAsGuest,
      saveWithGoogle,
      saveWithEmail,
    }),
    [isAdmin, access, checkAccess, premium, session, userId, sync, syncError, sendCode, signInWithGoogle, verifyCode, signOut, deleteAccount, signInAsGuest, saveWithGoogle, saveWithEmail],
  );
  return <AccountContext.Provider value={api}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside AccountProvider');
  return ctx;
}
