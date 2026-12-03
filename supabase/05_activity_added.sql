-- Still Watching?: "added to a list" activity, so friends who rated a title see when you save it.
-- Run once in Supabase → SQL Editor (after 02_friends.sql). Safe to run again.
alter table public.activity drop constraint if exists activity_kind_check;
alter table public.activity add constraint activity_kind_check
  check (kind in ('rated', 'watched', 'finished', 'started', 'top10', 'added'));
alter table public.activity add column if not exists list_name text check (list_name is null or char_length(list_name) <= 60);
