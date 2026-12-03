-- Still Watching? Flick Pick: swipe together to decide what to watch.
-- Run once in Supabase → SQL Editor (after 02_friends.sql). Safe to run again.

create table if not exists public.picks (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- What we're picking: kind ('tv' | 'movie' | 'both'), genre name, etc.
  settings jsonb not null default '{}'::jsonb,
  -- The cards, in the same order for everyone (title ids like "movie-693134").
  deck text[] not null check (cardinality(deck) between 1 and 40),
  created_at timestamptz not null default now()
);
create table if not exists public.pick_members (
  pick_id uuid not null references public.picks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  done boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (pick_id, user_id)
);
create table if not exists public.pick_votes (
  pick_id uuid not null references public.picks (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title_id text not null check (char_length(title_id) <= 40),
  -- 2 = Flick it, 1 = Ice it (maybe), 0 = Nope
  vote smallint not null check (vote in (0, 1, 2)),
  created_at timestamptz not null default now(),
  primary key (pick_id, user_id, title_id)
);
alter table public.picks enable row level security;
alter table public.pick_members enable row level security;
alter table public.pick_votes enable row level security;

create or replace function public.is_pick_member(pick uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pick_members m where m.pick_id = pick and m.user_id = auth.uid());
$$;
grant execute on function public.is_pick_member(uuid) to authenticated;

create or replace function public.add_pick_creator() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.pick_members (pick_id, user_id) values (new.id, new.created_by) on conflict do nothing;
  return new;
end $$;
drop trigger if exists picks_creator on public.picks;
create trigger picks_creator after insert on public.picks
  for each row execute function public.add_pick_creator();

drop policy if exists "Members see the pick" on public.picks;
create policy "Members see the pick" on public.picks
  for select to authenticated using (created_by = (select auth.uid()) or public.is_pick_member(id));
drop policy if exists "Start a pick" on public.picks;
create policy "Start a pick" on public.picks
  for insert to authenticated with check (created_by = (select auth.uid()));
drop policy if exists "Creator deletes the pick" on public.picks;
create policy "Creator deletes the pick" on public.picks
  for delete to authenticated using (created_by = (select auth.uid()));
grant select, insert, delete on public.picks to authenticated;

drop policy if exists "Members see who's in" on public.pick_members;
create policy "Members see who's in" on public.pick_members
  for select to authenticated using (public.is_pick_member(pick_id));
drop policy if exists "Members invite friends" on public.pick_members;
create policy "Members invite friends" on public.pick_members
  for insert to authenticated with check (public.is_pick_member(pick_id) and public.are_friends((select auth.uid()), user_id));
drop policy if exists "Mark yourself done" on public.pick_members;
create policy "Mark yourself done" on public.pick_members
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Leave a pick" on public.pick_members;
create policy "Leave a pick" on public.pick_members
  for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.pick_members to authenticated;

drop policy if exists "Members see votes" on public.pick_votes;
create policy "Members see votes" on public.pick_votes
  for select to authenticated using (public.is_pick_member(pick_id));
drop policy if exists "Vote" on public.pick_votes;
create policy "Vote" on public.pick_votes
  for insert to authenticated with check (user_id = (select auth.uid()) and public.is_pick_member(pick_id));
drop policy if exists "Change your vote" on public.pick_votes;
create policy "Change your vote" on public.pick_votes
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Take back your vote" on public.pick_votes;
create policy "Take back your vote" on public.pick_votes
  for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.pick_votes to authenticated;

-- Live: votes and "done" show up for everyone as they happen (for instant matches).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pick_votes') then
    alter publication supabase_realtime add table public.pick_votes;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pick_members') then
    alter publication supabase_realtime add table public.pick_members;
  end if;
end $$;
