-- Who to notify, worked out inside the database from the sender's own sign-in.
-- Only returns devices for something the caller really just did, to people involved,
-- who turned that kind on, and who haven't blocked them (either way). Safe to run more than once.
create or replace function public.push_targets(p_kind text, p_id text default null, p_ids uuid[] default null, p_title text default null)
returns table (endpoint text, p256dh text, auth text, title text, body text, url text)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  who text;
  t text; b text; u text;
  targets uuid[] := '{}';
  conv uuid; cname text; direct boolean; mbody text; mspoiler boolean;
begin
  if me is null then return; end if;
  select coalesce(nullif(left(p.name, 40), ''), 'A friend') into who from public.profiles p where p.id = me;
  who := coalesce(who, 'A friend');

  if p_kind = 'request' and p_id is not null then
    select array_agg(f.addressee) into targets from public.friendships f
      where f.requester = me and f.addressee = p_id::uuid and f.status = 'pending';
    t := 'New friend request'; b := who || ' wants to be friends'; u := '#/friends';

  elsif p_kind = 'suggestion' and p_ids is not null then
    select array_agg(distinct r.to_user) into targets from public.recommendations r
      where r.id = any (p_ids[1:20]) and r.from_user = me;
    t := who || ' has a suggestion';
    b := case when p_title is not null then 'You should watch ' || left(p_title, 80) else 'Something for you to watch' end;
    u := '#/swap/' || me;

  elsif p_kind = 'message' and p_id is not null then
    select m.conversation_id, m.body, m.spoiler into conv, mbody, mspoiler from public.messages m
      where m.id = p_id::bigint and m.sender = me;
    if conv is not null then
      select array_agg(cm.user_id) into targets from public.conversation_members cm
        where cm.conversation_id = conv and cm.user_id <> me;
      select c.name, c.is_direct into cname, direct from public.conversations c where c.id = conv;
      t := case when not direct and cname is not null then who || ' · ' || left(cname, 40) else who end;
      b := case when mspoiler then 'Sent a message with a spoiler. Open to read' else left(mbody, 140) end;
      u := '#/chat/' || conv;
    end if;

  elsif p_kind = 'pick' and p_id is not null then
    if exists (select 1 from public.picks pk where pk.id = p_id::uuid and pk.created_by = me) then
      select array_agg(pm.user_id) into targets from public.pick_members pm
        where pm.pick_id = p_id::uuid and pm.user_id <> me;
    end if;
    t := who || ' started a Flick Pick'; b := 'Swipe to help pick what to watch'; u := '#/pick/' || p_id;
  end if;

  return query
    select s.endpoint, s.p256dh, s.auth, t, b, u
    from public.push_subscriptions s
    where s.user_id = any (coalesce(targets, '{}'))
      and s.user_id <> me
      and p_kind = any (s.kinds)
      and not public.is_blocked(me, s.user_id);
end $$;
revoke all on function public.push_targets(text, text, uuid[], text) from public;
grant execute on function public.push_targets(text, text, uuid[], text) to authenticated;
