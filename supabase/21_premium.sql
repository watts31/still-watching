-- Still Watching?: Premium badges for friends. Run once in Supabase → SQL Editor. Safe to run again.
-- Tells you which of your friends have Premium (just yes/no; nothing else about their account).
create or replace function public.premium_friends()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select f.user_id from public.account_flags f
  where f.premium and (f.premium_until is null or f.premium_until > now())
    and public.are_friends((select auth.uid()), f.user_id);
$$;
grant execute on function public.premium_friends() to authenticated;
