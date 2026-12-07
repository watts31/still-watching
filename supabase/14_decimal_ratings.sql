-- Ratings like 4.2 stars (stored as 8.4 on the 1–10 scale) in friends' feeds.
-- Safe to run more than once. Existing whole-number ratings stay exactly the same.
alter table public.activity drop constraint if exists activity_rating_check;
alter table public.activity alter column rating type numeric(3,1);
alter table public.activity add constraint activity_rating_check check (rating between 1 and 10);
