-- Additive only. Edited from the nextquark dashboard (service role); clients can't read these.

-- How many free applications the "pay after first application" group (and "everyone pays")
-- gets before the paywall. Africa keeps its own fixed rule. Earned credits still add on top.
alter table public.web_experiments
  add column if not exists free_applications integer not null default 3
  check (free_applications between 1 and 10);

-- Global on/off switches.
--   email_auto_forward: off = no inbound email is auto-forwarded to anyone's personal inbox,
--                       whatever they set in their inbox settings (read by the resend-inbound
--                       edge function; a missing row or a read error means "on", as before).
--   app_store_buttons:  off = the website hides every App Store / Google Play button.
create table if not exists public.site_switches (
  key text primary key,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.site_switches enable row level security;
revoke all on public.site_switches from anon, authenticated;
insert into public.site_switches (key) values ('email_auto_forward'), ('app_store_buttons') on conflict (key) do nothing;
