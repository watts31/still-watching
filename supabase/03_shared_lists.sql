-- Still Watching? shared lists: lists you and friends all add to (like "Movie Night").
-- Run once in Supabase → SQL Editor (after 02_friends.sql). Safe to run again.

create table if not exists public.shared_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.shared_list_members (
  list_id uuid not null references public.shared_lists (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create table if not exists public.shared_list_items (
  list_id uuid not null references public.shared_lists (id) on delete cascade,
  title_id text not null check (char_length(title_id) <= 40),
  added_by uuid default auth.uid() references auth.users (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (list_id, title_id)
);
alter table public.shared_lists enable row level security;
alter table public.shared_list_members enable row level security;
alter table public.shared_list_items enable row level security;

create or replace function public.is_list_member(list uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shared_list_members m where m.list_id = list and m.user_id = auth.uid());
$$;
grant execute on function public.is_list_member(uuid) to authenticated;

-- The person who makes a list is its first member.
create or replace function public.add_list_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.shared_list_members (list_id, user_id) values (new.id, new.owner) on conflict do nothing;
  return new;
end $$;
drop trigger if exists shared_lists_owner on public.shared_lists;
create trigger shared_lists_owner after insert on public.shared_lists
  for each row execute function public.add_list_owner();

-- Lists: members see and rename; you create your own; only the owner deletes.
drop policy if exists "Members see the list" on public.shared_lists;
create policy "Members see the list" on public.shared_lists
  for select to authenticated using (owner = (select auth.uid()) or public.is_list_member(id));
drop policy if exists "Create a list" on public.shared_lists;
create policy "Create a list" on public.shared_lists
  for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "Members rename the list" on public.shared_lists;
create policy "Members rename the list" on public.shared_lists
  for update to authenticated using (public.is_list_member(id)) with check (public.is_list_member(id));
drop policy if exists "Owner deletes the list" on public.shared_lists;
create policy "Owner deletes the list" on public.shared_lists
  for delete to authenticated using (owner = (select auth.uid()));
grant select, insert, update, delete on public.shared_lists to authenticated;

-- Members: members see who's in; a member can add their friends; you can leave; the owner can remove anyone.
drop policy if exists "Members see members" on public.shared_list_members;
create policy "Members see members" on public.shared_list_members
  for select to authenticated using (public.is_list_member(list_id));
drop policy if exists "Members add their friends" on public.shared_list_members;
create policy "Members add their friends" on public.shared_list_members
  for insert to authenticated with check (public.is_list_member(list_id) and public.are_friends((select auth.uid()), user_id));
drop policy if exists "Leave, or owner removes" on public.shared_list_members;
create policy "Leave, or owner removes" on public.shared_list_members
  for delete to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.shared_lists l where l.id = list_id and l.owner = (select auth.uid()))
  );
grant select, insert, delete on public.shared_list_members to authenticated;

-- Items: any member adds or removes titles.
drop policy if exists "Members see items" on public.shared_list_items;
create policy "Members see items" on public.shared_list_items
  for select to authenticated using (public.is_list_member(list_id));
drop policy if exists "Members add items" on public.shared_list_items;
create policy "Members add items" on public.shared_list_items
  for insert to authenticated with check (public.is_list_member(list_id) and added_by = (select auth.uid()));
drop policy if exists "Members remove items" on public.shared_list_items;
create policy "Members remove items" on public.shared_list_items
  for delete to authenticated using (public.is_list_member(list_id));
grant select, insert, delete on public.shared_list_items to authenticated;
