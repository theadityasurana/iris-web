/**
 * POST /api/event: one website funnel event (exit popup, free job lists page, upgrade page),
 * stored in web_funnel_events for the nextquark-dashboard (Marketing → Funnels).
 * Body: { event, source?, visitor_id?, user_id?, path?, device_type?, ref_code? }. Unknown events are
 * dropped. Always answers 204 so a tracking hiccup never shows up on the page.
 */
import { db } from '../_lib/dodo.js';

const EVENTS = new Set([
  'exit_popup_shown', 'exit_popup_click',
  'job_lists_view', 'job_sheet_open',
  'upgrade_view', 'upgrade_cta_click', 'plans_view',
  // Promo banner on the Plans page (dashboard → Settings → Switches). source = the banner's coupon code.
  'promo_banner_view', 'promo_code_copy', 'promo_banner_cta_click',
  // Razorpay buyers reaching the Iris checkout page (/app/checkout): the same step as reaching
  // Dodo's page, which the server logs itself in /api/dodo/checkout. source = plan/period.
  'checkout_start',
  // Unpaid checkout survey (Sales & Outreach → Checkout). source = too_expensive / not_sure / just_looking.
  'checkout_abandon_reason',
  // Earn page (/app/earn): entry clicks (source = sidebar / more-sheet / topbar), page views,
  // shares (source = whatsapp-invite / whatsapp-sheet:<sheet> / copy-link / copy-message / share-sheet),
  // and invite link opens on the landing page (ref_code = the code in /invite/CODE).
  // Earn intro popup for existing users (source = login-popup): earn_intro_shown; its button logs earn_nav_click.
  'earn_nav_click', 'earn_view', 'earn_share', 'ref_link_click', 'earn_intro_shown',
  // Installed web app (dashboard Marketing → Funnels). source = ios / android / desktop, or where the sheet showed.
  'pwa_prompt_shown', 'pwa_installed', 'pwa_open',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const done = () => new Response(null, { status: 204 });

export async function onRequestPost({ request, env }) {
  let b = {};
  try { b = await request.json(); } catch (_) { return done(); }
  if (!EVENTS.has(b.event)) return done();
  if (b.event === 'checkout_abandon_reason' && !['too_expensive', 'not_sure', 'just_looking'].includes(b.source)) return done();
  const row = {
    event: b.event,
    source: str(b.source, 80),
    visitor_id: str(b.visitor_id, 64),
    user_id: typeof b.user_id === 'string' && UUID.test(b.user_id) ? b.user_id : null,
    path: str(b.path, 200),
    device_type: b.device_type === 'mobile' || b.device_type === 'desktop' ? b.device_type : null,
    country: (request.cf && request.cf.country) || null,
    ref_code: typeof b.ref_code === 'string' && /^[A-Z0-9]{4,16}$/.test(b.ref_code.trim().toUpperCase()) ? b.ref_code.trim().toUpperCase() : null,
  };
  try {
    await db(env, 'web_funnel_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  } catch (_) { /* tracking must never break the page */ }
  return done();
}
