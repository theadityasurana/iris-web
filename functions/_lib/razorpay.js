/**
 * Razorpay for website buyers in India (from 10 Dec 2026). Dodo keeps everyone else, and
 * every Indian buyer who has ever paid through Dodo. Secrets: RAZORPAY_KEY_ID,
 * RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET (Cloudflare env). Without the keys every
 * buyer simply stays on Dodo.
 *
 * Trust: plan, period, credits and user always come from the notes WE put on the Razorpay
 * subscription or order (read back from Razorpay), never from the browser or payment notes.
 */
import { creditsFor, db, dodo, validTopup } from './dodo.js';
import { profileUpdate } from '../api/dodo/webhook.js';

const API = 'https://api.razorpay.com/v1';

/** India list prices in paise. Must match shared/lib/billing.ts (a test checks it). */
export const IN_PRICES = {
  starter: { monthly: 49900, quarterly: 119900 },
  pro: { monthly: 99900, quarterly: 239900 },
  ultra: { monthly: 219900, quarterly: 599900 },
  trial: { biweekly: 19900 },
};
export const LIFETIME_IN_PAISE = 1500000;
export const TOPUP_PAISE_PER_CREDIT = 750;

/** How each website period maps onto a Razorpay plan, and how many cycles a subscription runs. */
export const PERIODS = {
  monthly: { period: 'monthly', interval: 1, total_count: 60 },
  quarterly: { period: 'monthly', interval: 3, total_count: 20 },
  biweekly: { period: 'weekly', interval: 2, total_count: 130 },
};

const PLAN_NAMES = { starter: 'Starter', pro: 'Pro', ultra: 'Ultra', trial: 'Trial' };
const PERIOD_NAMES = { monthly: 'monthly', quarterly: 'quarterly', biweekly: 'every 14 days' };

