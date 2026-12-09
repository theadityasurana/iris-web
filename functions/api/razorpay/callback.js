/**
 * Where Razorpay's hosted checkout (Lifetime, top-ups) sends the buyer back: a form POST with
 * razorpay_payment_id, razorpay_order_id and razorpay_signature on success, or error fields on
 * failure. No sign-in here: the signature (made with our key secret) proves the payment, and the
 * order's own notes (written by us) say whose it is. Grants it once, then redirects to Plans.
 */
import { applyOrderPayment, checkoutSignatureOk, getOrder, getPayment, razorpayConfigured } from '../../_lib/razorpay.js';

const ID = /^[A-Za-z0-9_]{6,64}$/;
const back = (origin, query) => Response.redirect(`${origin}/app/plans?${query}`, 303);

export async function onRequestPost({ request, env }) {
  const origin = new URL(request.url).origin;
  if (!razorpayConfigured(env)) return back(origin, 'checkout=failed');
  let form;
  try { form = await request.formData(); } catch { return back(origin, 'checkout=failed'); }
  const paymentId = String(form.get('razorpay_payment_id') || '');
  const orderId = String(form.get('razorpay_order_id') || '');
  const signature = String(form.get('razorpay_signature') || '');
  if (!ID.test(paymentId) || !ID.test(orderId)) {
    // A failed payment comes back with error[...] fields instead.
    console.warn('razorpay hosted checkout failed', form.get('error[code]'), form.get('error[description]'));
    return back(origin, 'checkout=failed');
  }
  if (!(await checkoutSignatureOk(env.RAZORPAY_KEY_SECRET, { paymentId, orderId, signature }))) {
    console.error('razorpay callback: bad signature', orderId);
    return back(origin, 'checkout=failed');
  }
  try {
    const [order, payment] = await Promise.all([getOrder(env, orderId), getPayment(env, paymentId)]);
    const kind = order.notes?.plan === 'lifetime' ? 'lifetime' : 'topup';
    const out = await applyOrderPayment(env, order, payment);
    if (out.ignored) return back(origin, 'checkout=failed');
    // Not granted yet (e.g. still capturing): the webhook finishes it; Plans shows "confirming".
    return back(origin, `checkout=done&via=razorpay&kind=${kind}`);
  } catch (e) {
    console.error('razorpay callback failed', e?.message || e);
    return back(origin, 'checkout=done&via=razorpay');
  }
}

/** Razorpay may send some returns as GET; treat them as "check your plan". */
export function onRequestGet({ request }) {
  return back(new URL(request.url).origin, 'checkout=done&via=razorpay');
}
