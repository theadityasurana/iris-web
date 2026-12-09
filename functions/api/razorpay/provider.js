/**
 * GET (signed in): which processor this buyer pays through ('razorpay' or 'dodo'), and, with
 * ?code=, the discount that partner code gives on Razorpay (codes live in Dodo).
 */
import { json, regionOf, requireUser } from '../../_lib/dodo.js';
import { promoPercent, providerFor, razorpayConfigured } from '../../_lib/razorpay.js';

export async function onRequestGet({ request, env }) {
  const user = await requireUser(request, env);
  // TEMPORARY: testPlan shows the ₹10 test plan to everyone while Razorpay is being tested.
  const testPlan = razorpayConfigured(env);
  if (!user) return json({ provider: 'dodo', promo: null, testPlan });
  const provider = await providerFor(env, regionOf(request), user.id);
  const raw = String(new URL(request.url).searchParams.get('code') || '').trim().toUpperCase();
  const code = /^[A-Z0-9_-]{3,32}$/.test(raw) ? raw : null;
  // Plan codes must work on subscriptions (stricter); ?once=1 checks a Lifetime / top-up code.
  const once = new URL(request.url).searchParams.get('once') === '1';
  const percent = code ? await promoPercent(env, code, { subscription: !once }) : null;
  return json({ provider, promo: percent ? { code, percent } : null, testPlan });
}
