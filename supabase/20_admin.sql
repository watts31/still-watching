-- Still Watching?: Admin. Run once in Supabase → SQL Editor. Safe to run again.
-- Gives the owner an in-app admin screen: see everyone using the app, who invited them, reports,
-- and switch Premium on/off or suspend an account. Admins can NOT read anyone's messages,
-- thoughts or libraries; the functions below only return account-level info and counts.

-- Who's an admin. Only changeable here in the SQL editor (no app access at all).
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security; -- no policies: invisible to the app

insert into public.admins (user_id)
  select id from auth.users where lower(email) = 'christopherwatts31@gmail.com'
  on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

-- Per-account switches (Premium now; more later). You can read your own; only admins change them.
create table if not exists public.account_flags (
  user_id uuid primary key references auth.users (id) on delete cascade,
  premium boolean not null default false,
  premium_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.account_flags enable row level security;
drop policy if exists "See your own flags" on public.account_flags;
create policy "See your own flags" on public.account_flags
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.account_flags to authenticated;

-- Who invited whom (recorded from now on; older accounts are filled in from their first friend).
create table if not exists public.joins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  invited_by uuid references auth.users (id) on delete set null,
  at timestamptz not null default now()
);
alter table public.joins enable row level security; -- admin functions only

insert into public.joins (user_id, invited_by, at)
  select distinct on (f.addressee) f.addressee, f.requester, f.created_at
  from public.friendships f
  join auth.users u on u.id = f.addressee
  where f.status = 'accepted' and f.created_at < u.created_at + interval '1 day'
  order by f.addressee, f.created_at
  on conflict do nothing;

create or replace function public.accept_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare owner uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  select user_id into owner from public.invites where code = invite_code;
  if owner is null then raise exception 'Invite not found'; end if;
  if owner = me then return owner; end if;
  delete from public.friendships
    where (requester = me and addressee = owner) or (requester = owner and addressee = me);
  insert into public.friendships (requester, addressee, status) values (owner, me, 'accepted');
  insert into public.joins (user_id, invited_by) values (me, owner) on conflict do nothing;
  return owner;
end $$;
grant execute on function public.accept_invite(text) to authenticated;

-- Every admin action, kept forever.
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  target_id uuid references auth.users (id) on delete cascade,
  action text not null,
  detail text,
  at timestamptz not null default now()
);
alter table public.admin_log enable row level security; -- admin functions only

-- Everyone using the app (account-level info and counts only).
drop function if exists public.admin_users();
create or replace function public.admin_users()
returns table (
  id uuid, email text, name text, username text, provider text,
  joined timestamptz, last_sign_in timestamptz, last_active timestamptz,
  is_anonymous boolean, suspended boolean, premium boolean, premium_until timestamptz, is_admin boolean,
  friends int, titles int, ratings int, reports int, invited_by uuid, invited_by_name text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
  select
    u.id, u.email::text, coalesce(p.name, ''), p.username,
    coalesce(u.raw_app_meta_data ->> 'provider', case when u.is_anonymous then 'guest' else 'email' end),
    u.created_at, u.last_sign_in_at, greatest(l.updated_at, u.last_sign_in_at),
    coalesce(u.is_anonymous, false), coalesce(u.banned_until > now(), false),
    coalesce(fl.premium and (fl.premium_until is null or fl.premium_until > now()), false), fl.premium_until,
    exists (select 1 from public.admins a where a.user_id = u.id),
    (select count(*)::int from public.friendships f where f.status = 'accepted' and (f.requester = u.id or f.addressee = u.id)),
    coalesce(jsonb_array_length(l.data -> 'shows'), 0),
    (select count(*)::int from jsonb_object_keys(coalesce(l.data -> 'ratings', '{}'::jsonb))),
    (select count(*)::int from public.reports r where r.reported_user = u.id),
    j.invited_by, coalesce(nullif(ip.name, ''), ip.username)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.libraries l on l.user_id = u.id
  left join public.account_flags fl on fl.user_id = u.id
  left join public.joins j on j.user_id = u.id
  left join public.profiles ip on ip.id = j.invited_by
  order by u.created_at desc;
end $$;
grant execute on function public.admin_users() to authenticated;

-- Reports about one person (what was reported and why; never the content of private messages).
create or replace function public.admin_reports(target uuid)
returns table (what text, reason text, at timestamptz, reporter_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
  select r.what, r.reason, r.created_at, coalesce(nullif(p.name, ''), p.username, 'Someone')
  from public.reports r left join public.profiles p on p.id = r.reporter
  where r.reported_user = target order by r.created_at desc;
end $$;
grant execute on function public.admin_reports(uuid) to authenticated;

-- What admins have done to one person.
create or replace function public.admin_history(target uuid)
returns table (action text, detail text, at timestamptz, admin_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
  select g.action, g.detail, g.at, coalesce(nullif(p.name, ''), p.username, 'Admin')
  from public.admin_log g left join public.profiles p on p.id = g.admin_id
  where g.target_id = target order by g.at desc limit 50;
end $$;
grant execute on function public.admin_history(uuid) to authenticated;

-- Premium on (forever, or until a date) or off.
create or replace function public.admin_set_premium(target uuid, turn_on boolean, until timestamptz default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  insert into public.account_flags (user_id, premium, premium_until, updated_at)
    values (target, turn_on, case when turn_on then until end, now())
    on conflict (user_id) do update set premium = excluded.premium, premium_until = excluded.premium_until, updated_at = now();
  insert into public.admin_log (admin_id, target_id, action, detail)
    values (auth.uid(), target, case when turn_on then 'Premium on' else 'Premium off' end,
            case when turn_on and until is not null then 'until ' || to_char(until at time zone 'America/New_York', 'Mon DD, YYYY') end);
end $$;
grant execute on function public.admin_set_premium(uuid, boolean, timestamptz) to authenticated;

-- Suspend (can't sign in or stay signed in) or restore an account. Admins can't be suspended.
create or replace function public.admin_set_suspended(target uuid, suspend boolean, reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if suspend and exists (select 1 from public.admins where user_id = target) then raise exception 'Admins can''t be suspended'; end if;
  update auth.users set banned_until = case when suspend then 'infinity'::timestamptz else null end where id = target;
  if suspend then delete from auth.sessions where user_id = target; end if; -- signs them out now
  insert into public.admin_log (admin_id, target_id, action, detail)
    values (auth.uid(), target, case when suspend then 'Suspended' else 'Restored' end, nullif(left(reason, 300), ''));
end $$;
grant execute on function public.admin_set_suspended(uuid, boolean, text) to authenticated;
