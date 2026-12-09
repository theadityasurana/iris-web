import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  checkoutSignatureOk, webhookSignatureOk, mirrorPercent, discounted, statusOf, paymentRow,
  IN_PRICES, LIFETIME_IN_PAISE, TOPUP_PAISE_PER_CREDIT, PERIODS, providerFor,
} from '../../functions/_lib/razorpay.js';
import { razorpaySales, partnerStats } from '../../functions/_lib/referrals.js';
import { userOf } from '../../functions/api/razorpay/webhook.js';

const hex = (secret, msg) => createHmac('sha256', secret).update(msg).digest('hex');

test('subscription checkout signature is payment|subscription', async () => {
  const sig = hex('sec', 'pay_1|sub_1');
  assert.equal(await checkoutSignatureOk('sec', { paymentId: 'pay_1', subscriptionId: 'sub_1', signature: sig }), true);
  assert.equal(await checkoutSignatureOk('sec', { paymentId: 'pay_1', subscriptionId: 'sub_2', signature: sig }), false);
});

test('order checkout signature is order|payment', async () => {
  const sig = hex('sec', 'order_1|pay_1');
  assert.equal(await checkoutSignatureOk('sec', { paymentId: 'pay_1', orderId: 'order_1', signature: sig }), true);
  assert.equal(await checkoutSignatureOk('other', { paymentId: 'pay_1', orderId: 'order_1', signature: sig }), false);
  assert.equal(await checkoutSignatureOk('sec', { paymentId: 'pay_1', signature: sig }), false);
});

test('webhook signature is hex HMAC of the raw body', async () => {
  const body = '{"event":"subscription.charged"}';
  assert.equal(await webhookSignatureOk('wh', body, hex('wh', body)), true);
  assert.equal(await webhookSignatureOk('wh', body + ' ', hex('wh', body)), false);
  assert.equal(await webhookSignatureOk('', body, hex('', body)), false);
});

test('Dodo percentage codes mirror; limited ones do not', () => {
  const base = { type: 'percentage', amount: 1000, restricted_to: [], times_used: 3 };
  assert.equal(mirrorPercent(base, { subscription: true }), 10);
  assert.equal(mirrorPercent({ ...base, amount: 2500 }), 25);
  assert.equal(mirrorPercent({ ...base, type: 'flat' }), null);
  assert.equal(mirrorPercent({ ...base, expires_at: '2020-01-01T00:00:00Z' }), null);
  assert.equal(mirrorPercent({ ...base, usage_limit: 3 }), null);
  assert.equal(mirrorPercent({ ...base, restricted_to: ['pdt_1'] }), null);
  assert.equal(mirrorPercent({ ...base, subscription_cycles: 1 }, { subscription: true }), null);
  assert.equal(mirrorPercent({ ...base, subscription_cycles: 1 }, { subscription: false }), 10);
  assert.equal(mirrorPercent(null), null);
});

test('discounted prices round to whole rupees', () => {
  assert.equal(discounted(99900, 10), 89900);
  assert.equal(discounted(49900, 10), 44900);
  assert.equal(discounted(19900, 25), 14900);
  assert.equal(discounted(99900, null), 99900);
});

