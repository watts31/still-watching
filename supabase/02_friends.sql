-- Still Watching? friends: friend requests, invite links, activity, and friends seeing each other's libraries.
-- Run once in Supabase → SQL Editor (after 01_accounts.sql). Safe to run again.

-- Friendships: a request until the other person accepts.
create table if not exists public.friendships (
  requester uuid not null default auth.uid() references auth.users (id) on delete cascade,
  addressee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- One friendship per pair, whichever way it was asked.
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
alter table public.friendships enable row level security;

drop policy if exists "See your own friendships" on public.friendships;
create policy "See your own friendships" on public.friendships
  for select to authenticated using ((select auth.uid()) in (requester, addressee));
drop policy if exists "Send a friend request" on public.friendships;
create policy "Send a friend request" on public.friendships
  for insert to authenticated with check ((select auth.uid()) = requester and status = 'pending');
drop policy if exists "Accept a request sent to you" on public.friendships;
create policy "Accept a request sent to you" on public.friendships
  for update to authenticated using ((select auth.uid()) = addressee) with check ((select auth.uid()) = addressee and status = 'accepted');
drop policy if exists "Remove a friend or request" on public.friendships;
create policy "Remove a friend or request" on public.friendships
  for delete to authenticated using ((select auth.uid()) in (requester, addressee));
grant select, insert, update, delete on public.friendships to authenticated;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted' and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- Friends can see each other's libraries (ratings, what you're watching, Top 10).
drop policy if exists "You can see your own library" on public.libraries;
drop policy if exists "You and your friends can see your library" on public.libraries;
create policy "You and your friends can see your library" on public.libraries
  for select to authenticated using ((select auth.uid()) = user_id or public.are_friends((select auth.uid()), user_id));

-- Activity: "rated The Bear", "finished Severance". Seen by you and your friends.
create table if not exists public.activity (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('rated', 'watched', 'finished', 'started', 'top10')),
  title_id text not null check (char_length(title_id) <= 40),
  title text not null default '' check (char_length(title) <= 200),
  rating smallint check (rating between 1 and 10),
  created_at timestamptz not null default now()
);
create index if not exists activity_by_user on public.activity (user_id, created_at desc);
alter table public.activity enable row level security;

drop policy if exists "You and your friends can see your activity" on public.activity;
create policy "You and your friends can see your activity" on public.activity
  for select to authenticated using ((select auth.uid()) = user_id or public.are_friends((select auth.uid()), user_id));
drop policy if exists "Post your own activity" on public.activity;
create policy "Post your own activity" on public.activity
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Delete your own activity" on public.activity;
create policy "Delete your own activity" on public.activity
  for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, delete on public.activity to authenticated;

-- Invite links: a private code per person. Opening someone's link makes you friends right away.
create table if not exists public.invites (
  code text primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.invites enable row level security; -- no direct access; only through the functions below

create or replace function public.my_invite_code() returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select code into c from public.invites where user_id = auth.uid();
  if c is null then
    insert into public.invites (user_id) values (auth.uid()) returning code into c;
  end if;
  return c;
end $$;
grant execute on function public.my_invite_code() to authenticated;

-- Who sent this invite (so the invite screen can say "Chris invited you"), even before signing in.
create or replace function public.invite_info(invite_code text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(p.name, ''), 'A friend')
  from public.invites i join public.profiles p on p.id = i.user_id
  where i.code = invite_code;
$$;
grant execute on function public.invite_info(text) to anon, authenticated;

create or replace function public.accept_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare owner uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  select user_id into owner from public.invites where code = invite_code;
  if owner is null then raise exception 'Invite not found'; end if;
  if owner = me then return owner; end if;
  delete from public.friendships
    where (requester = me and addressee = owner) or (requester = owner and addressee = me);
  insert into public.friendships (requester, addressee, status) values (owner, me, 'accepted');
  return owner;
end $$;
grant execute on function public.accept_invite(text) to authenticated;

-- Fix (Dec 3): invites still work if the sender has no profile row yet; backfill missing profiles.
create or replace function public.invite_info(invite_code text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(p.name, ''), 'A friend')
  from public.invites i left join public.profiles p on p.id = i.user_id
  where i.code = invite_code;
$$;
grant execute on function public.invite_info(text) to anon, authenticated;
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;
