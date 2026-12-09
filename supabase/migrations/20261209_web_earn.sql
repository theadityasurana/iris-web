-- "Earn money while applying" (website /app/earn). Additive and website-only:
-- one new table, and one new nullable column on the website-only web_funnel_events.
-- Nothing the mobile app reads is touched.

-- Which referral code a funnel event belongs to (invite link clicks, shared sheet clicks).
alter table public.web_funnel_events add column if not exists ref_code text;
create index if not exists web_funnel_events_ref_code on public.web_funnel_events (ref_code, event) where ref_code is not null;

-- One row per person who opened the Earn page: their answer to "laid off or student?",
-- their college, and where to send their 20%. Written and read only by the Cloudflare
-- function /api/earn with the service role (RLS on, no policies), so bank details never
-- go through the public API.
create table if not exists public.web_earn_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  segment text check (segment in ('laid_off', 'student', 'working', 'other')),
  college text check (length(college) <= 160),
  grad_year integer check (grad_year between 2000 and 2100),
  onboarded_at timestamptz,
  payout_method text check (payout_method in ('upi', 'bank_in', 'bank_us')),
  payee_name text check (length(payee_name) <= 120),
  upi_id text check (length(upi_id) <= 120),
  ifsc text check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  account_number text check (account_number ~ '^[0-9]{4,18}$'),
  routing_number text check (routing_number ~ '^[0-9]{9}$'),
  account_type text check (account_type in ('checking', 'savings')),
  bank_name text check (length(bank_name) <= 120),
  payout_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.web_earn_profiles enable row level security;
