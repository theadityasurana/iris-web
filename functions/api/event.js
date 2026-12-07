/**
 * POST /api/event: one website funnel event (exit popup, free job lists page, upgrade page),
 * stored in web_funnel_events for the nextquark-dashboard (Marketing → Funnels).
 * Body: { event, source?, visitor_id?, user_id?, path?, device_type? }. Unknown events are
 * dropped. Always answers 204 so a tracking hiccup never shows up on the page.
 */
import { db } from '../_lib/dodo.js';

const EVENTS = new Set([
  'exit_popup_shown', 'exit_popup_click',
  'job_lists_view', 'job_sheet_open',
  'upgrade_view', 'upgrade_cta_click', 'plans_view',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const done = () => new Response(null, { status: 204 });

export async function onRequestPost({ request, env }) {
  let b = {};
  try { b = await request.json(); } catch (_) { return done(); }
  if (!EVENTS.has(b.event)) return done();
  const row = {
    event: b.event,
    source: str(b.source, 80),
    visitor_id: str(b.visitor_id, 64),
    user_id: typeof b.user_id === 'string' && UUID.test(b.user_id) ? b.user_id : null,
    path: str(b.path, 200),
    device_type: b.device_type === 'mobile' || b.device_type === 'desktop' ? b.device_type : null,
    country: (request.cf && request.cf.country) || null,
  };
  try {
    await db(env, 'web_funnel_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  } catch (_) { /* tracking must never break the page */ }
  return done();
}
