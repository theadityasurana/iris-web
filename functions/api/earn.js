/**
 * /api/earn: the "Earn money while applying" page (/app/earn).
 *
 * GET  (signed in): your referral code, your Earn profile (payout details masked), your
 *      numbers (invite + shared sheet link clicks, friends who joined with your code, friends
 *      who paid, what they paid and your 20%), your friends list, and an anonymised feed of
 *      real referral payouts across Iris.
 * POST (signed in): { action: 'onboard', segment, college?, grad_year? }
 *                or { action: 'payout', method: 'upi'|'bank_in'|'bank_us', ... }
 *                or { action: 'request_payout' } (the whole balance, paid out weekly by the team).
 *
 * The code is the same profiles.referral_code that gives free swipes (referrals table).
 * Purchases are website payments by people who joined with the code: Dodo
 * (web_billing_events, payment.succeeded) and Razorpay (web_razorpay_payments, captured);
 * mobile app store purchases are not included.
 * Everything goes through the service role; web_earn_profiles has no public access.
 */
import { db, json, requireUser } from '../_lib/dodo.js';

export const SHARE_PERCENT = 20;
const SEGMENTS = new Set(['laid_off', 'student', 'working', 'other']);
const UUID = /^[0-9a-f-]{36}$/i;

const clean = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const digits = v => (typeof v === 'string' ? v.replace(/[\s-]/g, '') : '');

/** ABA routing number checksum. */
export function validRouting(r) {
  if (!/^[0-9]{9}$/.test(r)) return false;
  const d = r.split('').map(Number);
  return (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])) % 10 === 0;
}

/** Pure: checks payout details and returns the columns to save, or { error }. */
export function payoutFields(b) {
  const method = b?.method;
  const payee_name = clean(b?.payee_name, 120);
  const base = { payout_method: method, payee_name, upi_id: null, ifsc: null, account_number: null, routing_number: null, account_type: null, bank_name: null };
  if (!payee_name || payee_name.length < 2) return { error: 'Enter the name on the account.' };
  if (method === 'upi') {
    const upi = clean(b.upi_id, 120).toLowerCase();
    if (!/^[a-z0-9._-]{2,256}@[a-z][a-z0-9]{1,63}$/.test(upi)) return { error: 'That UPI ID doesn\'t look right. It looks like name@okaxis.' };
    return { ...base, upi_id: upi };
  }
  if (method === 'bank_in') {
    const ifsc = clean(b.ifsc, 11).toUpperCase();
    const acct = digits(b.account_number);
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return { error: 'IFSC codes have 11 characters, like HDFC0001234.' };
    if (!/^[0-9]{9,18}$/.test(acct)) return { error: 'Indian account numbers have 9 to 18 digits.' };
    return { ...base, ifsc, account_number: acct, bank_name: clean(b.bank_name, 120) || null };
  }
  if (method === 'bank_us') {
    const routing = digits(b.routing_number);
    const acct = digits(b.account_number);
    if (!validRouting(routing)) return { error: 'That routing number isn\'t valid. It has 9 digits and is printed on your checks.' };
    if (!/^[0-9]{4,17}$/.test(acct)) return { error: 'US account numbers have 4 to 17 digits.' };
    const type = b.account_type === 'savings' ? 'savings' : 'checking';
    return { ...base, routing_number: routing, account_number: acct, account_type: type, bank_name: clean(b.bank_name, 120) || null };
  }
  return { error: 'Choose UPI, an Indian bank account or a US bank account.' };
}

const mask = n => (n ? `•••• ${String(n).slice(-4)}` : null);

function publicProfile(row) {
  if (!row) return null;
  return {
    segment: row.segment, college: row.college, gradYear: row.grad_year, onboarded: !!row.onboarded_at,
    payout: row.payout_method ? {
      method: row.payout_method, payeeName: row.payee_name, upiId: row.upi_id, ifsc: row.ifsc,
      account: mask(row.account_number), routing: row.routing_number ? mask(row.routing_number) : null,
      accountType: row.account_type, bankName: row.bank_name, updatedAt: row.payout_updated_at,
    } : null,
  };
}

