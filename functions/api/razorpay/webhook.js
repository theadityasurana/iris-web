/**
 * Razorpay webhook (Dashboard → Webhooks → https://irisjobs.live/api/razorpay/webhook).
 * Events: subscription.activated / charged / pending / halted / cancelled / completed /
 * paused / resumed, payment.captured, payment.failed, order.paid, refund.processed.
 *
 * Every renewal arrives as subscription.charged: its cycle's credits are added to the shared
 * wallet once (grant_web_period_credits keyed by subscription + cycle end), and each payment
 * is written to web_razorpay_payments for the dashboard. Deliveries are de-duplicated in
 * web_billing_events (event_type prefixed "razorpay.", so Dodo readers never see them).
 */
import { db, json } from '../../_lib/dodo.js';
import { applyOrderPayment, applySubscription, applySubscriptionStatus, getOrder, ours, recordPayment, webhookSignatureOk } from '../../_lib/razorpay.js';

const STATUS_EVENTS = new Set(['subscription.pending', 'subscription.halted', 'subscription.cancelled', 'subscription.completed', 'subscription.paused']);

/** Pure: the user the event belongs to, from our notes on the subscription, order or payment. */
export function userOf(payload) {
  const notes = payload?.subscription?.entity?.notes || payload?.order?.entity?.notes || payload?.payment?.entity?.notes || {};
  return ours(notes) ? notes.user_id : null;
}

export async function onRequestPost({ request, env }) {
  const raw = await request.text();
  if (!(await webhookSignatureOk(env.RAZORPAY_WEBHOOK_SECRET, raw, request.headers.get('x-razorpay-signature')))) {
    return json({ error: 'invalid signature' }, 401);
  }
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: 'bad json' }, 400); }
  const type = String(event.event || '');
  const payload = event.payload || {};
  const sub = payload.subscription?.entity;
  const payment = payload.payment?.entity;
  const eventId = request.headers.get('x-razorpay-event-id') || `${type}:${sub?.id || ''}:${payment?.id || ''}:${event.created_at || ''}`;

  // One-time payments carry our notes on the order; fetch it when the payload has only the payment.
  let order = payload.order?.entity || null;
  if (!order && payment?.order_id && !payment.invoice_id && (type === 'payment.captured' || type === 'payment.failed')) {
    order = await getOrder(env, payment.order_id).catch(() => null);
  }
  const userId = userOf({ ...payload, ...(order ? { order: { entity: order } } : {}) });
  if (!userId) return json({ ignored: true });

  const seen = await db(env, 'web_billing_events', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ webhook_id: `rzp_${eventId}`, event_type: `razorpay.${type}`, user_id: userId, payload: event }),
  });
  if (!seen.ok) { console.error('razorpay event insert failed', seen.status); return json({ error: 'retry' }, 500); }
  if ((await seen.json()).length === 0) return json({ duplicate: true });

  try {
    if ((type === 'subscription.activated' || type === 'subscription.charged' || type === 'subscription.resumed') && sub) {
      await applySubscription(env, sub, type === 'subscription.charged' ? payment : null);
    } else if (STATUS_EVENTS.has(type) && sub) {
      await applySubscriptionStatus(env, sub);
    } else if ((type === 'payment.captured' || type === 'order.paid') && order && payment) {
      await applyOrderPayment(env, order, payment);
    } else if (type === 'payment.failed' && payment) {
      // A failed attempt, for Sales & Outreach → Checkout. Subscription attempts carry the checkout notes.
      const n = order?.notes || payment.notes || {};
      await recordPayment(env, payment, {
        userId, kind: n.plan === 'lifetime' || n.plan === 'topup' ? n.plan : 'subscription',
        plan: n.plan || null, period: n.period || null, promo: n.promo_code || null,
      });
    } else if (type === 'refund.processed' && payment) {
      const status = payment.refund_status === 'full' ? 'refunded' : 'partially_refunded';
      await db(env, `web_razorpay_payments?payment_id=eq.${encodeURIComponent(payment.id)}`, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ status, amount_refunded: payment.amount_refunded ?? 0, updated_at: new Date().toISOString() }),
      });
    }
  } catch (e) {
    // Forget the delivery so Razorpay's retry is processed rather than dropped.
    await db(env, `web_billing_events?webhook_id=eq.${encodeURIComponent(`rzp_${eventId}`)}`, { method: 'DELETE' });
    console.error(`razorpay ${type} failed`, e?.message || e);
    return json({ error: 'retry' }, 500);
  }
  return json({ ok: true });
}
