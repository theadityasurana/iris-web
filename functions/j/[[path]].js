/**
 * Shared job sheet links: /j/<sheet>/<CODE> records a click for that referral code
 * (web_funnel_events: sheet_link_click, source = sheet, ref_code = CODE) and sends the
 * person on to the Google Sheet. Link-preview bots (WhatsApp, Telegram…) are not counted.
 * Unknown sheets go to /job-lists/. Tracking never blocks the redirect.
 */
import { db } from '../_lib/dodo.js';
import { SHEETS } from '../_lib/sheets.js';

const BOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|skype|curl|wget|python|headless|lighthouse/i;

async function visitorId(request) {
  const raw = (request.headers.get('CF-Connecting-IP') || '') + '|' + (request.headers.get('User-Agent') || '');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return 'ip:' + Array.from(new Uint8Array(hash).slice(0, 8), b => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestGet({ request, env, params, waitUntil }) {
  const [sheetRaw, codeRaw] = Array.isArray(params.path) ? params.path : [params.path];
  const sheet = String(sheetRaw || '').toLowerCase();
  const target = SHEETS[sheet];
  if (!target) return Response.redirect(new URL('/job-lists/', request.url).toString(), 302);
  const code = String(codeRaw || '').trim().toUpperCase();
  const ua = request.headers.get('User-Agent') || '';
  if (!BOT.test(ua)) {
    const track = (async () => {
      const row = {
        event: 'sheet_link_click',
        source: sheet,
        ref_code: /^[A-Z0-9]{4,16}$/.test(code) ? code : null,
        visitor_id: await visitorId(request),
        path: new URL(request.url).pathname.slice(0, 200),
        device_type: /Android|iPhone|iPad|iPod/i.test(ua) ? 'mobile' : 'desktop',
        country: (request.cf && request.cf.country) || null,
      };
      await db(env, 'web_funnel_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    })().catch(() => {});
    waitUntil(track);
  }
  return new Response(null, { status: 302, headers: { Location: target, 'Cache-Control': 'no-store' } });
}
