/**
 * Fallback when the buyer returns from Dodo checkout: confirm the payment with
 * Dodo directly and grant it. Lifetime, top-ups, and subscriptions all land here
 * so a missed webhook cannot leave a paid plan without credits. Idempotent.
 */
import { dodo, grantOneTime, json, requireUser } from '../../_lib/dodo.js';
import { applySubscriptionEvent, oneTimeGrant, subscriptionConfirm, subscriptionEventData } from './webhook.js';

const PAY = /^pay_[A-Za-z0-9]{6,64}$/;
const SUB = /^sub_[A-Za-z0-9]{6,64}$/;
const SESSION = /^[A-Za-z0-9_-]{6,80}$/;

async function grantSubscription(env, userId, payment, subscription) {
  const confirmed = subscriptionConfirm(payment, subscription);
  if (!confirmed) return json({ status: subscription?.status === 'active' ? 'ignored' : 'pending' });
  if (confirmed.userId !== userId) return json({ error: 'Not your payment.' }, 403);
  const applied = await applySubscriptionEvent(env, userId, 'subscription.active', subscriptionEventData(confirmed));
  if (applied.ignored) return json({ status: 'ignored' });
  if (!applied.ok) { console.error('confirm subscription failed', applied.what, applied.status); return json({ error: 'retry' }, 502); }
  return json({ status: 'granted', kind: 'subscription' });
}

export async function onRequestPost({ request, env }) {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }

  let paymentId = PAY.test(String(body?.paymentId || '')) ? body.paymentId : null;
  const sessionId = SESSION.test(String(body?.sessionId || '')) ? body.sessionId : null;
  const hintedSub = SUB.test(String(body?.subscriptionId || '')) ? body.subscriptionId : null;
  if (!paymentId && sessionId) {
    const s = await dodo(env, `/checkouts/${sessionId}`);
    if (s.ok) paymentId = (await s.json()).payment_id || null;
  }

  if (paymentId) {
    const p = await dodo(env, `/payments/${paymentId}`);
    if (!p.ok) return json({ status: 'pending' });
    const payment = await p.json();
    // Only the buyer can confirm their own payment, and only a website one.
    if (payment.metadata?.user_id !== user.id || payment.metadata?.source !== 'iris-web') return json({ error: 'Not your payment.' }, 403);
    if (payment.status !== 'succeeded') return json({ status: payment.status || 'pending' });

    const once = oneTimeGrant('payment.succeeded', payment);
    if (once) {
      const g = await grantOneTime(env, user.id, once);
      if (!g.ok) { console.error('confirm grant failed', g.status); return json({ error: 'retry' }, 502); }
      return json({ status: 'granted', kind: once.kind });
    }

    const subscriptionId = payment.subscription_id || hintedSub;
    if (!subscriptionId) return json({ status: 'ignored' });
    const subRes = await dodo(env, `/subscriptions/${subscriptionId}`);
    if (!subRes.ok) return json({ status: 'pending' });
    return grantSubscription(env, user.id, payment, await subRes.json());
  }

  // Subscription return URLs always include subscription_id, even when payment_id is missing.
  if (!hintedSub) return json({ status: 'pending' });
  const subRes = await dodo(env, `/subscriptions/${hintedSub}`);
  if (!subRes.ok) return json({ status: 'pending' });
  const subscription = await subRes.json();
  if (subscription.metadata?.user_id !== user.id || subscription.metadata?.source !== 'iris-web') {
    return json({ error: 'Not your payment.' }, 403);
  }
  const payment = {
    status: subscription.status === 'active' ? 'succeeded' : subscription.status,
    subscription_id: subscription.subscription_id,
    customer: subscription.customer,
    metadata: subscription.metadata,
    created_at: subscription.created_at,
  };
  return grantSubscription(env, user.id, payment, subscription);
}
