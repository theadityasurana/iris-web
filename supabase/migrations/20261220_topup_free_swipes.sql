-- Website top-ups add credits to profiles.applications_remaining and leave the
-- buyer on the free plan. Free users spend daily_swipes_remaining, so a top-up
-- never showed up and could not be used. Keep the free-swipe counter in step
-- with a top-up, and let consume_free_swipe spend leftover top-up credits.

create or replace function public.grant_web_period_credits(p_user_id uuid, p_subscription_id text, p_period_end timestamptz, p_amount integer)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  inserted integer;
  v_type text;
  v_status text;
  v_end timestamptz;
begin
  if p_amount is null or p_amount <= 0 then return false; end if;
  insert into public.web_credit_grants (dodo_subscription_id, period_end, user_id, amount)
  values (p_subscription_id, p_period_end, p_user_id, p_amount)
  on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return false; end if;

  select subscription_type, subscription_status, subscription_end_date
    into v_type, v_status, v_end
    from public.profiles
   where id = p_user_id
   for update;

  update public.profiles
     set applications_remaining = coalesce(applications_remaining, 0) + p_amount,
         daily_swipes_remaining = case
           when p_period_end = timestamptz '1970-01-01 00:00:00+00'
            and not public.has_paid_access(v_type, v_status, v_end)
           then coalesce(daily_swipes_remaining, 0) + p_amount
           else daily_swipes_remaining
         end,
         updated_at = now()
   where id = p_user_id;
  return true;
end;
$function$;
revoke all on function public.grant_web_period_credits(uuid, text, timestamptz, integer) from public, anon, authenticated;

create or replace function public.has_web_topup()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
      from public.web_credit_grants g
     where g.user_id = auth.uid()
       and g.period_end = timestamptz '1970-01-01 00:00:00+00'
  );
$function$;
revoke all on function public.has_web_topup() from public, anon;
grant execute on function public.has_web_topup() to authenticated;

create or replace function public.consume_free_swipe()
returns table(remaining integer, reset_at timestamp with time zone)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  c_limit integer := rc_int('limits', 'free_swipes_per_cycle', 10);
  c_days  integer := greatest(1, rc_int('limits', 'free_cycle_days', 30));
  v_remaining integer;
  v_wallet integer;
  v_reset timestamptz;
  v_type text;
  v_status text;
  v_end timestamptz;
  v_topup boolean;
begin
  if auth.uid() is null then
    return query select -1, null::timestamptz;
    return;
  end if;

  select coalesce(p.daily_swipes_remaining, p.applications_remaining, c_limit),
         coalesce(p.applications_remaining, 0),
         p.daily_swipes_reset_at,
         p.subscription_type,
         p.subscription_status,
         p.subscription_end_date
    into v_remaining, v_wallet, v_reset, v_type, v_status, v_end
    from profiles p
   where p.id = auth.uid()
   for update;

  if not found then
    return query select -1, null::timestamptz;
    return;
  end if;

  if v_reset is not null and v_reset <= now() then
    v_remaining := c_limit;
    v_reset := null;
  end if;

  v_topup := exists (
    select 1 from public.web_credit_grants g
     where g.user_id = auth.uid()
       and g.period_end = timestamptz '1970-01-01 00:00:00+00'
  );

  -- Top-up credits can sit on the wallet while the free-cycle counter is empty.
  if v_remaining <= 0
     and v_topup
     and v_wallet > 0
     and not public.has_paid_access(v_type, v_status, v_end) then
    v_wallet := v_wallet - 1;
    update profiles
       set applications_remaining = v_wallet,
           daily_swipes_remaining = v_wallet,
           updated_at = now()
     where id = auth.uid();
    return query select v_wallet, v_reset;
    return;
  end if;

  if v_remaining <= 0 then
    return query select -1, v_reset;
    return;
  end if;

  v_remaining := v_remaining - 1;
  v_reset := coalesce(v_reset, now() + make_interval(days => c_days));

  update profiles
     set daily_swipes_remaining = v_remaining,
         daily_swipes_reset_at = v_reset,
         applications_remaining = case
           when v_topup and coalesce(applications_remaining, 0) > v_remaining + 1
             then applications_remaining - 1
           else v_remaining
         end,
         updated_at = now()
   where id = auth.uid();

  return query select v_remaining, v_reset;
end;
$function$;

-- Buyers who already paid for a top-up and still have wallet credits the site cannot see.
update public.profiles p
   set daily_swipes_remaining = greatest(coalesce(p.daily_swipes_remaining, 0), coalesce(p.applications_remaining, 0)),
       updated_at = now()
 where not public.has_paid_access(p.subscription_type, p.subscription_status, p.subscription_end_date)
   and coalesce(p.applications_remaining, 0) > coalesce(p.daily_swipes_remaining, 0)
   and exists (
     select 1 from public.web_credit_grants g
      where g.user_id = p.id
        and g.period_end = timestamptz '1970-01-01 00:00:00+00'
   );
