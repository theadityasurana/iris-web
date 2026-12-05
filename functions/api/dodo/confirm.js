/**
 * Fallback for one-time purchases (Lifetime, top-ups): when the buyer returns from
 * checkout, confirm the payment with Dodo directly and grant it. Does not depend on
 * the webhook receiving payment.* events. Idempotent per payment.
 */
import { dodo, grantOneTime, json, requireUser } from '../../_lib/dodo.js';
import { oneTimeGrant } from './webhook.js';

export async function onRequestPost({ request, env }) {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request.' }, 400); }

  let paymentId = /^pay_[A-Za-z0-9]{6,64}$/.test(String(body?.paymentId || '')) ? body.paymentId : null;
  const sessionId = /^[A-Za-z0-9_-]{6,80}$/.test(String(body?.sessionId || '')) ? body.sessionId : null;
  if (!paymentId && sessionId) {
    const s = await dodo(env, `/checkouts/${sessionId}`);
    if (s.ok) paymentId = (await s.json()).payment_id || null;
  }
  if (!paymentId) return json({ status: 'pending' });

  const p = await dodo(env, `/payments/${paymentId}`);
  if (!p.ok) return json({ status: 'pending' });
  const payment = await p.json();
  // Only the buyer can confirm their own payment, and only a website one.
  if (payment.metadata?.user_id !== user.id || payment.metadata?.source !== 'iris-web') return json({ error: 'Not your payment.' }, 403);
  if (payment.status !== 'succeeded') return json({ status: payment.status || 'pending' });

  const once = oneTimeGrant('payment.succeeded', payment);
  if (!once) return json({ status: 'ignored' });
  const g = await grantOneTime(env, user.id, once);
  if (!g.ok) { console.error('confirm grant failed', g.status); return json({ error: 'retry' }, 502); }
  return json({ status: 'granted', kind: once.kind });
}
