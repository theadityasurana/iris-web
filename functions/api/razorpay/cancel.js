/**
 * Cancels the signed-in user's Razorpay website plan at the end of the paid cycle (Razorpay
 * has no customer portal, so the Plans page calls this). Access and credits continue until
 * current_period_end, the same as a Dodo cancellation.
 */
import { db, json, requireUser } from '../../_lib/dodo.js';
import { applySubscriptionStatus, razorpayConfigured, rzp } from '../../_lib/razorpay.js';

export async function onRequestPost({ request, env }) {
  if (!razorpayConfigured(env)) return json({ error: 'Not available.' }, 503);
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  const rowRes = await db(env, `web_subscriptions?user_id=eq.${user.id}&provider=eq.razorpay&select=*`);
  const [row] = rowRes.ok ? await rowRes.json() : [];
  if (!row?.razorpay_subscription_id) return json({ error: 'No website plan found.' }, 404);
  if (row.status === 'cancelled' || row.status === 'expired') return json({ status: row.status });

  const id = encodeURIComponent(row.razorpay_subscription_id);
  let res = await rzp(env, `/subscriptions/${id}/cancel`, { method: 'POST', body: JSON.stringify({ cancel_at_cycle_end: 1 }) });
  if (!res.ok) {
    // Some mandates can't schedule a cancellation: stop it now (this cycle is already paid for).
    console.warn('razorpay cancel at cycle end failed, cancelling now', res.status, await res.text());
    res = await rzp(env, `/subscriptions/${id}/cancel`, { method: 'POST', body: JSON.stringify({ cancel_at_cycle_end: 0 }) });
  }
  if (!res.ok) {
    console.error('razorpay cancel failed', res.status, await res.text());
    return json({ error: 'Could not cancel right now. Please try again or message us on WhatsApp.' }, 502);
  }
  const sub = await res.json();
  try {
    // Record it as cancelled now, whatever Razorpay's own status reads until the cycle ends.
    await applySubscriptionStatus(env, { ...sub, status: 'cancelled' });
  } catch (e) {
    console.error('razorpay cancel write failed', e?.message || e);
  }
  return json({ status: 'cancelled', endsAt: row.current_period_end });
}
