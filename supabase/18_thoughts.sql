-- Still Watching?: Thoughts (notes and reviews). Run once in Supabase → SQL Editor. Safe to run again.
-- Your notes on a movie, show or episode. "Only me" notes are visible to you alone;
-- "Friends" notes are visible to your friends too. Kept apart from your library on purpose,
-- because friends can read your library.
create table if not exists public.thoughts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title_id text not null check (char_length(title_id) <= 40),
  ep text not null default '' check (char_length(ep) <= 20),
  title text not null default '' check (char_length(title) <= 200),
  body text not null check (char_length(body) between 1 and 2000),
  visibility text not null default 'me' check (visibility in ('me', 'friends')),
  spoiler boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, title_id, ep)
);
create index if not exists thoughts_shared on public.thoughts (title_id) where visibility = 'friends';
alter table public.thoughts enable row level security;
grant select, insert, update, delete on public.thoughts to authenticated;

drop policy if exists "Your thoughts, and friends' shared ones" on public.thoughts;
create policy "Your thoughts, and friends' shared ones" on public.thoughts
  for select to authenticated using (
    user_id = (select auth.uid())
    or (visibility = 'friends' and public.are_friends((select auth.uid()), user_id))
  );
drop policy if exists "Write your own thoughts" on public.thoughts;
create policy "Write your own thoughts" on public.thoughts
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Edit your own thoughts" on public.thoughts;
create policy "Edit your own thoughts" on public.thoughts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Delete your own thoughts" on public.thoughts;
create policy "Delete your own thoughts" on public.thoughts
  for delete to authenticated using (user_id = (select auth.uid()));
