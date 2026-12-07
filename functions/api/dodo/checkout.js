import { creditsFor, db, dodo, json, regionOf, requireUser, validTopup } from '../../_lib/dodo.js';

/** GET returns the buyer's pricing region. POST starts a Dodo checkout. */
export async function onRequestGet({ request }) {
  return json({ region: regionOf(request) });
}

export async function onRequestPost({ request, env, waitUntil }) {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Please sign in again.' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  const { plan, period } = body || {};
  // Partner code saved from a link like /?code=ARJUN10. Validated by shape here; Dodo validates the rest.
  const promo = /^[A-Z0-9_-]{3,32}$/.test(String(body?.promo || '').toUpperCase()) ? String(body.promo).toUpperCase() : null;
  // Region comes from Cloudflare, not the browser, so the price can't be picked by the client.
  const region = regionOf(request);
  let productId, quantity = 1, extraMeta = {};
  if (plan === 'lifetime') {
    // Lifetime: ₹15,000 in India, $299 everywhere else (Africa included).
    const already = await db(env, `web_lifetime_members?user_id=eq.${user.id}&select=user_id`).then(r => (r.ok ? r.json() : [])).catch(() => []);
    if (already.length) return json({ error: 'You already have Lifetime access.' }, 409);
    productId = env[`DODO_PRODUCT_LIFETIME_${region === 'IN' ? 'IN' : 'INTL'}`];
  } else if (plan === 'topup') {
    // Pay-as-you-go credits: India only, 10 to 75 in steps of 5, ₹7.50 each (quantity of a ₹7.50 product).
    const credits = Number(body?.credits);
    if (region !== 'IN') return json({ error: 'Top-ups are available in India only.' }, 400);
    if (!validTopup(credits)) return json({ error: 'Pick between 10 and 75 credits.' }, 400);
    productId = env.DODO_PRODUCT_TOPUP_IN;
    quantity = credits;
    extraMeta = { credits: String(credits) };
  } else {
    if (!creditsFor(plan, period)) return json({ error: 'Unknown plan.' }, 400);
    productId = env[`DODO_PRODUCT_${plan}_${period}_${region}`.toUpperCase()];
  }
  if (!productId) return json({ error: 'This plan is not available yet.' }, 503);

  const origin = new URL(request.url).origin;
  // Tag the purchase with the A/B group (if any) so revenue can be split by group.
  const exp = await db(env, `web_experiment_assignments?user_id=eq.${user.id}&select=variant,run&limit=1`)
    .then(r => (r.ok ? r.json() : [])).then(rows => rows[0] || null).catch(() => null);
  const session = code => dodo(env, '/checkouts', {
    method: 'POST',
    body: JSON.stringify({
      product_cart: [{ product_id: productId, quantity }],
      customer: { email: user.email, name: user.user_metadata?.full_name || user.email },
      return_url: `${origin}/app/plans?checkout=done${plan === 'lifetime' || plan === 'topup' ? `&kind=${plan}` : ''}`,
      feature_flags: { allow_discount_code: true },
      ...(code ? { discount_code: code } : {}),
      metadata: { user_id: user.id, plan, period: plan === 'lifetime' || plan === 'topup' ? 'once' : period, region, ...extraMeta, source: 'iris-web', ...(code ? { promo_code: code } : {}), ...(exp ? { exp_paywall: `${exp.run}:${exp.variant}` } : {}) },
    }),
  });
  let res = await session(promo);
  // An expired or unknown code must never block a purchase: retry without it.
  if (!res.ok && promo) {
    console.warn('dodo checkout with promo failed, retrying without', promo, res.status, await res.text());
    res = await session(null);
  }
  if (!res.ok) {
    console.error('dodo checkout failed', res.status, await res.text());
    return json({ error: 'Could not start checkout. Please try again.' }, 502);
  }
  const { checkout_url: url, session_id: sessionId } = await res.json();
  // Funnel: they're being sent to the Dodo payment page (dashboard Marketing → Website funnels,
  // Sales & Outreach → Checkout). Recorded without holding up the redirect.
  if (url) {
    const track = db(env, 'web_funnel_events', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        event: 'checkout_start', user_id: user.id, path: '/app/plans', country: request.cf?.country || null,
        source: plan === 'lifetime' ? 'lifetime' : plan === 'topup' ? `topup:${extraMeta.credits}` : `${plan}/${period}`,
      }),
    }).catch(() => {});
    if (waitUntil) waitUntil(track);
  }
  return url ? json({ url, sessionId: sessionId || null }) : json({ error: 'Could not start checkout. Please try again.' }, 502);
}
