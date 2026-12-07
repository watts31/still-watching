-- Still Watching?: let people delete their own account from Settings (both app stores require it).
-- Run once in Supabase → SQL Editor. Safe to run again.
-- Deleting the sign-in removes everything tied to it: profile, library, friendships, chats they
-- started, messages, lists, picks, recommendations (every table cascades on delete).
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
