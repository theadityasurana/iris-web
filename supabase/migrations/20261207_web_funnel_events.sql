-- Website funnel events (exit popup, free job lists page, upgrade page buttons).
-- Written only by the Cloudflare function /api/event with the service role; read by the
-- nextquark-dashboard (Marketing → Funnels). Additive: no other table is touched.
create table if not exists public.web_funnel_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event text not null,          -- exit_popup_shown, exit_popup_click, job_lists_view, job_sheet_open, upgrade_view, upgrade_cta_click, plans_view
  source text,                  -- where it happened: landing / upgrade / plans / popup-landing / sheet name …
  visitor_id text,              -- random id kept in the browser (localStorage), to count people
  user_id uuid,                 -- signed-in user, when there is one
  path text,
  device_type text,             -- mobile / desktop
  country text
);

create index if not exists web_funnel_events_event_time on public.web_funnel_events (event, created_at desc);

alter table public.web_funnel_events enable row level security;
-- No policies: only the service role (which bypasses RLS) reads and writes.
