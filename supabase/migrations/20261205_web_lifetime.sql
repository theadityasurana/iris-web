-- Website-only Lifetime plan (Dodo one-time payment, or granted by hand).
-- Additive: a new table and a new function. Lifetime members get a very large balance in the
-- shared wallet (profiles.applications_remaining), so the app, the website and Iris auto-apply
-- all keep working without any change to how credits are spent.

create table if not exists public.web_lifetime_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  source text not null default 'dodo' check (source in ('dodo', 'granted')),
  dodo_payment_id text unique,
  region text,
  note text,
  granted_at timestamptz not null default now()
);
alter table public.web_lifetime_members enable row level security;

drop policy if exists "Members read their own lifetime row" on public.web_lifetime_members;
create policy "Members read their own lifetime row" on public.web_lifetime_members
  for select to authenticated using (auth.uid() = user_id);

-- Makes p_user_id a lifetime member once. Returns true if it granted now.
create or replace function public.grant_web_lifetime(p_user_id uuid, p_payment_id text, p_region text, p_source text default 'dodo', p_note text default null)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  inserted integer;
begin
  insert into public.web_lifetime_members (user_id, source, dodo_payment_id, region, note)
  values (p_user_id, coalesce(p_source, 'dodo'), p_payment_id, p_region, p_note)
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
