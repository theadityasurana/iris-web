-- Promo banner on the website Plans page. Additive only.
-- Edited from the NextQuark dashboard (Settings → Switches → Plans page banner), stored in
-- site_switches.plans_banner: `enabled` shows/hides it, `value` holds the wording.
-- Off by default: turn it on once the coupon exists in the payment provider.

insert into public.site_switches (key, enabled, value) values (
  'plans_banner', false,
  '{"theme":"doom","eyebrow":"Doomsday special","title":"20% off every plan","body":"Use the coupon code at checkout. Works on Starter, Pro and Ultra.","code":"DOOMSDAY","cta_text":"","cta_url":""}'::jsonb
) on conflict (key) do nothing;

-- What the Plans page is told. Returns null when the banner is off; clients can't read the table itself.
create or replace function public.plans_banner()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.enabled then jsonb_build_object(
    'theme',    coalesce(nullif(s.value->>'theme', ''), 'doom'),
    'eyebrow',  coalesce(s.value->>'eyebrow', ''),
    'title',    coalesce(s.value->>'title', ''),
    'body',     coalesce(s.value->>'body', ''),
    'code',     coalesce(s.value->>'code', ''),
    'cta_text', coalesce(s.value->>'cta_text', ''),
    'cta_url',  coalesce(s.value->>'cta_url', '')
  ) end
  from public.site_switches s where s.key = 'plans_banner'
$$;

revoke all on function public.plans_banner() from public;
grant execute on function public.plans_banner() to anon, authenticated;
