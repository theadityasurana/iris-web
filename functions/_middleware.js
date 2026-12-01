/**
 * Sends www.irisjobs.live to irisjobs.live for SEO. The mobile app registers
 * www.irisjobs.live for universal and app links, and Apple does not follow
 * redirects for the association file, so those paths must keep answering on www.
 */
import { db } from './_lib/dodo.js';

const APP_LINK_PATHS = /^\/(\.well-known\/|job\/|post\/|invite\/|iris\/?$|download\/?$)/;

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
let storeFlag = { on: true, at: 0 };

async function storeButtonsOn(env) {
  if (Date.now() - storeFlag.at < 60_000 || !env.SUPABASE_SERVICE_ROLE_KEY) return storeFlag.on;
  try {
    const res = await db(env, 'site_switches?key=eq.app_store_buttons&select=enabled');
    const row = res.ok ? (await res.json())[0] : null;
    storeFlag = { on: row ? row.enabled !== false : true, at: Date.now() };
  } catch {
    storeFlag = { ...storeFlag, at: Date.now() };
  }
  return storeFlag.on;
}

export async function onRequest(context) {
  const target = canonicalRedirect(context.request.url);
  if (target) return Response.redirect(target, 301);
  const res = await context.next();
  if (context.request.method !== 'GET' || !(res.headers.get('content-type') || '').includes('text/html')) return res;
  if (await storeButtonsOn(context.env)) return res;
  return new HTMLRewriter()
    .on('head', { element(el) { el.append(HIDE_STORES_CSS, { html: true }); } })
    .on('#web-cta', { element(el) { el.setInnerContent(TRY_FREE, { html: true }); } })
    .on('#nav-cta', { element(el) { el.setAttribute('href', SIGN_UP); el.setInnerContent(TRY_FREE, { html: true }); } })
    .transform(res);
}
