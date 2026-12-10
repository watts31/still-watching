-- Still Watching?: ratings can go down to 0.1 stars (stored as 0.2). Run once in Supabase → SQL Editor. Safe to run again.
alter table public.activity drop constraint if exists activity_rating_check;
alter table public.activity add constraint activity_rating_check check (rating between 0.2 and 10);
