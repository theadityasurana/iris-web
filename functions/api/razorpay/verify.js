/**
 * Called by the browser right after Razorpay Checkout succeeds. Checks the checkout
 * signature, reads the subscription/order back from Razorpay (its notes are ours), and
 * grants it now instead of waiting for the webhook. Idempotent: the webhook doing the same
 * later never grants twice.
 */
import { json, requireUser } from '../../_lib/dodo.js';
import { applyOrderPayment, applySubscription, checkoutSignatureOk, getOrder, getPayment, getSubscription, razorpayConfigured } from '../../_lib/razorpay.js';

const ID = /^[A-Za-z0-9_]{6,64}$/;

export async function onRequestPost({ request, env }) {
  if (!razorpayConfigured(env)) return json({ error: 'Not available.' }, 503);
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }
  const paymentId = ID.test(String(body?.razorpay_payment_id || '')) ? body.razorpay_payment_id : null;
  const subscriptionId = ID.test(String(body?.razorpay_subscription_id || '')) ? body.razorpay_subscription_id : null;
  const orderId = ID.test(String(body?.razorpay_order_id || '')) ? body.razorpay_order_id : null;
  const signature = String(body?.razorpay_signature || '');
  if (!paymentId || (!subscriptionId && !orderId)) return json({ error: 'Invalid request.' }, 400);
  if (!(await checkoutSignatureOk(env.RAZORPAY_KEY_SECRET, { paymentId, subscriptionId, orderId, signature }))) {
    return json({ error: 'Payment could not be verified.' }, 400);
  }

  try {
    const [entity, payment] = await Promise.all([
      subscriptionId ? getSubscription(env, subscriptionId) : getOrder(env, orderId),
      getPayment(env, paymentId),
    ]);
    if (entity.notes?.user_id !== user.id || entity.notes?.source !== 'iris-web') return json({ error: 'Not your payment.' }, 403);
    const out = subscriptionId ? await applySubscription(env, entity, payment) : await applyOrderPayment(env, entity, payment);
    if (out.granted) return json({ status: 'granted', kind: subscriptionId ? 'subscription' : out.kind });
    return json({ status: 'pending' });
  } catch (e) {
    console.error('razorpay verify failed', e?.message || e);
    // The webhook will still grant it; the page keeps checking.
    return json({ status: 'pending' });
  }
}
