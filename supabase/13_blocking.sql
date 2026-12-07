-- Still Watching?: block someone. Run once in Supabase → SQL Editor (after 02, 04, 07 and 10). Safe to run again.
-- Blocking removes the friendship, stops new requests and invite links between you, and stops
-- one-on-one messages. Only you can see who you've blocked.
create table if not exists public.blocks (
  blocker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
grant select, insert, delete on public.blocks to authenticated;
drop policy if exists "Your blocks" on public.blocks;
create policy "Your blocks" on public.blocks
  for select to authenticated using (blocker = (select auth.uid()));
drop policy if exists "Block someone" on public.blocks;
create policy "Block someone" on public.blocks
  for insert to authenticated with check (blocker = (select auth.uid()) and blocked <> blocker);
drop policy if exists "Unblock someone" on public.blocks;
create policy "Unblock someone" on public.blocks
  for delete to authenticated using (blocker = (select auth.uid()));

-- Has either person blocked the other?
create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;
grant execute on function public.is_blocked(uuid, uuid) to authenticated;

-- No friend requests between blocked people.
drop policy if exists "No requests when blocked" on public.friendships;
create policy "No requests when blocked" on public.friendships
  as restrictive for insert to authenticated
  with check (not public.is_blocked(requester, addressee));

-- No invite-link friendships either.
create or replace function public.accept_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare owner uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  select user_id into owner from public.invites where code = invite_code;
  if owner is null then raise exception 'Invite not found'; end if;
  if owner = me then return owner; end if;
  if public.is_blocked(owner, me) then raise exception 'Invite not found'; end if;
  delete from public.friendships
    where (requester = me and addressee = owner) or (requester = owner and addressee = me);
  insert into public.friendships (requester, addressee, status) values (owner, me, 'accepted');
  return owner;
end $$;
grant execute on function public.accept_invite(text) to authenticated;

-- No one-on-one messages between blocked people. (In group chats, the app hides their messages for you.)
drop policy if exists "No direct messages when blocked" on public.messages;
create policy "No direct messages when blocked" on public.messages
  as restrictive for insert to authenticated
  with check (
    not exists (
      select 1 from public.conversations c
      join public.conversation_members m on m.conversation_id = c.id
      where c.id = messages.conversation_id and c.is_direct and m.user_id <> messages.sender and public.is_blocked(messages.sender, m.user_id)
    )
  );

-- Blocked people don't show up when you search.
create or replace function public.search_people(q text)
returns table (id uuid, name text, username text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.username
  from public.profiles p
  where p.id <> auth.uid()
    and p.discoverable
    and not public.is_blocked(auth.uid(), p.id)
    and char_length(trim(q)) >= 2
    and (
      p.username like lower(ltrim(trim(q), '@')) || '%'
      or (p.name <> '' and p.name ilike '%' || replace(replace(trim(q), '%', ''), '_', '') || '%')
    )
  order by (p.username = lower(ltrim(trim(q), '@'))) desc nulls last, p.username nulls last, p.name
  limit 15;
$$;
grant execute on function public.search_people(text) to authenticated;
