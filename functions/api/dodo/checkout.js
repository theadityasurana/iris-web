import { creditsFor, db, dodo, json, regionOf, requireUser, validTopup } from '../../_lib/dodo.js';
import { createRazorpayCheckout, providerFor } from '../../_lib/razorpay.js';

/**
 * GET returns the buyer's pricing region. POST starts a checkout: Razorpay for new buyers in
 * India (it returns Razorpay Checkout options instead of a URL), Dodo for everyone else,
 * including every Indian buyer who has paid through Dodo before.
 */
export async function onRequestGet({ request }) {
  return json({ region: regionOf(request) });
}

export async function onRequestPost({ request, env, waitUntil }) {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Please sign in again.' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  const { plan, period } = body || {};
  // TEMPORARY: the ₹10 test plan (Trial at ₹10, Razorpay only, open to everyone). Remove when done.
  const test = body?.test === true;
  if (test && (plan !== 'trial' || period !== 'biweekly')) return json({ error: 'Unknown plan.' }, 400);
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

  // Tag the purchase with the A/B group (if any) so revenue can be split by group.
  const [exp, provider] = await Promise.all([
    db(env, `web_experiment_assignments?user_id=eq.${user.id}&select=variant,run&limit=1`)
      .then(r => (r.ok ? r.json() : [])).then(rows => rows[0] || null).catch(() => null),
    test ? 'razorpay' : providerFor(env, region, user.id),
  ]);
  const trackStart = () => {
    // Funnel: they're being sent to the payment page (dashboard Marketing → Website funnels,
    // Sales & Outreach → Checkout). Recorded without holding up the response.
    const track = db(env, 'web_funnel_events', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        event: 'checkout_start', user_id: user.id, path: '/app/plans', country: request.cf?.country || null,
        source: test ? 'test10' : plan === 'lifetime' ? 'lifetime' : plan === 'topup' ? `topup:${extraMeta.credits}` : `${plan}/${period}`,
      }),
    }).catch(() => {});
    if (waitUntil) waitUntil(track);
  };

  if (provider === 'razorpay') {
    try {
      const origin = new URL(request.url).origin;
      const out = await createRazorpayCheckout(env, { user, plan, period, credits: Number(body?.credits), promo, exp, origin, test });
      // No trackStart here: the Iris checkout page logged checkout_start when it opened.
      return json({ provider: 'razorpay', ...out });
    } catch (e) {
      console.error('razorpay checkout failed', e?.message || e);
      return json({ error: 'Could not start checkout. Please try again.' }, 502);
    }
  }

  if (!productId) return json({ error: 'This plan is not available yet.' }, 503);
  const origin = new URL(request.url).origin;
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
  if (url) trackStart();
  return url ? json({ provider: 'dodo', url, sessionId: sessionId || null }) : json({ error: 'Could not start checkout. Please try again.' }, 502);
}