test('India prices match the site (shared/lib/billing.ts)', () => {
  const src = readFileSync(new URL('../../shared/lib/billing.ts', import.meta.url), 'utf8');
  for (const [plan, periods] of Object.entries({ starter: IN_PRICES.starter, pro: IN_PRICES.pro, ultra: IN_PRICES.ultra })) {
    const re = new RegExp(`id: '${plan}'[\\s\\S]*?IN: \\{ monthly: (\\d+), quarterly: (\\d+)`);
    const m = re.exec(src);
    assert.ok(m, `price block for ${plan}`);
    assert.equal(periods.monthly, Number(m[1]) * 100, `${plan} monthly`);
    assert.equal(periods.quarterly, Number(m[2]) * 100, `${plan} quarterly`);
  }
  const trial = /TRIAL_PLAN[\s\S]*?IN: \{ price: (\d+)/.exec(src);
  assert.equal(IN_PRICES.trial.biweekly, Number(trial[1]) * 100);
  const web = readFileSync(new URL('../../src/lib/webBilling.ts', import.meta.url), 'utf8');
  assert.equal(LIFETIME_IN_PAISE, Number(/IN: \{ currency: '₹', price: (\d+) \}/.exec(web)[1]) * 100);
  assert.equal(TOPUP_PAISE_PER_CREDIT, Number(/perCredit: ([\d.]+)/.exec(web)[1]) * 100);
});

test('Trial bills every 14 days on Razorpay', () => {
  assert.deepEqual([PERIODS.biweekly.period, PERIODS.biweekly.interval], ['weekly', 2]);
  assert.deepEqual([PERIODS.quarterly.period, PERIODS.quarterly.interval], ['monthly', 3]);
});

test('Razorpay statuses map onto website plan statuses', () => {
  assert.equal(statusOf('active'), 'active');
  assert.equal(statusOf('halted'), 'on_hold');
  assert.equal(statusOf('pending'), 'on_hold');
  assert.equal(statusOf('cancelled'), 'cancelled');
  assert.equal(statusOf('completed'), 'cancelled');
  assert.equal(statusOf('created'), null);
});

test('payment rows carry fee, refund state and our notes', () => {
  const row = paymentRow({ id: 'pay_1', status: 'captured', amount: 89900, currency: 'INR', fee: 2122, tax: 324, method: 'upi', created_at: 1_800_000_000, refund_status: 'partial', amount_refunded: 100 },
    { userId: 'u1', kind: 'subscription', plan: 'pro', period: 'monthly', chargeType: 'new', subscriptionId: 'sub_1', promo: 'IRIS10', percent: 10 });
  assert.equal(row.status, 'partially_refunded');
  assert.equal(row.fee, 2122);
  assert.equal(row.user_id, 'u1');
  assert.equal(row.promo_code, 'IRIS10');
  assert.equal(row.created_at, new Date(1_800_000_000_000).toISOString());
});

test('outside India, or without keys, everyone stays on Dodo', async () => {
  assert.equal(await providerFor({ RAZORPAY_KEY_ID: 'k', RAZORPAY_KEY_SECRET: 's' }, 'INTL', 'u1'), 'dodo');
  assert.equal(await providerFor({}, 'IN', 'u1'), 'dodo');
});

test('webhook finds the user only in our notes', () => {
  assert.equal(userOf({ subscription: { entity: { notes: { source: 'iris-web', user_id: 'u1' } } } }), 'u1');
  assert.equal(userOf({ payment: { entity: { notes: { user_id: 'u1' } } } }), null);
  assert.equal(userOf({}), null);
});

test('Razorpay purchases with a partner code count for that partner', () => {
  const rzp = razorpaySales([
    { payment_id: 'pay_1', subscription_id: 'sub_1', promo_code: 'arjun10', created_at: '2026-12-10T00:00:00Z', plan: 'pro', period: 'monthly', amount: 89900, amount_refunded: 0, fee: 2100, currency: 'INR', status: 'captured' },
    { payment_id: 'pay_2', subscription_id: 'sub_2', promo_code: 'ARJUN10', created_at: '2026-12-10T00:00:00Z', plan: 'pro', period: 'monthly', amount: 89900, fee: null, currency: 'INR', status: 'captured' },
  ], [{ razorpay_subscription_id: 'sub_1', status: 'active' }]);
  assert.equal(rzp[0].code, 'ARJUN10');
  assert.equal(rzp[0].netUsd, Math.round((89900 - 2100) / 88));
  assert.equal(rzp[1].netUsd, null);
  const sales = { discounts: [{ id: 'd1', code: 'ARJUN10', timesUsed: 0 }], subscriptions: [], payments: [], razorpay: rzp };
  const s = partnerStats({ promo_code: 'ARJUN10', commission_percent: 20, paid_out_cents: 0 }, sales, Date.parse('2026-12-11T00:00:00Z'));
  assert.equal(s.buyers, 2);
  assert.equal(s.payments, 2);
  assert.equal(s.unsettled, 1);
  assert.equal(s.netCents, rzp[0].netUsd);
  assert.equal(s.earnedCents, Math.round(rzp[0].netUsd * 0.2));
  assert.equal(s.revenue.INR, 179800);
});

test('phone pre-fill for Razorpay pages', async () => {
  const { contactOf } = await import('../../functions/_lib/razorpay.js');
  assert.equal(contactOf({ phone: '98765 43210', country_code: '+91' }), '+919876543210');
  assert.equal(contactOf({ phone: '+91 98765-43210' }), '+919876543210');
  assert.equal(contactOf({ phone: '2025550123', country_code: '+1' }), '+12025550123');
  assert.equal(contactOf({ phone: '' }), null);
  assert.equal(contactOf(null), null);
});
