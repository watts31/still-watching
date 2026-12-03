-- Still Watching? accounts: profiles + your saved library.
-- Run once in Supabase → SQL Editor. Safe to run again (it skips what already exists).

-- Profiles: your display name (friends will find you by it later).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "Signed-in people can see profiles" on public.profiles;
create policy "Signed-in people can see profiles" on public.profiles
  for select to authenticated using (true);
drop policy if exists "You can create your own profile" on public.profiles;
create policy "You can create your own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "You can edit your own profile" on public.profiles;
create policy "You can edit your own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
grant select, insert, update on public.profiles to authenticated;

-- Your library (shows, episodes watched, ratings, lists, Top 10), saved as one document.
create table if not exists public.libraries (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 5000000),
  updated_at timestamptz not null default now()
);
alter table public.libraries enable row level security;

drop policy if exists "You can see your own library" on public.libraries;
create policy "You can see your own library" on public.libraries
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "You can save your own library" on public.libraries;
create policy "You can save your own library" on public.libraries
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "You can update your own library" on public.libraries;
create policy "You can update your own library" on public.libraries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.libraries to authenticated;

-- The server stamps the time of every save.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists libraries_touch on public.libraries;
create trigger libraries_touch before insert or update on public.libraries
  for each row execute function public.touch_updated_at();

-- Every new account gets a profile automatically.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
