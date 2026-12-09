-- Website-only: Razorpay for buyers in India (from 10 Dec 2026). Anyone who already paid
-- through Dodo stays on Dodo. Additive only: new columns with defaults, new tables, and
-- grant_web_lifetime learns a 'razorpay' source. Nothing the mobile app reads changes.

-- Which processor runs a website subscription. Existing rows are Dodo.
alter table public.web_subscriptions add column if not exists provider text not null default 'dodo';
alter table public.web_subscriptions drop constraint if exists web_subscriptions_provider_check;
alter table public.web_subscriptions add constraint web_subscriptions_provider_check check (provider in ('dodo', 'razorpay'));
alter table public.web_subscriptions add column if not exists razorpay_subscription_id text;
alter table public.web_subscriptions add column if not exists razorpay_customer_id text;
alter table public.web_subscriptions add column if not exists razorpay_plan_id text;
-- What each cycle costs on Razorpay, in paise (after any partner discount), for MRR.
alter table public.web_subscriptions add column if not exists recurring_amount integer;
alter table public.web_subscriptions add column if not exists promo_code text;
create unique index if not exists web_subscriptions_razorpay_sub_idx on public.web_subscriptions (razorpay_subscription_id) where razorpay_subscription_id is not null;

-- Lifetime bought through Razorpay.
alter table public.web_lifetime_members add column if not exists razorpay_payment_id text unique;
alter table public.web_lifetime_members drop constraint if exists web_lifetime_members_source_check;
alter table public.web_lifetime_members add constraint web_lifetime_members_source_check check (source in ('dodo', 'granted', 'razorpay'));

create or replace function public.grant_web_lifetime(p_user_id uuid, p_payment_id text, p_region text, p_source text default 'dodo', p_note text default null)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  inserted integer;
  src text := coalesce(p_source, 'dodo');
begin
  insert into public.web_lifetime_members (user_id, source, dodo_payment_id, razorpay_payment_id, region, note)
  values (p_user_id, src,
          case when src = 'razorpay' then null else p_payment_id end,
          case when src = 'razorpay' then p_payment_id else null end,
          p_region, p_note)
  on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return false; end if;

  update public.profiles
     set applications_remaining = coalesce(applications_remaining, 0) + 100000,
         subscription_type = 'premium',
         subscription_plan = 'ultra',
         subscription_status = 'active',
         subscription_end_date = null,
         subscription_start_date = coalesce(subscription_start_date, now()),
         iris_enabled = true
   where id = p_user_id;
  return true;
end;
$function$;
revoke all on function public.grant_web_lifetime(uuid, text, text, text, text) from public, anon, authenticated;

-- Every Razorpay payment attempt from the website (captured, failed, refunded), written by
-- the webhook and by /api/razorpay/verify. The dashboard's revenue, checkout and partner
-- numbers read it. Amounts are in paise; fee includes Razorpay's GST on the fee.
create table if not exists public.web_razorpay_payments (
  payment_id text primary key,
  user_id uuid,
  status text not null,                 -- captured | authorized | failed | refunded | partially_refunded
  kind text not null,                   -- subscription | lifetime | topup
  plan text,
  period text,
  charge_type text,                     -- new | renewal (subscriptions)
  subscription_id text,
  order_id text,
  amount integer not null default 0,
  currency text not null default 'INR',
  fee integer,
  tax integer,
  amount_refunded integer not null default 0,
  promo_code text,
  discount_percent numeric,
  method text,
  email text,
  contact text,
  error text,
  exp_paywall text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists web_razorpay_payments_user_idx on public.web_razorpay_payments (user_id);
create index if not exists web_razorpay_payments_created_idx on public.web_razorpay_payments (created_at desc);
alter table public.web_razorpay_payments enable row level security;

-- Razorpay plan ids, one per (plan, period, price in paise). Created on first use, so a price
-- change or a partner discount just makes a new plan.
create table if not exists public.web_razorpay_plans (
  mode text not null,                   -- live | test (Razorpay keeps separate plans per mode)
  key text not null,                    -- e.g. pro_monthly_99900
  plan_id text not null,
  created_at timestamptz not null default now(),
  primary key (mode, key)
);
alter table public.web_razorpay_plans enable row level security;
