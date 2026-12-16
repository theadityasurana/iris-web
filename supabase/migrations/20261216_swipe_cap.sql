-- Daily application limit for Iris Web.
-- When someone reaches the limit, apply/swipe is paused for a break and the web app
-- shows a "come back later" page. Everything is controlled from the NextQuark dashboard
-- (Settings → Switches → Daily application limit), stored in site_switches.

alter table public.site_switches add column if not exists value jsonb;

insert into public.site_switches (key, enabled, value) values (
  'swipe_cap', false,
  '{"applications_per_day":100,"swipes_per_day":0,"break_hours":8,"window_hours":24,"audience":"all","title":"You''ve run out of relevant jobs for now","body":"Check back in a few hours and Iris will have fresh, relevant roles ready for you."}'::jsonb
) on conflict (key) do nothing;

-- One row per person. Private: only the functions below (security definer) touch it.
create table if not exists public.swipe_cap_state (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  apps         integer not null default 0,
  swipes       integer not null default 0,
  window_start timestamptz,
  locked_until timestamptz
);
alter table public.swipe_cap_state enable row level security;
revoke all on public.swipe_cap_state from anon, authenticated;

-- What the web app is told. Never includes the time the break ends.
create or replace function public._swipe_cap_view(p_cfg jsonb, p_locked boolean)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'enabled', true,
    'locked', p_locked,
    'title', coalesce(nullif(p_cfg->>'title', ''), 'You''ve run out of relevant jobs for now'),
    'body',  coalesce(nullif(p_cfg->>'body', ''),  'Check back in a few hours and Iris will have fresh, relevant roles ready for you.')
  )
$$;

-- Does the limit apply to this person (audience: all | paid)?
create or replace function public._swipe_cap_applies(p_uid uuid, p_cfg jsonb)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when coalesce(p_cfg->>'audience', 'all') <> 'paid' then true else (
    exists (select 1 from public.profiles p where p.id = p_uid
             and public.has_paid_access(p.subscription_type, p.subscription_status, p.subscription_end_date))
    or exists (select 1 from public.web_subscriptions w where w.user_id = p_uid and w.status in ('active', 'on_hold'))
  ) end
$$;

-- Read only: is this person on a break right now?
create or replace function public.swipe_cap_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sw record;
  st record;
begin
  if uid is null then return jsonb_build_object('enabled', false, 'locked', false); end if;
  select enabled, value into sw from public.site_switches where key = 'swipe_cap';
  if not found or not sw.enabled or not public._swipe_cap_applies(uid, sw.value) then
    return jsonb_build_object('enabled', false, 'locked', false);
  end if;
  select locked_until into st from public.swipe_cap_state where user_id = uid;
  return public._swipe_cap_view(sw.value, coalesce(st.locked_until > now(), false));
end $$;

-- Count one action (p_kind: apply | skip | save) and start a break when a limit is reached.
create or replace function public.record_swipe(p_kind text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sw record;
  st public.swipe_cap_state%rowtype;
  cfg jsonb;
  cap_apps int;
  cap_swipes int;
  brk interval;
  win interval;
begin
  if uid is null then return jsonb_build_object('enabled', false, 'locked', false); end if;
  select enabled, value into sw from public.site_switches where key = 'swipe_cap';
  if not found or not sw.enabled then return jsonb_build_object('enabled', false, 'locked', false); end if;
  cfg := coalesce(sw.value, '{}'::jsonb);
  if not public._swipe_cap_applies(uid, cfg) then return jsonb_build_object('enabled', false, 'locked', false); end if;

  cap_apps   := coalesce(nullif(cfg->>'applications_per_day', '')::int, 100);
  cap_swipes := coalesce(nullif(cfg->>'swipes_per_day', '')::int, 0);
  brk := make_interval(hours => greatest(1, coalesce(nullif(cfg->>'break_hours', '')::int, 8)));
  win := make_interval(hours => greatest(1, coalesce(nullif(cfg->>'window_hours', '')::int, 24)));

  insert into public.swipe_cap_state (user_id) values (uid) on conflict do nothing;
  select * into st from public.swipe_cap_state where user_id = uid for update;

  -- Still on a break: count nothing.
  if st.locked_until is not null and st.locked_until > now() then
    return public._swipe_cap_view(cfg, true);
  end if;
  -- Break is over: a fresh count.
  if st.locked_until is not null then
    st.apps := 0; st.swipes := 0; st.window_start := null; st.locked_until := null;
  end if;
  -- Count window ran out without hitting the limit: start over.
  if st.window_start is null or now() - st.window_start > win then
    st.apps := 0; st.swipes := 0; st.window_start := now();
  end if;

  st.swipes := st.swipes + 1;
  if p_kind = 'apply' then st.apps := st.apps + 1; end if;
  if (cap_apps > 0 and st.apps >= cap_apps) or (cap_swipes > 0 and st.swipes >= cap_swipes) then
    st.locked_until := now() + brk;
  end if;

  update public.swipe_cap_state
     set apps = st.apps, swipes = st.swipes, window_start = st.window_start, locked_until = st.locked_until
   where user_id = uid;
  return public._swipe_cap_view(cfg, st.locked_until is not null);
end $$;

revoke all on function public._swipe_cap_view(jsonb, boolean), public._swipe_cap_applies(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.swipe_cap_status(), public.record_swipe(text) from public, anon;
grant execute on function public.swipe_cap_status(), public.record_swipe(text) to authenticated;
