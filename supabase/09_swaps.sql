-- Still Watching?: Swap Lists — shows and movies friends recommend to each other.
-- Run once in Supabase → SQL Editor (after 02_friends.sql). Safe to run again.
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  title_id text not null check (char_length(title_id) <= 40),
  note text check (note is null or char_length(note) <= 140),
  created_at timestamptz not null default now(),
  unique (from_user, to_user, title_id)
);
create index if not exists recommendations_to_idx on public.recommendations (to_user);
create index if not exists recommendations_from_idx on public.recommendations (from_user);
alter table public.recommendations enable row level security;
grant select, insert, update, delete on public.recommendations to authenticated;

-- Only the two people involved can see a recommendation.
drop policy if exists "See recommendations you sent or got" on public.recommendations;
create policy "See recommendations you sent or got" on public.recommendations
  for select to authenticated using ((select auth.uid()) in (from_user, to_user));

-- You can only recommend to friends, as yourself.
drop policy if exists "Recommend to a friend" on public.recommendations;
create policy "Recommend to a friend" on public.recommendations
  for insert to authenticated with check (from_user = (select auth.uid()) and public.are_friends(from_user, to_user));

-- The sender can take it back; the receiver can clear it.
drop policy if exists "Remove a recommendation" on public.recommendations;
create policy "Remove a recommendation" on public.recommendations
  for delete to authenticated using ((select auth.uid()) in (from_user, to_user));

-- The sender can edit their note.
drop policy if exists "Edit your note" on public.recommendations;
create policy "Edit your note" on public.recommendations
  for update to authenticated using (from_user = (select auth.uid())) with check (from_user = (select auth.uid()));
