-- Still Watching? chats about one show or movie, plus "Finished" (archived) chats.
-- Run once in Supabase → SQL Editor (after 04_chat.sql). Safe to run again.

-- A chat can be about one title (e.g. "tv-95396"); one-on-one and group chats leave it empty.
alter table public.conversations add column if not exists title_id text
  check (title_id is null or char_length(title_id) <= 40);

-- Each person can tuck a chat away under "Finished" without affecting anyone else.
alter table public.conversation_members add column if not exists archived boolean not null default false;
