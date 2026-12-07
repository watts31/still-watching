-- Rewatches in friends' feeds: "Ryan rewatched Severance ★4.2 → ★4.7". Safe to run more than once.
alter table public.activity add column if not exists prev_rating numeric(3,1) check (prev_rating between 1 and 10);
alter table public.activity drop constraint if exists activity_kind_check;
alter table public.activity add constraint activity_kind_check
  check (kind in ('rated', 'watched', 'finished', 'started', 'top10', 'added', 'rewatched'));