async function rows(env, path) {
  const r = await db(env, path);
  if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status}`);
  return r.json();
}

const inList = ids => `(${ids.filter(i => UUID.test(i)).join(',')})`;

const RZP_PAID = 'status=in.(captured,partially_refunded)';
const fromDodo = p => ({ user_id: p.user_id, at: p.received_at, amount: Number(p.amount) || 0, currency: String(p.currency || 'USD').toUpperCase(), country: p.country || null });
// Razorpay buyers are all in India; a partial refund comes off the amount.
const fromRazorpay = p => ({ user_id: p.user_id, at: p.created_at, amount: Math.max(0, (Number(p.amount) || 0) - (Number(p.amount_refunded) || 0)), currency: String(p.currency || 'INR').toUpperCase(), country: 'IN' });
const newestFirst = (a, b) => String(b.at).localeCompare(String(a.at));

/** Payments by these users (Dodo + Razorpay): [{ user_id, at, amount (minor units), currency, country }]. */
async function paymentsOf(env, userIds) {
  if (!userIds.length) return [];
  const [dodoRows, rzpRows] = await Promise.all([
    rows(env, `web_billing_events?event_type=eq.payment.succeeded&user_id=in.${inList(userIds)}`
      + '&select=user_id,received_at,amount:payload->data->>total_amount,currency:payload->data->>currency,country:payload->data->billing->>country&order=received_at.desc&limit=1000'),
    rows(env, `web_razorpay_payments?${RZP_PAID}&user_id=in.${inList(userIds)}&select=user_id,created_at,amount,amount_refunded,currency&order=created_at.desc&limit=1000`).catch(() => []),
  ]);
  return [...dodoRows.map(fromDodo), ...rzpRows.map(fromRazorpay)].sort(newestFirst);
}

const firstName = p => String(p?.first_name || p?.full_name || '').trim().split(/\s+/)[0] || '';
const share = minor => Math.round((minor * SHARE_PERCENT) / 100);

// The payouts feed is the same for everyone: build it at most once a minute per worker.
let feedCache = { at: 0, feed: null };
async function payoutFeed(env) {
  if (feedCache.feed && Date.now() - feedCache.at < 60_000) return feedCache.feed;
  // Anonymised feed of real payouts across Iris: who earned (first initial), the friend's country, how much.
  const [allRefs, latestDodo, latestRzp] = await Promise.all([
    rows(env, 'referrals?select=referrer_id,referee_id&limit=5000'),
    rows(env, 'web_billing_events?event_type=eq.payment.succeeded&user_id=not.is.null'
      + '&select=user_id,received_at,amount:payload->data->>total_amount,currency:payload->data->>currency,country:payload->data->billing->>country&order=received_at.desc&limit=500').catch(() => []),
    rows(env, `web_razorpay_payments?${RZP_PAID}&user_id=not.is.null&select=user_id,created_at,amount,amount_refunded,currency&order=created_at.desc&limit=500`).catch(() => []),
  ]);
  const refOf = Object.fromEntries(allRefs.map(r => [r.referee_id, r.referrer_id]));
  const latest = [...latestDodo.map(fromDodo), ...latestRzp.map(fromRazorpay)].sort(newestFirst);
  const recent = latest.filter(p => refOf[p.user_id]).slice(0, 20);
  const earners = [...new Set(recent.map(p => refOf[p.user_id]).filter(Boolean))];
  const earnerProfiles = earners.length ? await rows(env, `profiles?id=in.${inList(earners)}&select=id,first_name,full_name`).catch(() => []) : [];
  const earnerName = Object.fromEntries(earnerProfiles.map(p => [p.id, firstName(p)]));
  const feed = recent.map(p => {
    const n = earnerName[refOf[p.user_id]] || '';
    return { who: n ? `${n[0].toUpperCase()}.` : 'Someone', country: p.country || (p.currency === 'INR' ? 'IN' : null), currency: p.currency, earned: share(p.amount), at: p.at };
  });
  feedCache = { at: Date.now(), feed };
  return feed;
}

async function load(env, user) {
  // Everything that only needs the user id goes out at once.
  const [[profile], [earn], mine, payouts, feed] = await Promise.all([
    rows(env, `profiles?id=eq.${user.id}&select=referral_code,first_name,full_name&limit=1`),
    rows(env, `web_earn_profiles?user_id=eq.${user.id}&select=*&limit=1`),
    rows(env, `referrals?referrer_id=eq.${user.id}&select=referee_id,created_at&order=created_at.desc&limit=1000`),
    // Payouts: what was asked for or already sent comes off the balance; rejected requests don't.
    rows(env, `web_earn_payout_requests?user_id=eq.${user.id}&select=id,amounts,status,created_at,paid_at&order=created_at.desc&limit=50`),
    payoutFeed(env).catch(() => []),
  ]);
  const code = profile?.referral_code ? String(profile.referral_code).toUpperCase() : null;

  // Then what depends on the code and on your friends.
  const friendIds = mine.map(r => r.referee_id).filter(Boolean);
  const [clicks, friendProfiles, friendPays] = await Promise.all([
    code ? rows(env, `web_funnel_events?ref_code=eq.${code}&event=in.(ref_link_click,sheet_link_click)&select=event,visitor_id,source&limit=20000`) : [],
    friendIds.length ? rows(env, `profiles?id=in.${inList(friendIds)}&select=id,first_name,full_name`) : [],
    paymentsOf(env, friendIds),
  ]);
  const nameOf = Object.fromEntries(friendProfiles.map(p => [p.id, firstName(p)]));
  const paidBy = {};
  const totals = {};
  for (const p of friendPays) {
    (paidBy[p.user_id] ??= []).push(p);
    const t = (totals[p.currency] ??= { paid: 0, earned: 0 });
    t.paid += p.amount; t.earned += share(p.amount);
  }

  const balance = {};
  for (const [cur, t] of Object.entries(totals)) balance[cur] = t.earned;
  for (const r of payouts) if (r.status !== 'rejected') for (const [cur, v] of Object.entries(r.amounts || {})) balance[cur] = (balance[cur] || 0) - Number(v || 0);
  for (const cur of Object.keys(balance)) if (balance[cur] <= 0) delete balance[cur];

  return {
    code,
    sharePercent: SHARE_PERCENT,
    balance,
    payouts: payouts.map(r => ({ id: r.id, amounts: r.amounts, status: r.status, createdAt: r.created_at, paidAt: r.paid_at })),
    profile: publicProfile(earn),
    stats: {
      clicks: clicks.length,
      clickPeople: new Set(clicks.map(c => c.visitor_id).filter(Boolean)).size,
      sheetClicks: clicks.filter(c => c.event === 'sheet_link_click').length,
      joined: mine.length,
      paid: Object.keys(paidBy).length,
      payments: friendPays.length,
      totals,
    },
    friends: mine.slice(0, 100).map(r => ({
      name: nameOf[r.referee_id] || 'A friend',
      joinedAt: r.created_at,
      paid: !!paidBy[r.referee_id],
      earned: (paidBy[r.referee_id] || []).reduce((m, p) => ({ ...m, [p.currency]: (m[p.currency] || 0) + share(p.amount) }), {}),
    })),
    feed,
  };
}

async function logEvent(env, request, event, source, userId) {
  const row = { event, source, user_id: userId, path: '/app/earn', country: (request.cf && request.cf.country) || null };
  await db(env, 'web_funnel_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) }).catch(() => {});
}

async function save(env, userId, fields) {
  const now = new Date().toISOString();
  const r = await db(env, 'web_earn_profiles?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ user_id: userId, ...fields, updated_at: now }),
  });
  if (!r.ok) throw new Error(`earn save ${r.status} ${await r.text()}`);
  const [row] = await r.json();
  return row;
}

export async function onRequestGet({ request, env }) {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Sign in again.' }, 401);
  try {
    return json(await load(env, user));
  } catch (e) {
    console.error('earn load', e?.message || e);
    return json({ error: 'Couldn\'t load your earnings. Try again in a minute.' }, 502);
  }
}

export async function onRequestPost({ request, env }) {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Sign in again.' }, 401);
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  try {
    if (b.action === 'onboard') {
      if (!SEGMENTS.has(b.segment)) return json({ error: 'Pick one option.' }, 400);
      const college = b.segment === 'student' ? clean(b.college, 160) : '';
      if (b.segment === 'student' && college.length < 2) return json({ error: 'Tell us your college.' }, 400);
      const year = Number(b.grad_year);
      const row = await save(env, user.id, {
        segment: b.segment, college: college || null,
        grad_year: b.segment === 'student' && Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : null,
        onboarded_at: new Date().toISOString(),
      });
      await logEvent(env, request, 'earn_onboarded', b.segment, user.id);
      return json({ profile: publicProfile(row) });
    }
    if (b.action === 'payout') {
      const fields = payoutFields(b);
      if (fields.error) return json({ error: fields.error }, 400);
      const row = await save(env, user.id, { ...fields, payout_updated_at: new Date().toISOString() });
      await logEvent(env, request, 'earn_payout_saved', fields.payout_method, user.id);
      return json({ profile: publicProfile(row) });
    }
    if (b.action === 'request_payout') {
      const data = await load(env, user);
      const [earn] = await rows(env, `web_earn_profiles?user_id=eq.${user.id}&select=*&limit=1`);
      if (!earn?.payout_method) return json({ error: 'Add your UPI or bank details first.' }, 400);
      if (data.payouts.some(p => p.status === 'requested')) return json({ error: 'You already have a payout on its way. It goes out with this week\'s payouts.' }, 409);
      if (!Object.keys(data.balance).length) return json({ error: 'Nothing to pay out yet. You earn when a friend who joined with your link pays.' }, 400);
      const payout = { method: earn.payout_method, payee_name: earn.payee_name, upi_id: earn.upi_id, ifsc: earn.ifsc, account_number: earn.account_number, routing_number: earn.routing_number, account_type: earn.account_type, bank_name: earn.bank_name };
      const r = await db(env, 'web_earn_payout_requests', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: user.id, amounts: data.balance, payout }) });
      if (!r.ok) throw new Error(`payout request ${r.status}`);
      await logEvent(env, request, 'earn_payout_request', Object.keys(data.balance).join('+'), user.id);
      return json(await load(env, user));
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('earn save', e?.message || e);
    return json({ error: 'Couldn\'t save that. Try again in a minute.' }, 502);
  }
}
