-- Website A/B results: a first plan purchase through Razorpay (India, from 10 Dec 2026) counts
-- as "paid" the same as a Dodo subscription.active. Only the `pay` step changes.
CREATE OR REPLACE FUNCTION public.web_experiment_results(p_experiment text)
 RETURNS TABLE(run text, variant text, users bigint, applied bigint, saw_paywall bigint, paid bigint, paid_after_first bigint, avg_hours_to_pay numeric, revenue jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with a as (
    select * from web_experiment_assignments where experiment = p_experiment
  ),
  apps as (
    select q.user_id, count(*) as n, min(q.created_at) as first_at
    from live_application_queue q join a on a.user_id = q.user_id
    where q.created_at >= a.assigned_at - interval '1 day'
    group by q.user_id
  ),
  purchases as (
    select e.user_id, e.received_at,
      (e.payload -> 'data' ->> 'recurring_pre_tax_amount')::numeric / 100 as amt,
      coalesce(e.payload -> 'data' ->> 'currency', '?') as cur
    from web_billing_events e join a on a.user_id = e.user_id
    where e.event_type = 'subscription.active' and e.received_at >= a.assigned_at
    union all
    select r.user_id, r.created_at, r.amount::numeric / 100, coalesce(r.currency, 'INR')
    from web_razorpay_payments r join a on a.user_id = r.user_id
    where r.kind = 'subscription' and r.charge_type = 'new'
      and r.status in ('captured', 'partially_refunded', 'refunded') and r.created_at >= a.assigned_at
  ),
  pay as (
    select distinct on (user_id) user_id, received_at, amt, cur
    from purchases order by user_id, received_at
  ),
  rv as (
    select a.run, a.variant, p.cur, round(sum(p.amt), 2) as total
    from a join pay p on p.user_id = a.user_id group by 1, 2, 3
  ),
  rvj as (
    select run, variant, jsonb_object_agg(cur, total) as r from rv group by 1, 2
  )
  select a.run, a.variant,
    count(*),
    count(ap.user_id),
    count(a.paywall_seen_at),
    count(p.user_id),
    count(p.user_id) filter (where ap.first_at is not null and ap.first_at < p.received_at),
    round(avg(extract(epoch from p.received_at - a.assigned_at) / 3600)::numeric, 1),
    coalesce(max(rvj.r::text)::jsonb, '{}'::jsonb)
  from a
  left join apps ap on ap.user_id = a.user_id
  left join pay p on p.user_id = a.user_id
  left join rvj on rvj.run = a.run and rvj.variant = a.variant
  group by a.run, a.variant
  order by a.run desc, a.variant;
$function$;
