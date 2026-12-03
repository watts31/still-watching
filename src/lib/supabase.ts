/**
 * Supabase: accounts and saving your library online.
 * The URL and publishable key are meant to be public (they ship inside every copy of the app);
 * what each person can read or change is enforced by row-level security rules in the database.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://wqhykctqhffczztoyyms.supabase.co';
const KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? 'sb_publishable_ZzG7M_I0dOo61T-K3nOqUg_7NZxETdR';

export const supabase: SupabaseClient = createClient(URL, KEY, {
  auth: {
    storageKey: 'still-watching.auth',
    persistSession: true,
    autoRefreshToken: true,
    // We sign in with a code typed into the app, not a link, so there's nothing to read from the URL.
    detectSessionInUrl: false,
  },
});
