/**
 * Pull the signed-in buyer's live Dodo subscription and write a cancel or expiry
 * that a missed webhook left behind. Safe to call on every Plans visit.
 */
import { db, dodo, json, requireUser } from '../../_lib/dodo.js';
import { applySubscriptionEvent, billingEventType } from './webhook.js';

export async function onRequestPost({ request, env }) {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Please sign in again.' }, 401);
  const rowRes = await db(env, `web_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=*`);
  const [row] = rowRes.ok ? await rowRes.json() : [];
  if (!row?.dodo_subscription_id || row.provider === 'razorpay') return json({ status: row?.status ?? null });

  const subRes = await dodo(env, `/subscriptions/${encodeURIComponent(row.dodo_subscription_id)}`);
  if (!subRes.ok) return json({ status: row.status });
  const sub = await subRes.json();
  if (sub.metadata?.user_id && sub.metadata.user_id !== user.id) return json({ error: 'Not your subscription.' }, 403);

  const type = billingEventType('subscription.updated', sub);
  if (type === 'subscription.updated') return json({ status: row.status });
  const applied = await applySubscriptionEvent(env, user.id, type, sub);
  if (!applied.ok && !applied.ignored) return json({ error: 'retry' }, 502);
  return json({ status: type === 'subscription.cancelled' ? 'cancelled' : type === 'subscription.expired' ? 'expired' : row.status });
}
