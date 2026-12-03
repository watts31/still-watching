/**
 * Supabase: accounts and saving your library online.
 * The URL and publishable key are meant to be public (they ship inside every copy of the app);
 * what each person can read or change is enforced by row-level security rules in the database.
 */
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

/** Where sign-in links send you back to: this app. */
export const appUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}`;

export const supabase: SupabaseClient = createClient(URL, KEY, {
  auth: {
    storageKey: 'still-watching.auth',
    persistSession: true,
    autoRefreshToken: true,
    // Sign-in emails contain a link back to the app; the sign-in arrives in the address (#access_token=…).
    // Implicit flow (not PKCE) so the link works even if it opens in a different browser tab or app.
    flowType: 'implicit',
    detectSessionInUrl: true,
  },
});
