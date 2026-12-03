-- Still Watching? profile photos: private storage that only you and your friends can see, plus reports.
-- Run once in Supabase → SQL Editor (after 02_friends.sql). Safe to run again.

-- A private bucket (not public): photos are only reachable with short-lived links the app asks for.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 524288, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Each person's photo lives in a folder named after their user id: avatars/<user id>/avatar.jpg
drop policy if exists "You and your friends see your photo" on storage.objects;
create policy "You and your friends see your photo" on storage.objects
  for select to authenticated using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.are_friends((select auth.uid()), ((storage.foldername(name))[1])::uuid)
    )
  );
drop policy if exists "Upload your own photo" on storage.objects;
create policy "Upload your own photo" on storage.objects
  for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Replace your own photo" on storage.objects;
create policy "Replace your own photo" on storage.objects
  for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Remove your own photo" on storage.objects;
create policy "Remove your own photo" on storage.objects
  for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Reports: anyone signed in can report a photo; only you (in the Supabase dashboard) can read them.
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reported_user uuid not null references auth.users (id) on delete cascade,
  what text not null default 'photo' check (what in ('photo', 'name', 'bio', 'message', 'other')),
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists "Report something" on public.reports;
create policy "Report something" on public.reports
  for insert to authenticated with check (reporter = (select auth.uid()));
grant insert on public.reports to authenticated;