export const razorpayConfigured = env => !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
export const razorpayMode = env => (String(env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') ? 'test' : 'live');

export function rzp(env, path, init = {}) {
  return fetch(API + path, {
    ...init,
    headers: { Authorization: `Basic ${btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`)}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
}

async function rzpJson(env, path, init) {
  const res = await rzp(env, path, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`razorpay ${path.split('?')[0]} ${res.status} ${body?.error?.description || ''}`.trim());
  return body;
}

const enc = new TextEncoder();
export async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checkout handler signature: subscriptions sign "payment|subscription", orders sign "order|payment". */
export async function checkoutSignatureOk(secret, { paymentId, subscriptionId, orderId, signature }) {
  if (!secret || !paymentId || !signature || (!subscriptionId && !orderId)) return false;
  const msg = subscriptionId ? `${paymentId}|${subscriptionId}` : `${orderId}|${paymentId}`;
  return safeEqual(await hmacHex(secret, msg), String(signature));
}

/** Webhook signature: hex HMAC-SHA256 of the raw body with the webhook secret. */
export async function webhookSignatureOk(secret, rawBody, signature) {
  if (!secret || !signature) return false;
  return safeEqual(await hmacHex(secret, rawBody), String(signature));
}

/**
 * Has this user ever paid through Dodo? Any Dodo subscription, Dodo Lifetime, or Dodo payment
 * event. If we can't tell (a read fails), they stay on Dodo: existing customers never move.
 */
export async function isDodoPayer(env, userId) {
  const reads = [
    `web_subscriptions?user_id=eq.${userId}&dodo_subscription_id=not.is.null&select=user_id&limit=1`,
    `web_lifetime_members?user_id=eq.${userId}&source=eq.dodo&select=user_id&limit=1`,
    `web_billing_events?user_id=eq.${userId}&event_type=in.(payment.succeeded,subscription.active,subscription.renewed)&select=webhook_id&limit=1`,
  ];
  try {
    const rows = await Promise.all(reads.map(async path => {
      const r = await db(env, path);
      if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status}`);
      return r.json();
    }));
    return rows.some(list => list.length > 0);
  } catch (e) {
    console.error('isDodoPayer failed, keeping Dodo', e?.message || e);
    return true;
  }
}

/** 'razorpay' for a new buyer in India (when Razorpay is set up), otherwise 'dodo'. */
export async function providerFor(env, region, userId) {
  if (region !== 'IN' || !razorpayConfigured(env)) return 'dodo';
  return (await isDodoPayer(env, userId)) ? 'dodo' : 'razorpay';
}

/**
 * Pure: the percentage a Dodo discount gives on Razorpay, or null if it shouldn't apply.
 * Only percentage codes mirror; codes limited to some cycles or products stay Dodo-only.
 */
export function mirrorPercent(d, { subscription = false, now = Date.now() } = {}) {
  if (!d || d.type !== 'percentage') return null;
  if (d.expires_at && Date.parse(d.expires_at) <= now) return null;
  if (d.starts_at && Date.parse(d.starts_at) > now) return null;
  if (d.usage_limit != null && (d.times_used ?? 0) >= d.usage_limit) return null;
  if (d.restricted_to?.length) return null;
  if (subscription && d.subscription_cycles != null) return null;
  const pct = Number(d.amount) / 100; // basis points
  return pct > 0 && pct < 100 ? pct : null;
}

/** Looks a partner code up in Dodo (codes are managed there only). Null if unknown or not mirrorable. */
export async function promoPercent(env, code, opts) {
  if (!code || !env.DODO_PAYMENTS_API_KEY) return null;
  try {
    const res = await dodo(env, `/discounts/code/${encodeURIComponent(code)}`);
    if (!res.ok) return null;
    return mirrorPercent(await res.json(), opts);
  } catch { return null; }
}

/** Pure: price after a percentage discount, rounded to whole rupees. */
export const discounted = (paise, pct) => (pct ? Math.round((paise * (100 - pct)) / 100 / 100) * 100 : paise);

/** The Razorpay plan for (plan, period, price), created the first time it's needed. */
export async function ensurePlan(env, plan, period, amount, nameOverride = null) {
  const mode = razorpayMode(env);
  const key = `${plan}_${period}_${amount}`;
  const hit = await db(env, `web_razorpay_plans?mode=eq.${mode}&key=eq.${key}&select=plan_id&limit=1`).then(r => (r.ok ? r.json() : [])).catch(() => []);
  if (hit[0]?.plan_id) return hit[0].plan_id;
  const p = PERIODS[period];
  const list = IN_PRICES[plan]?.[period];
  const created = await rzpJson(env, '/plans', {
    method: 'POST',
    body: JSON.stringify({
      period: p.period,
      interval: p.interval,
      item: {
        name: nameOverride || `Iris ${PLAN_NAMES[plan]} (${PERIOD_NAMES[period]})${amount !== list ? ` · ${Math.round(100 - (amount / list) * 100)}% off` : ''}`,
        amount,
        currency: 'INR',
        description: nameOverride ? `${TEST_CREDITS} applications (test)` : `${creditsFor(plan, period)} applications ${PERIOD_NAMES[period] === 'every 14 days' ? 'every 14 days' : `per ${period === 'quarterly' ? 'quarter' : 'month'}`}`,
      },
      notes: { source: 'iris-web', plan, period },
    }),
  });
  await db(env, 'web_razorpay_plans', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ mode, key, plan_id: created.id }),
  }).catch(() => {});
  return created.id;
}

/** TEMPORARY test plan (Dec 2026): the Trial at ₹10 for anyone, granting TEST_CREDITS. Remove when done testing. */
export const TEST_PRICE_PAISE = 1000;
export const TEST_CREDITS = 5;
export const HOSTED_CHECKOUT_URL = 'https://api.razorpay.com/v1/checkout/embedded';

/** Pure: "+919876543210"-style contact from a profile, or null. */
export function contactOf(profile) {
  const digits = String(profile?.phone || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  const cc = String(profile?.country_code || '+91').replace(/\D/g, '') || '91';
  return digits.startsWith(cc) && digits.length > 10 ? `+${digits}` : `+${cc}${digits.slice(-10)}`;
}

/**
 * Starts a Razorpay purchase on Razorpay's own pages.
 * Plans: a Razorpay subscription; the buyer goes to its hosted subscription page (short_url).
 * Lifetime / top-up: a Razorpay order; the buyer is POSTed to Razorpay's hosted checkout, which
 * returns them to /api/razorpay/callback.
 */
export async function createRazorpayCheckout(env, { user, plan, period, credits, promo, exp, origin, test = false }) {
  const once = plan === 'lifetime' || plan === 'topup';
  const pct = promo && !test ? await promoPercent(env, promo, { subscription: !once }) : null;
  const code = pct ? promo : null;
  const notes = {
    user_id: user.id, plan, period: once ? 'once' : period, region: 'IN', source: 'iris-web',
    ...(code ? { promo_code: code, discount_percent: String(pct) } : {}),
    ...(exp ? { exp_paywall: `${exp.run}:${exp.variant}` } : {}),
    ...(test ? { test: '1' } : {}),
  };
  const profile = await db(env, `profiles?id=eq.${user.id}&select=phone,country_code,full_name&limit=1`)
    .then(r => (r.ok ? r.json() : [])).then(rows => rows[0] || null).catch(() => null);
  const name = user.user_metadata?.full_name || profile?.full_name || '';
  const contact = contactOf(profile);

  if (once) {
    const list = plan === 'lifetime' ? LIFETIME_IN_PAISE : credits * TOPUP_PAISE_PER_CREDIT;
    const amount = discounted(list, pct);
    const order = await rzpJson(env, '/orders', {
      method: 'POST',
      body: JSON.stringify({
        amount, currency: 'INR', receipt: `iris_${plan}_${Date.now()}`.slice(0, 40),
        notes: { ...notes, ...(plan === 'topup' ? { credits: String(credits) } : {}), list_amount: String(list) },
      }),
    });
    const fields = {
      key_id: env.RAZORPAY_KEY_ID,
      order_id: order.id,
      amount: String(amount),
      currency: 'INR',
      name: 'Iris',
      description: plan === 'lifetime' ? 'Lifetime: unlimited applications' : `${credits} application credits`,
      image: `${origin}/icon-192.png`,
      'prefill[email]': user.email || '',
      ...(contact ? { 'prefill[contact]': contact } : {}),
      ...(name ? { 'prefill[name]': name } : {}),
      'notes[user_id]': user.id,
      'notes[plan]': plan,
      'notes[source]': 'iris-web',
      callback_url: `${origin}/api/razorpay/callback`,
      cancel_url: `${origin}/app/plans?checkout=cancelled`,
    };
    return { purchase: plan, promo: code, percent: pct, form: { action: HOSTED_CHECKOUT_URL, fields } };
  }

  const list = IN_PRICES[plan]?.[period];
  if (!list) throw new Error(`no India price for ${plan}/${period}`);
  const amount = test ? TEST_PRICE_PAISE : discounted(list, pct);
  const planId = await ensurePlan(env, plan, period, amount, test ? 'Iris Test plan (₹10, every 14 days)' : null);
  const sub = await rzpJson(env, '/subscriptions', {
    method: 'POST',
    body: JSON.stringify({
      plan_id: planId, total_count: PERIODS[period].total_count, quantity: 1, customer_notify: 1,
      // The link is for this checkout only: an old link can't be paid days later.
      expire_by: Math.floor(Date.now() / 1000) + 2 * 24 * 60 * 60,
      notes: { ...notes, amount: String(amount) },
    }),
  });
  if (!sub.short_url) throw new Error(`subscription ${sub.id} has no short_url`);
  return { purchase: 'subscription', promo: code, percent: pct, url: sub.short_url, subscriptionId: sub.id };
}

const iso = unix => (unix ? new Date(unix * 1000).toISOString() : null);

/** Pure: our web_subscriptions status for a Razorpay subscription status. */
export function statusOf(rzpStatus) {
  switch (rzpStatus) {
    case 'active': case 'authenticated': return 'active';
    case 'pending': case 'halted': case 'paused': return 'on_hold';
    case 'cancelled': case 'completed': return 'cancelled';
    case 'expired': return 'expired';
    default: return null;
  }
}

/** Pure: the ledger row for a payment. `ctx` comes from our subscription/order notes. */
export function paymentRow(p, ctx) {
  const status = p.refund_status === 'full' ? 'refunded' : p.refund_status === 'partial' ? 'partially_refunded' : p.status;
  return {
    payment_id: p.id,
    user_id: ctx.userId ?? null,
    status,
    kind: ctx.kind,
    plan: ctx.plan ?? null,
    period: ctx.period ?? null,
    charge_type: ctx.chargeType ?? null,
    subscription_id: ctx.subscriptionId ?? null,
    order_id: p.order_id ?? null,
    amount: p.amount ?? 0,
    currency: p.currency || 'INR',
    fee: p.fee ?? null,
    tax: p.tax ?? null,
    amount_refunded: p.amount_refunded ?? 0,
    promo_code: ctx.promo ?? null,
    discount_percent: ctx.percent ?? null,
    method: p.method ?? null,
    email: p.email ?? null,
    contact: p.contact ?? null,
    error: p.error_description ?? null,
    exp_paywall: ctx.exp ?? null,
    created_at: iso(p.created_at) || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function recordPayment(env, payment, ctx) {
  const r = await db(env, 'web_razorpay_payments?on_conflict=payment_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(paymentRow(payment, ctx)),
  });
  if (!r.ok) throw new Error(`payment record ${r.status}`);
}

const notesCtx = (n = {}) => ({
  userId: n.user_id, plan: n.plan, period: n.period, promo: n.promo_code || null,
  percent: n.discount_percent ? Number(n.discount_percent) : null, exp: n.exp_paywall || null,
});

export const ours = notes => notes?.source === 'iris-web' && typeof notes?.user_id === 'string';

/**
 * Applies a paid (active) Razorpay subscription: this cycle's credits once, the website plan
 * row, and the plan mirror on `profiles`. Safe to repeat for the same cycle.
 */
export async function applySubscription(env, sub, payment = null) {
  const n = sub.notes || {};
  if (!ours(n)) return { ignored: true };
  const userId = n.user_id;
  const credits = n.test === '1' ? TEST_CREDITS : creditsFor(n.plan, n.period);
  if (!credits) return { ignored: true };

  const rowRes = await db(env, `web_subscriptions?user_id=eq.${userId}&select=*`);
  const [existing] = rowRes.ok ? await rowRes.json() : [];
  const periodEnd = iso(sub.current_end);
  const paid = sub.status === 'active' && periodEnd && (sub.paid_count ?? 0) > 0;

  if (paid) {
    const g = await db(env, 'rpc/grant_web_period_credits', {
      method: 'POST',
      body: JSON.stringify({ p_user_id: userId, p_subscription_id: `rzp:${sub.id}`, p_period_end: periodEnd, p_amount: credits }),
    });
    if (!g.ok) throw new Error(`credit grant ${g.status}`);
  }

  if (payment) {
    await recordPayment(env, payment, { ...notesCtx(n), kind: 'subscription', subscriptionId: sub.id, chargeType: (sub.paid_count ?? 1) <= 1 ? 'new' : 'renewal' });
  }
  if (!paid) return { granted: false, status: sub.status };

  // A new plan replaces an older Razorpay one: stop the old one so it never bills again.
  // Credits already granted for it stay in the wallet.
  if (existing?.razorpay_subscription_id && existing.razorpay_subscription_id !== sub.id && ['active', 'on_hold'].includes(existing.status)) {
    await rzp(env, `/subscriptions/${existing.razorpay_subscription_id}/cancel`, { method: 'POST', body: JSON.stringify({ cancel_at_cycle_end: 0 }) })
      .catch(e => console.error('old razorpay sub cancel failed', e?.message));
  }

  // Keep a cancellation the buyer already asked for (cancelled at cycle end still reads 'active').
  const keepCancelled = existing?.razorpay_subscription_id === sub.id && existing.status === 'cancelled';
  const write = await db(env, 'web_subscriptions?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      user_id: userId, provider: 'razorpay', plan: n.plan, period: n.period,
      status: keepCancelled ? 'cancelled' : 'active', credits_limit: credits, current_period_end: periodEnd,
      razorpay_subscription_id: sub.id, razorpay_customer_id: sub.customer_id || existing?.razorpay_customer_id || null,
      razorpay_plan_id: sub.plan_id, recurring_amount: Number(n.amount) || null, promo_code: n.promo_code || null,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!write.ok) throw new Error(`subscription write ${write.status}`);

  await mirrorProfile(env, userId, 'subscription.active', {
    metadata: { plan: n.plan, period: n.period, region: 'IN' },
    next_billing_date: periodEnd,
    previous_billing_date: iso(sub.current_start),
    created_at: iso(sub.created_at),
  }, existing);
  return { granted: true };
}

/** Status-only change (halted, cancelled, …) for the subscription the user is on now. */
export async function applySubscriptionStatus(env, sub) {
  const n = sub.notes || {};
  if (!ours(n)) return { ignored: true };
  const status = statusOf(sub.status);
  if (!status || status === 'active') return { ignored: true };
  const rowRes = await db(env, `web_subscriptions?user_id=eq.${n.user_id}&select=*`);
  const [existing] = rowRes.ok ? await rowRes.json() : [];
  // An older subscription being stopped must not touch the plan that replaced it.
  if (!existing || existing.razorpay_subscription_id !== sub.id) return { ignored: true };
  const w = await db(env, `web_subscriptions?user_id=eq.${n.user_id}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
  });
  if (!w.ok) throw new Error(`status write ${w.status}`);
  const type = status === 'on_hold' ? 'subscription.on_hold' : status === 'expired' ? 'subscription.expired' : 'subscription.cancelled';
  await mirrorProfile(env, n.user_id, type, { metadata: { plan: n.plan, period: n.period } }, existing);
  return { ok: true };
}

/** Same profile mirror the Dodo webhook writes, skipped for Lifetime members. */
async function mirrorProfile(env, userId, type, data, existing) {
  const [lifeRes, profRes] = await Promise.all([
    db(env, `web_lifetime_members?user_id=eq.${userId}&select=user_id`),
    db(env, `profiles?id=eq.${userId}&select=subscription_type,subscription_status,subscription_start_date,subscription_end_date,google_play_purchase_token,razorpay_subscription_id`),
  ]);
  if (lifeRes.ok && (await lifeRes.json()).length) return;
  if (!profRes.ok) throw new Error(`profile read ${profRes.status}`);
  const [profile] = await profRes.json();
  const prof = profileUpdate(type, data, profile, existing);
  if (!prof) return;
  const pw = await db(env, `profiles?id=eq.${userId}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(prof) });
  if (!pw.ok) throw new Error(`profile write ${pw.status}`);
}

/**
 * A one-time purchase (Lifetime or top-up): captures an authorized payment if needed, grants
 * it once, and records it. `order` is read from Razorpay, so its notes are ours.
 */
export async function applyOrderPayment(env, order, payment) {
  const n = order.notes || {};
  if (!ours(n) || (n.plan !== 'lifetime' && n.plan !== 'topup')) return { ignored: true };
  if (payment.order_id !== order.id) return { ignored: true };
  let p = payment;
  if (p.status === 'authorized') {
    const c = await rzp(env, `/payments/${p.id}/capture`, { method: 'POST', body: JSON.stringify({ amount: order.amount, currency: order.currency }) });
    if (c.ok) p = await c.json();
    else console.error('razorpay capture failed', p.id, c.status);
  }
  const credits = Number(n.credits);
  await recordPayment(env, p, { ...notesCtx(n), kind: n.plan, period: 'once' });
  if (p.status !== 'captured' || p.amount !== order.amount) return { granted: false, status: p.status };
  const g = n.plan === 'lifetime'
    ? await db(env, 'rpc/grant_web_lifetime', { method: 'POST', body: JSON.stringify({ p_user_id: n.user_id, p_payment_id: p.id, p_region: 'IN', p_source: 'razorpay' }) })
    : validTopup(credits)
      ? await db(env, 'rpc/grant_web_period_credits', { method: 'POST', body: JSON.stringify({ p_user_id: n.user_id, p_subscription_id: `rzp:${p.id}`, p_period_end: '1970-01-01T00:00:00Z', p_amount: credits }) })
      : null;
  if (!g) return { ignored: true };
  if (!g.ok) throw new Error(`${n.plan} grant ${g.status}`);
  return { granted: true, kind: n.plan };
}

export const getSubscription = (env, id) => rzpJson(env, `/subscriptions/${encodeURIComponent(id)}`);
export const getOrder = (env, id) => rzpJson(env, `/orders/${encodeURIComponent(id)}`);
export const getPayment = (env, id) => rzpJson(env, `/payments/${encodeURIComponent(id)}`);
