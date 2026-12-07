-- Still Watching?: guest accounts. Run once in Supabase → SQL Editor. Safe to run again.
-- (First turn on two switches: Authentication → Sign In / Providers → "Allow anonymous sign-ins",
--  and "Allow manual linking" so guests can save their account with Google or email.)

-- Guests can't claim an @username until they save their account.
drop policy if exists "Guests can't take usernames" on public.profiles;
create policy "Guests can't take usernames" on public.profiles
  as restrictive for update to authenticated
  using (true)
  with check (username is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

-- Clean up guests who never came back: anyone still a guest 30 days after their last visit.
create or replace function public.delete_old_guests()
returns void
language sql security definer set search_path = '' as $$
  delete from auth.users
  where is_anonymous
    and coalesce(last_sign_in_at, created_at) < now() - interval '30 days';
$$;
revoke all on function public.delete_old_guests() from public, anon, authenticated;

-- Run that cleanup every night at 4am (UTC).
create extension if not exists pg_cron;
select cron.unschedule('delete-old-guests') where exists (select 1 from cron.job where jobname = 'delete-old-guests');
select cron.schedule('delete-old-guests', '0 4 * * *', 'select public.delete_old_guests()');
