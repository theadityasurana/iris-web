import test from 'node:test';
import assert from 'node:assert/strict';
import { subscriptionConfirm } from '../../functions/api/dodo/webhook.js';

const payment = {
  payment_id: 'pay_1',
  status: 'succeeded',
  subscription_id: 'sub_1',
  customer: { customer_id: 'cus_1' },
  metadata: { user_id: 'u1', plan: 'starter', period: 'monthly', region: 'INTL', source: 'iris-web' },
};
const subscription = {
  subscription_id: 'sub_1',
  status: 'active',
  next_billing_date: '2027-01-27T17:02:19.790630Z',
  created_at: '2026-12-27T17:02:15.728929Z',
  previous_billing_date: '2026-12-27T17:02:15.661003Z',
  customer: { customer_id: 'cus_1' },
  metadata: { user_id: 'u1', plan: 'starter', period: 'monthly', region: 'INTL', source: 'iris-web' },
};

test('a succeeded Starter payment confirms 75 credits for the active subscription', () => {
  assert.deepEqual(subscriptionConfirm(payment, subscription), {
    userId: 'u1',
    amount: 75,
    subscriptionId: 'sub_1',
    periodEnd: subscription.next_billing_date,
    plan: 'starter',
    period: 'monthly',
    region: 'INTL',
    customerId: 'cus_1',
    createdAt: subscription.created_at,
    previousBillingDate: subscription.previous_billing_date,
  });
});

test('confirm waits while the payment or subscription is not active yet', () => {
  assert.equal(subscriptionConfirm({ ...payment, status: 'processing' }, subscription), null);
  assert.equal(subscriptionConfirm(payment, { ...subscription, status: 'pending' }), null);
  assert.equal(subscriptionConfirm(payment, null), null);
});

test('confirm ignores a payment that is not this website subscription', () => {
  assert.equal(subscriptionConfirm({ ...payment, metadata: { ...payment.metadata, source: 'other' } }, subscription), null);
  assert.equal(subscriptionConfirm({ ...payment, metadata: { ...payment.metadata, plan: 'lifetime' } }, subscription), null);
  assert.equal(subscriptionConfirm(payment, { ...subscription, subscription_id: 'sub_other' }), null);
  assert.equal(subscriptionConfirm(payment, { ...subscription, metadata: { ...subscription.metadata, user_id: 'u2' } }), null);
});

test('trial confirm grants 30 credits', () => {
  const trialPay = { ...payment, metadata: { ...payment.metadata, plan: 'trial', period: 'biweekly' } };
  const trialSub = { ...subscription, metadata: { ...subscription.metadata, plan: 'trial', period: 'biweekly' } };
  assert.equal(subscriptionConfirm(trialPay, trialSub).amount, 30);
});
