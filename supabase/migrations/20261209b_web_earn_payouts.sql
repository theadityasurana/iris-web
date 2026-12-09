-- Earn payouts: a sharer asks for their balance from /app/earn, the team pays it from the
-- nextquark-dashboard (Share & Earn) and marks it paid. Additive and website-only; written and
-- read only with the service role (RLS on, no policies).
create table if not exists public.web_earn_payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amounts jsonb not null,                -- { "INR": 39960, "USD": 800 } in minor units
  payout jsonb not null,                 -- copy of the payout details at the time of the request
  status text not null default 'requested' check (status in ('requested', 'paid', 'rejected')),
  note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists web_earn_payout_requests_user on public.web_earn_payout_requests (user_id, created_at desc);
create index if not exists web_earn_payout_requests_open on public.web_earn_payout_requests (created_at) where status = 'requested';
alter table public.web_earn_payout_requests enable row level security;
