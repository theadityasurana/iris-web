/**
 * Dodo webhook (Standard Webhooks). One wallet: each paid period's credits are
 * added to profiles.applications_remaining (the balance the app, the website
 * and Iris auto-apply all spend) exactly once, via grant_web_period_credits.
 * web_subscriptions keeps the plan, status and period (its credits_remaining is
 * only a legacy balance, spent first if anything is left). The plan's status is
 * also mirrored onto `profiles` (subscription_type / plan / status / dates); the
 * mirror never overrides a live Google Play / Razorpay subscription.
 */
import { creditsFor, db, grantOneTime, json, validTopup } from '../../_lib/dodo.js';

const MAX_AGE_SECONDS = 300;
const enc = new TextEncoder();

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verify(secret, id, timestamp, signatureHeader, rawBody, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!secret || !id || !timestamp || !signatureHeader) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > MAX_AGE_SECONDS) return false;
  const keyBytes = Uint8Array.from(atob(secret.replace(/^whsec_/, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(`${id}.${timestamp}.${rawBody}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return signatureHeader.split(' ').some(part => timingSafeEqual(part.split(',')[1] || '', expected));
}

/** Map Dodo's live cancel flags onto the event our writers already handle. */
export function billingEventType(type, data) {
  if (type === 'subscription.cancelled' || type === 'subscription.expired' || type === 'subscription.reactivated') return type;
  if ((type === 'subscription.updated' || type === 'subscription.plan_changed') && (data?.status === 'cancelled' || data?.cancel_at_next_billing_date)) {
    return 'subscription.cancelled';
  }
  if ((type === 'subscription.updated' || type === 'subscription.plan_changed') && data?.status === 'expired') return 'subscription.expired';
  return type;
}

/** Buyer id from checkout metadata, or from the website row when a cancel payload omits it. */
export function webhookUserId(data, existing) {
  if (data?.metadata?.user_id && data?.metadata?.source === 'iris-web') return data.metadata.user_id;
  return existing?.user_id ?? null;
}

/** Pure state transition, so it can be unit-tested. Returns the fields to write, or null to ignore. */
export function nextState(type, data, existing) {
  const meta = data.metadata || {};
  const plan = meta.plan;
  const period = meta.period;
  const base = {
    dodo_subscription_id: data.subscription_id,
    dodo_customer_id: data.customer?.customer_id ?? existing?.dodo_customer_id ?? null,
    current_period_end: data.next_billing_date ?? existing?.current_period_end ?? null,
    updated_at: new Date().toISOString(),
  };
  switch (type) {
    case 'subscription.active':
    case 'subscription.renewed': {
      const grant = creditsFor(plan, period);
      if (!grant) return null;
      // A repeat event for a period already granted must not refill credits.
      const samePeriod = existing?.dodo_subscription_id === data.subscription_id && existing?.current_period_end === data.next_billing_date;
      // Credits go to the shared wallet (see grantFor); a repeat event keeps any legacy balance as is.
      return { ...base, plan, period, status: 'active', credits_limit: grant, credits_remaining: samePeriod ? existing.credits_remaining : 0 };
    }
    case 'subscription.on_hold':
    case 'subscription.past_due':
    case 'subscription.paused':
    case 'subscription.failed':
      return { ...base, status: 'on_hold' };
    case 'subscription.cancelled':
      // Access continues until the paid period ends.
      return { ...base, status: 'cancelled' };
    case 'subscription.reactivated':
      return { ...base, status: 'active' };
    case 'subscription.expired':
      return { ...base, status: 'expired', credits_remaining: 0 };
    default:
      return null;
  }
}

const RENEWAL_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

/** Same rule as the app's hasPaidAccess() / SQL has_paid_access(). */
export function hasPaidAccess(p, now = Date.now()) {
  if (p?.subscription_type !== 'premium') return false;
  const status = p.subscription_status || null;
  const end = p.subscription_end_date ? new Date(p.subscription_end_date).getTime() : null;
  if (status === 'cancelled') return end !== null && end > now;
  if (status === null || status === 'active' || status === 'grace_period') return end === null || end + RENEWAL_GRACE_MS > now;
  return false;
}

const sameInstant = (a, b) => !!a && !!b && new Date(a).getTime() === new Date(b).getTime();

/**
 * Pure: the `profiles` fields to write for this event, or null to leave the
 * profile alone. `existing` is the web_subscriptions row before this event.
 */
/** Credits to add to the shared wallet for this event (0 if none), keyed by subscription + period. */
export function grantFor(type, data) {
  if (type !== 'subscription.active' && type !== 'subscription.renewed') return null;
  const meta = data.metadata || {};
  const amount = creditsFor(meta.plan, meta.period);
  if (!amount || !data.subscription_id || !data.next_billing_date) return null;
  return { amount, subscriptionId: data.subscription_id, periodEnd: data.next_billing_date };
}

/**
 * Pure: what a returned checkout should grant for a subscription payment.
 * Used when the buyer is back on the Plans page and the webhook has not landed.
 */
export function subscriptionConfirm(payment, subscription) {
  if (!payment || payment.status !== 'succeeded' || !subscription) return null;
  const meta = payment.metadata || {};
  if (!meta.user_id || meta.source !== 'iris-web') return null;
  if (meta.plan === 'lifetime' || meta.plan === 'topup') return null;
  const subscriptionId = payment.subscription_id || subscription.subscription_id;
  if (!subscriptionId) return null;
  if (subscription.subscription_id && subscription.subscription_id !== subscriptionId) return null;
  if (payment.subscription_id && subscription.subscription_id && payment.subscription_id !== subscription.subscription_id) return null;
  if (subscription.status !== 'active') return null;
  const sm = subscription.metadata || {};
  if (sm.user_id && sm.user_id !== meta.user_id) return null;
  if (sm.source && sm.source !== 'iris-web') return null;
  const plan = sm.plan || meta.plan;
  const period = sm.period || meta.period;
  const amount = creditsFor(plan, period);
  const periodEnd = subscription.next_billing_date;
  if (!amount || !periodEnd) return null;
  return {
    userId: meta.user_id,
    amount,
    subscriptionId,
    periodEnd,
    plan,
    period,
    region: sm.region || meta.region || null,
    customerId: subscription.customer?.customer_id || payment.customer?.customer_id || null,
    createdAt: subscription.created_at || payment.created_at || null,
    previousBillingDate: subscription.previous_billing_date || null,
  };
}

/** Event-shaped payload so confirm-on-return can reuse the webhook writers. */
export function subscriptionEventData(confirmed) {
  return {
    subscription_id: confirmed.subscriptionId,
    next_billing_date: confirmed.periodEnd,
    previous_billing_date: confirmed.previousBillingDate,
    created_at: confirmed.createdAt,
    customer: confirmed.customerId ? { customer_id: confirmed.customerId } : undefined,
    metadata: { user_id: confirmed.userId, plan: confirmed.plan, period: confirmed.period, region: confirmed.region, source: 'iris-web' },
  };
}

export function profileUpdate(type, data, profile, existing, now = Date.now()) {
  if (!profile) return null;
  const meta = data.metadata || {};
  const otherStore = !!(profile.google_play_purchase_token || profile.razorpay_subscription_id);
  // The profile's paid state came from the web if its end date is the one we last wrote.
  const webOwned = sameInstant(profile.subscription_end_date, existing?.current_period_end)
    || (!profile.google_play_purchase_token && !!existing?.dodo_subscription_id);

  switch (type) {
    case 'subscription.active':
    case 'subscription.renewed': {
      if (!creditsFor(meta.plan, meta.period)) return null;
      if (otherStore && hasPaidAccess(profile, now) && !webOwned) return null;
      // The app only knows starter/pro/ultra and monthly/quarterly, so the trial
      // is mirrored as Starter monthly. Its real plan lives in web_subscriptions.
      const trial = meta.plan === 'trial';
      const out = {
        subscription_type: 'premium',
        subscription_plan: trial ? 'starter' : meta.plan,
        billing_period: trial ? 'monthly' : meta.period,
        subscription_status: 'active',
        subscription_end_date: data.next_billing_date ?? null,
        iris_enabled: true,
      };
      // Keep the original start date across renewals.
      if (profile.subscription_type !== 'premium' || !profile.subscription_start_date) {
        out.subscription_start_date = data.previous_billing_date || data.created_at || new Date(now).toISOString();
      }
      if (meta.region === 'IN' || meta.region === 'INTL') out.pricing_region = meta.region;
      return out;
    }
    case 'subscription.cancelled':
      // Auto-renew off: access runs until the paid period ends.
      return webOwned ? { subscription_status: 'cancelled' } : null;
    case 'subscription.reactivated':
      return webOwned ? { subscription_status: 'active' } : null;
    case 'subscription.on_hold':
    case 'subscription.past_due':
    case 'subscription.paused':
    case 'subscription.failed':
      return webOwned ? { subscription_status: 'payment_failed' } : null;
    case 'subscription.expired':
      return webOwned ? { subscription_type: 'free', subscription_status: 'expired', iris_enabled: false } : null;
    default:
      return null;
  }
}

/** Pure: what a one-time payment grants, or null (subscription payments are handled by subscription.* events). */
export function oneTimeGrant(type, data) {
  if (type !== 'payment.succeeded' || !data.payment_id) return null;
  const meta = data.metadata || {};
  if (meta.plan === 'lifetime') return { kind: 'lifetime', paymentId: data.payment_id, region: meta.region || null };
  if (meta.plan === 'topup') {
    const credits = Number(meta.credits);
    return validTopup(credits) ? { kind: 'topup', paymentId: data.payment_id, credits } : null;
  }
  return null;
}

export async function onRequestPost({ request, env }) {
  const raw = await request.text();
  const id = request.headers.get('webhook-id');
  const ok = await verify(env.DODO_PAYMENTS_WEBHOOK_KEY, id, request.headers.get('webhook-timestamp'), request.headers.get('webhook-signature'), raw);
  if (!ok) return json({ error: 'invalid signature' }, 401);

  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: 'bad json' }, 400); }
  const data = event.data || {};
  let existing = null;
  if (data.subscription_id) {
    const rowRes = await db(env, `web_subscriptions?dodo_subscription_id=eq.${encodeURIComponent(data.subscription_id)}&select=*`);
    existing = rowRes.ok ? (await rowRes.json())[0] : null;
  }
  const userId = webhookUserId(data, existing);
  if (!userId) return json({ ignored: true });
  if (data.metadata?.source && data.metadata.source !== 'iris-web' && !existing) return json({ ignored: true });
  const type = billingEventType(event.type, data);

  // Each delivery is processed once; Dodo retries are answered with 200.
  const seen = await db(env, 'web_billing_events', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ webhook_id: id, event_type: event.type, user_id: userId, payload: event }),
  });
  if (!seen.ok) { console.error('event insert failed', seen.status); return json({ error: 'retry' }, 500); }
  if ((await seen.json()).length === 0) return json({ duplicate: true });

  // Forget the delivery so Dodo's retry is processed rather than dropped.
  const retry = async (what, status) => {
    await db(env, `web_billing_events?webhook_id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    console.error(`${what} failed`, status);
    return json({ error: 'retry' }, 500);
  };

  // One-time purchases: Lifetime and credit top-ups. Both grants are idempotent per payment.
  const once = oneTimeGrant(event.type, data);
  if (once) {
    const r = await grantOneTime(env, userId, once);
    if (!r.ok) return retry(`${once.kind} grant`, r.status);
    return json({ ok: true });
  }

  const applied = await applySubscriptionEvent(env, userId, type, data);
  if (applied.ignored) return json({ ignored: true });
  if (!applied.ok) return retry(applied.what, applied.status);
  return json({ ok: true });
}

/**
 * Writes the website subscription, grants this period's credits, and mirrors
 * the plan onto `profiles`. Safe to repeat: the same period never adds twice.
 */
export async function applySubscriptionEvent(env, userId, type, data) {
  const rowRes = await db(env, `web_subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=*`);
  const [existing] = rowRes.ok ? await rowRes.json() : [];
  const next = nextState(type, data, existing);
  if (!next) return { ignored: true };

  const lifeRes = await db(env, `web_lifetime_members?user_id=eq.${encodeURIComponent(userId)}&select=user_id`);
  const lifetime = lifeRes.ok ? (await lifeRes.json()).length > 0 : false;

  const profRes = await db(env, `profiles?id=eq.${encodeURIComponent(userId)}&select=subscription_type,subscription_status,subscription_start_date,subscription_end_date,google_play_purchase_token,razorpay_subscription_id`);
  if (!profRes.ok) return { ok: false, what: 'profile read', status: profRes.status };
  const [profile] = await profRes.json();

  const grant = grantFor(type, data);
  if (grant) {
    const g = await db(env, 'rpc/grant_web_period_credits', {
      method: 'POST',
      body: JSON.stringify({ p_user_id: userId, p_subscription_id: grant.subscriptionId, p_period_end: grant.periodEnd, p_amount: grant.amount }),
    });
    if (!g.ok) return { ok: false, what: 'credit grant', status: g.status };
  }

  const write = await db(env, 'web_subscriptions?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: userId, ...next }),
  });
  if (!write.ok) return { ok: false, what: 'subscription write', status: write.status };

  const prof = lifetime ? null : profileUpdate(type, data, profile, existing);
  if (prof) {
    const pw = await db(env, `profiles?id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(prof),
    });
    if (!pw.ok) return { ok: false, what: 'profile write', status: pw.status };
  }
  return { ok: true };
}
