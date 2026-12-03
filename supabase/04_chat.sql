-- Still Watching? chat: one-on-one and group chats with friends, live, with spoiler tags.
-- Run once in Supabase → SQL Editor (after 02_friends.sql). Safe to run again.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  name text check (name is null or char_length(name) between 1 and 60),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  is_direct boolean not null default false,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  -- Optional spoiler tag: which show/movie (and how far) this message is about.
  title_id text check (title_id is null or char_length(title_id) <= 40),
  season smallint,
  episode smallint,
  -- Blur for friends who haven't seen it yet (up to season/episode for shows; the movie itself for movies).
  spoiler boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_by_conversation on public.messages (conversation_id, created_at desc);
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create or replace function public.is_conversation_member(conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_members m where m.conversation_id = conv and m.user_id = auth.uid());
$$;
grant execute on function public.is_conversation_member(uuid) to authenticated;

-- Whoever starts a chat is in it.
create or replace function public.add_conversation_creator() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.conversation_members (conversation_id, user_id) values (new.id, new.created_by) on conflict do nothing;
  return new;
end $$;
drop trigger if exists conversations_creator on public.conversations;
create trigger conversations_creator after insert on public.conversations
  for each row execute function public.add_conversation_creator();

-- New message: bump the chat to the top of everyone's list.
create or replace function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
drop trigger if exists messages_touch on public.messages;
create trigger messages_touch after insert on public.messages
  for each row execute function public.touch_conversation();

drop policy if exists "Members see the chat" on public.conversations;
create policy "Members see the chat" on public.conversations
  for select to authenticated using (created_by = (select auth.uid()) or public.is_conversation_member(id));
drop policy if exists "Start a group chat" on public.conversations;
create policy "Start a group chat" on public.conversations
  for insert to authenticated with check (created_by = (select auth.uid()) and not is_direct);
drop policy if exists "Members rename a group chat" on public.conversations;
create policy "Members rename a group chat" on public.conversations
  for update to authenticated using (public.is_conversation_member(id) and not is_direct) with check (public.is_conversation_member(id) and not is_direct);
grant select, insert, update on public.conversations to authenticated;

drop policy if exists "Members see who's in the chat" on public.conversation_members;
create policy "Members see who's in the chat" on public.conversation_members
  for select to authenticated using (public.is_conversation_member(conversation_id));
drop policy if exists "Members add their friends to a group" on public.conversation_members;
create policy "Members add their friends to a group" on public.conversation_members
  for insert to authenticated with check (
    public.is_conversation_member(conversation_id)
    and public.are_friends((select auth.uid()), user_id)
    and not exists (select 1 from public.conversations c where c.id = conversation_id and c.is_direct)
  );
drop policy if exists "Mark your chat as read" on public.conversation_members;
create policy "Mark your chat as read" on public.conversation_members
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Leave a chat" on public.conversation_members;
create policy "Leave a chat" on public.conversation_members
  for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.conversation_members to authenticated;

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages" on public.messages
  for select to authenticated using (public.is_conversation_member(conversation_id));
drop policy if exists "Members send messages" on public.messages;
create policy "Members send messages" on public.messages
  for insert to authenticated with check (sender = (select auth.uid()) and public.is_conversation_member(conversation_id));
drop policy if exists "Delete your own messages" on public.messages;
create policy "Delete your own messages" on public.messages
  for delete to authenticated using (sender = (select auth.uid()));
grant select, insert, delete on public.messages to authenticated;

-- The one-on-one chat with a friend: reuse it if it exists, otherwise start it.
create or replace function public.direct_chat(friend uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); conv uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if not public.are_friends(me, friend) then raise exception 'Not friends'; end if;
  select c.id into conv from public.conversations c
    where c.is_direct
      and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = me)
      and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = friend)
    limit 1;
  if conv is null then
    insert into public.conversations (created_by, is_direct) values (me, true) returning id into conv;
    insert into public.conversation_members (conversation_id, user_id) values (conv, friend) on conflict do nothing;
  end if;
  return conv;
end $$;
grant execute on function public.direct_chat(uuid) to authenticated;

-- Live updates: new messages are pushed to the app as they're sent.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
