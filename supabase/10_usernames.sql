-- Still Watching?: usernames (@handles), finding people, and "People you may know".
-- Run once in Supabase → SQL Editor (after 02_friends.sql). Safe to run again.

-- 3–20 characters: lowercase letters, numbers, dots and underscores. Unique.
alter table public.profiles add column if not exists username text;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9._]{3,20}$');
create unique index if not exists profiles_username_key on public.profiles (username);

-- Privacy: can people find you by username / see you in "People you may know"?
alter table public.profiles add column if not exists discoverable boolean not null default true;
alter table public.profiles add column if not exists suggestable boolean not null default true;

-- Search by username (or name), only people who allow it. Never returns you.
create or replace function public.search_people(q text)
returns table (id uuid, name text, username text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.username
  from public.profiles p
  where p.id <> auth.uid()
    and p.discoverable
    and char_length(trim(q)) >= 2
    and (
      p.username like lower(ltrim(trim(q), '@')) || '%'
      or (p.name <> '' and p.name ilike '%' || replace(replace(trim(q), '%', ''), '_', '') || '%')
    )
  order by (p.username = lower(ltrim(trim(q), '@'))) desc nulls last, p.username nulls last, p.name
  limit 15;
$$;
grant execute on function public.search_people(text) to authenticated;

-- Friends of your friends you're not connected to yet, with how many friends you share.
create or replace function public.people_you_may_know()
returns table (id uuid, name text, username text, mutual int, via text)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as uid),
  mine as (
    select case when f.requester = me.uid then f.addressee else f.requester end as fid
    from public.friendships f, me
    where f.status = 'accepted' and me.uid in (f.requester, f.addressee)
  ),
  linked as (
    select case when f.requester = me.uid then f.addressee else f.requester end as uid
    from public.friendships f, me
    where me.uid in (f.requester, f.addressee)
  ),
  fof as (
    select case when f.requester = m.fid then f.addressee else f.requester end as cand, m.fid
    from public.friendships f join mine m on m.fid in (f.requester, f.addressee)
    where f.status = 'accepted'
  )
  select p.id, p.name, p.username, count(*)::int as mutual,
         min(coalesce(nullif(v.name, ''), 'a friend')) as via
  from fof
  join public.profiles p on p.id = fof.cand
  join public.profiles v on v.id = fof.fid
  where fof.cand <> (select uid from me)
    and fof.cand not in (select uid from linked)
    and p.suggestable
  group by p.id, p.name, p.username
  order by mutual desc, p.name
  limit 12;
$$;
grant execute on function public.people_you_may_know() to authenticated;

-- People You May Know was removed from the app (it surfaced friends-of-friends to strangers).
drop function if exists public.people_you_may_know();
