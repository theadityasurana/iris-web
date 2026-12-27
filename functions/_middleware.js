/**
 * Sends www.irisjobs.live to irisjobs.live for SEO. The mobile app registers
 * www.irisjobs.live for universal and app links, and Apple does not follow
 * redirects for the association file, so those paths must keep answering on www.
 * API paths also stay: a webhook POST that gets a 301 is treated as a failed delivery.
 */
import { db } from './_lib/dodo.js';

const APP_LINK_PATHS = /^\/(\.well-known\/|job\/|post\/|invite\/|iris\/?$|download\/?$|api\/)/;

/** Short legal links (privacy.nextquark.in, terms.nextquark.in) go to the legal pages. */
const LEGAL_HOSTS = {
  'privacy.nextquark.in': 'https://irisjobs.live/privacy/',
  'terms.nextquark.in': 'https://irisjobs.live/terms/',
};

export function canonicalRedirect(requestUrl) {
  const url = new URL(requestUrl);
  if (LEGAL_HOSTS[url.hostname]) return LEGAL_HOSTS[url.hostname];
  if (url.hostname !== 'www.irisjobs.live' || APP_LINK_PATHS.test(url.pathname)) return null;
  url.hostname = 'irisjobs.live';
  return url.toString();
}

/**
 * "App Store / Google Play buttons" switch (nextquark dashboard → Settings → Switches,
 * site_switches.app_store_buttons). When it is off, every HTML page — the static pages and
 * the web app alike — gets a style that hides all store links and badges. Read at most once
 * a minute per worker; if it can't be read the buttons stay as they are.
 */
const HIDE_STORES_CSS = '<style id="iris-no-stores">a[href*="apps.apple.com"],a[href*="play.google.com"],.store-badge,.get-app,.auth-stores,#actions{display:none!important}'
  // With no store badges beside it, the hero's web button becomes the one solid primary CTA.
  + '#web-cta.pill{background:var(--ink);color:#fffdf9;min-width:220px;box-shadow:inset 0 -2px 0 #d9a441,0 1px 2px rgba(0,0,0,.2),0 10px 22px rgba(35,32,27,.2)}'
  + '#web-cta svg{width:18px;height:18px}</style>'
  // Tells the homepage script not to point the nav button back at a store.
  + '<script>window.IRIS_NO_STORES=true</script>';
const ARROW_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const SIGN_UP = 'https://irisjobs.live/app/sign-up';
const TRY_FREE = 'Try for free ' + ARROW_SVG;
/**
 * Inbox sending switches (site_switches.web_inbox_reply / web_inbox_compose). Off = the web app
 * hides the "Send reply" box / the Compose button /
 * the Forward button (web_inbox_forward). Passed to the page as window.IRIS_SWITCHES.
 */
const PAGE_SWITCHES = ['web_inbox_reply', 'web_inbox_compose', 'web_inbox_forward'];
/** Unlike the others, off until switched on: blurs the web Inbox for free users with an upgrade button. */
const OPT_IN_SWITCHES = ['web_inbox_lock'];

// All switches, read at most once a minute per worker. A missing row or a failed read means on.
// A page must NEVER wait on the database: when Supabase is slow (heavy traffic), visitors would
// otherwise queue behind this read on every page. So: the read has a short timeout, the last
// good answer is served while a new one loads in the background, and only the very first
// request of a cold worker waits (briefly) at all.
let switchCache = { map: {}, at: 0, inflight: null };
const SWITCH_TTL_MS = 60_000;
const SWITCH_TIMEOUT_MS = 1500;
const FIRST_LOAD_WAIT_MS = 600;

function refreshSwitches(env) {
  if (switchCache.inflight) return switchCache.inflight;
  switchCache.inflight = (async () => {
    try {
      const res = await db(env, 'site_switches?select=key,enabled', { signal: AbortSignal.timeout(SWITCH_TIMEOUT_MS) });
      if (res.ok) {
        const map = {};
        for (const r of await res.json()) map[r.key] = r.enabled !== false;
        switchCache = { ...switchCache, map };
      }
    } catch { /* keep the last answer */ }
    finally { switchCache = { ...switchCache, at: Date.now(), inflight: null }; }
  })();
  return switchCache.inflight;
}

async function switches(env, ctx) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return switchCache.map;
  if (Date.now() - switchCache.at < SWITCH_TTL_MS) return switchCache.map;
  const refresh = refreshSwitches(env);
  if (switchCache.at === 0) {
    await Promise.race([refresh, new Promise((r) => setTimeout(r, FIRST_LOAD_WAIT_MS))]);
    // Still no answer: serve the defaults to everyone else right now (the read finishes in the background).
    if (switchCache.at === 0) switchCache = { ...switchCache, at: Date.now() - SWITCH_TTL_MS + 5_000 };
  }
  if (ctx && ctx.waitUntil) ctx.waitUntil(refresh);
  return switchCache.map;
}

export async function onRequest(context) {
  const target = canonicalRedirect(context.request.url);
  if (target) return Response.redirect(target, 301);
  const res = await context.next();
  if (context.request.method !== 'GET' || !(res.headers.get('content-type') || '').includes('text/html')) return res;
  const map = await switches(context.env, context);
  const storesOn = map.app_store_buttons !== false;
  const pageFlags = Object.fromEntries([
    ...PAGE_SWITCHES.map(k => [k, map[k] !== false]),
    ...OPT_IN_SWITCHES.map(k => [k, map[k] === true]),
  ]);
  const pageScript = `<script>window.IRIS_SWITCHES=${JSON.stringify(pageFlags)}</script>`;
  const rw = new HTMLRewriter()
    .on('head', { element(el) { el.append(storesOn ? pageScript : pageScript + HIDE_STORES_CSS, { html: true }); } });
  if (!storesOn) {
    rw.on('#web-cta', { element(el) { el.setInnerContent(TRY_FREE, { html: true }); } })
      .on('#nav-cta', { element(el) { el.setAttribute('href', SIGN_UP); el.setInnerContent(TRY_FREE, { html: true }); } });
  }
  return rw.transform(res);
}
