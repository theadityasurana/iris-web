/**
 * GET (signed in): which processor this buyer pays through ('razorpay' or 'dodo'), and, with
 * ?code=, whether that partner code gives a discount on Razorpay (codes live in Dodo).
 */
import { json, regionOf, requireUser } from '../../_lib/dodo.js';
import { promoPercent, providerFor } from '../../_lib/razorpay.js';

export async function onRequestGet({ request, env }) {
  const user = await requireUser(request, env);
  if (!user) return json({ provider: 'dodo', promo: null });
  const provider = await providerFor(env, regionOf(request), user.id);
  const raw = String(new URL(request.url).searchParams.get('code') || '').trim().toUpperCase();
  const code = /^[A-Z0-9_-]{3,32}$/.test(raw) ? raw : null;
  // Plan codes must work on subscriptions, so check them the stricter way.
  const percent = provider === 'razorpay' && code ? await promoPercent(env, code, { subscription: true }) : null;
  return json({ provider, promo: percent ? { code, percent } : null });
}
