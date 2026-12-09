/**
 * Influencer referral tracking. Partners (name, promo code, private URL slug)
 * live in web_referral_partners. Sales come straight from Dodo: every
 * subscription records the discount it was bought with, and each discount has
 * a code, so a partner's buyers are the subscriptions carrying their code.
 * Razorpay (India, from 10 Dec 2026) mirrors the same codes: its purchases are the first
 * captured payment of each Razorpay subscription with promo_code set (web_razorpay_payments).
 */
import { dodo, db, json } from './dodo.js';

const CACHE_KEY = 'https://irisjobs.live/__cache/referral-sales-v4';
/** Reference rate for turning Razorpay rupees into the USD the partner numbers use. */
export const INR_PER_USD = 88;
const CACHE_SECONDS = 60;
const PAGE_SIZE = 100;
const MAX_PAGES = 50;
/** Subscriptions that never got a first successful payment are not purchases. */
const NOT_BOUGHT = new Set(['pending', 'failed']);
const DAY = 24 * 60 * 60 * 1000;

export const normCode = c => String(c || '').trim().toUpperCase();
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,63}$/;

export function slugify(name) {
  const base = String(name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'partner';
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 5);
  return `${base}-${rand}`;
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The admin page sends the password in X-Admin-Key. No key configured means no admin access at all. */
export function isAdmin(request, env) {
  const key = env.REFERRAL_ADMIN_KEY;
  return !!key && safeEqual(request.headers.get('X-Admin-Key') || '', key);
}

async function listAll(env, path) {
  const out = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await dodo(env, `${path}${sep}page_size=${PAGE_SIZE}&page_number=${page}`);
    if (!res.ok) throw new Error(`dodo ${path} ${res.status}`);
    const { items = [] } = await res.json();
    out.push(...items);
    if (items.length < PAGE_SIZE) break;
  }
  return out;
}

/** product_id -> { plan, period, region }, read from the DODO_PRODUCT_* env vars. */
function productMap(env) {
  const map = {};
  for (const [k, v] of Object.entries(env)) {
    const m = /^DODO_PRODUCT_([A-Z]+)_([A-Z]+)_([A-Z]+)$/.exec(k);
    if (m && typeof v === 'string') map[v] = { plan: m[1].toLowerCase(), period: m[2].toLowerCase(), region: m[3] };
  }
  return map;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Pure: what actually reached you from one payment, in USD cents: payment minus tax minus Dodo fees. */
export function netFromLedger(entries) {
  if (!entries?.length) return null;
  return entries.reduce((n, e) => n + (e.is_credit ? 1 : -1) * (e.usd_equivalent_amount ?? 0), 0);
}

/** Net USD for one payment from Dodo's balance ledger. Settled fees never change, so it is cached for a week. */
async function netUsdCents(env, paymentId) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = `https://irisjobs.live/__cache/dodo-ledger-v1/${encodeURIComponent(paymentId)}`;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return (await hit.json()).net;
  }
  try {
    const res = await dodo(env, `/balances/ledger?reference_object_id=${encodeURIComponent(paymentId)}&page_size=50`);
    if (!res.ok) return null;
    const net = netFromLedger((await res.json()).items);
    // An empty ledger means the payment hasn't settled yet; don't cache that.
    if (cache && net !== null) await cache.put(key, new Response(JSON.stringify({ net }), { headers: { 'Cache-Control': 'max-age=604800' } }));
    return net;
  } catch {
    return null;
  }
}

/**
 * Pure: the one purchase payment per subscription. Dodo marks it
 * charge_type "new"; if that's missing, the earliest payment is the purchase.
 * A refunded purchase stays the purchase, so a renewal never takes its place.
 */
export function firstPayments(payments, subOf = p => p.subscription_id) {
  const bySub = new Map();
  for (const p of payments) {
    const sub = subOf(p);
    if (!sub) continue;
    const cur = bySub.get(sub);
    const better = !cur
      || (p.charge_type === 'new' && cur.charge_type !== 'new')
      || ((p.charge_type === 'new') === (cur.charge_type === 'new') && new Date(p.created_at) < new Date(cur.created_at));
    if (better) bySub.set(sub, p);
  }
  return [...bySub.values()];
}

/**
 * Pure: Razorpay partner purchases from ledger rows and plan rows. Net is in USD cents:
 * (paid - Razorpay fee - refunded) in paise / INR_PER_USD; null while the fee isn't known.
 */
export function razorpaySales(payments, subs) {
  const statusOf = Object.fromEntries((subs || []).map(s => [s.razorpay_subscription_id, s.status]));
  return (payments || []).filter(p => p.promo_code && p.subscription_id).map(p => {
    const left = (p.amount || 0) - (p.amount_refunded || 0);
    return {
      id: p.payment_id, subscriptionId: p.subscription_id, code: normCode(p.promo_code), createdAt: p.created_at,
      plan: p.plan, period: p.period, status: statusOf[p.subscription_id] || 'active',
      amount: p.amount || 0, currency: p.currency || 'INR',
      refund: p.status === 'refunded' ? 'full' : p.status === 'partially_refunded' ? 'partial' : null,
      netUsd: p.fee === null || p.fee === undefined ? null : Math.round(Math.max(0, left - p.fee) / INR_PER_USD),
    };
  });
}

async function loadRazorpaySales(env) {
  const [pays, subs] = await Promise.all([
    db(env, 'web_razorpay_payments?kind=eq.subscription&charge_type=eq.new&promo_code=not.is.null&status=in.(captured,partially_refunded,refunded)'
      + '&select=payment_id,subscription_id,promo_code,created_at,plan,period,amount,amount_refunded,fee,currency,status&limit=5000'),
    db(env, 'web_subscriptions?provider=eq.razorpay&select=razorpay_subscription_id,status&limit=5000'),
  ]);
  if (!pays.ok || !subs.ok) return [];
  return razorpaySales(await pays.json(), await subs.json());
}

/** Discounts, subscriptions and payments from Dodo (plus Razorpay purchases), cached for a minute so public pages can't hammer the API. */
export async function loadSales(env, { fresh = false } = {}) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache && !fresh) {
    const hit = await cache.match(CACHE_KEY);
    if (hit) return hit.json();
  }
  const [discounts, subscriptions, payments, razorpay] = await Promise.all([
    listAll(env, '/discounts'),
    listAll(env, '/subscriptions'),
    listAll(env, '/payments?status=succeeded'),
    loadRazorpaySales(env).catch(e => { console.error('razorpay sales failed', e?.message || e); return []; }),
  ]);
  const products = productMap(env);
  const codedSubs = new Set(subscriptions.filter(s => s.discount_id || s.discounts?.length).map(s => s.subscription_id));
  const subOf = p => p.subscription_id || p.subscription_ids?.[0] || null;
  // Influencers are paid on the purchase only, never renewals or plan changes.
  const firsts = firstPayments(payments.filter(p => codedSubs.has(subOf(p))), subOf);
  const codedPayments = firsts.filter(p => p.refund_status !== 'full');
  const nets = await mapLimit(codedPayments, 5, p => netUsdCents(env, p.payment_id));
  const netById = Object.fromEntries(codedPayments.map((p, i) => [p.payment_id, nets[i]]));
  const data = {
    fetchedAt: new Date().toISOString(),
    discounts: discounts.map(d => ({ id: d.discount_id, code: normCode(d.code), timesUsed: d.times_used ?? 0, type: d.type, amount: d.amount })),
    subscriptions: subscriptions.map(s => {
      const meta = s.metadata || {};
      const prod = products[s.product_id] || {};
      const ids = new Set([s.discount_id, ...(s.discounts || []).map(d => d.discount_id)].filter(Boolean));
      return {
        id: s.subscription_id,
        createdAt: s.created_at,
        status: s.status,
        plan: meta.plan || prod.plan || null,
        period: meta.period || prod.period || null,
        region: meta.region || prod.region || null,
        discountIds: [...ids],
      };
    }),
    payments: firsts.map(p => ({
      id: p.payment_id, subscriptionId: subOf(p), createdAt: p.created_at, amount: p.total_amount || 0, currency: p.currency,
      refund: p.refund_status || null, netUsd: netById[p.payment_id] ?? null,
    })),
    razorpay,
  };
  if (cache) {
    await cache.put(CACHE_KEY, new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${CACHE_SECONDS}` } }));
  }
  return data;
}

/**
 * Pure: one partner's numbers from the sales snapshot. Money is in USD cents:
 * net = what reached you after tax and Dodo fees, on the purchase payment
 * only (renewals don't count) of subscribers who used the code; earned = net x share.
 */
export function partnerStats(partner, sales, now = Date.now()) {
  const pct = Number(partner.commission_percent ?? 0);
  const paid = Number(partner.paid_out_cents ?? 0);
  const discount = sales.discounts.find(d => d.code === normCode(partner.promo_code));
  const empty = {
    discountFound: !!discount, timesUsed: discount?.timesUsed ?? 0, buyers: 0, active: 0, last7: 0, last30: 0, byPlan: {}, revenue: {}, recent: [], monthly: [],
    payments: 0, unsettled: 0, netCents: 0, commissionPercent: pct, earnedCents: 0, paidCents: paid, dueCents: 0,
  };
  if (!discount) return empty;

  // Razorpay purchases with the same code count like Dodo ones.
  const rzp = (sales.razorpay || []).filter(r => r.code === normCode(partner.promo_code));
  const subs = [
    ...sales.subscriptions.filter(s => s.discountIds.includes(discount.id) && !NOT_BOUGHT.has(s.status)),
    ...rzp.map(r => ({ id: r.subscriptionId, createdAt: r.createdAt, status: r.status, plan: r.plan, period: r.period, region: 'IN', discountIds: [] })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const subIds = new Set(subs.map(s => s.id));
  const stats = { ...empty, buyers: subs.length };
  const months = {};
  for (const s of subs) {
    const t = new Date(s.createdAt).getTime();
    if (s.status === 'active') stats.active++;
    if (now - t <= 7 * DAY) stats.last7++;
    if (now - t <= 30 * DAY) stats.last30++;
    const plan = s.plan || 'other';
    stats.byPlan[plan] = (stats.byPlan[plan] || 0) + 1;
    const m = s.createdAt?.slice(0, 7);
    if (m) months[m] = (months[m] || 0) + 1;
  }
  const netBySub = {};
  const earnedByMonth = {};
  for (const p of [...sales.payments, ...rzp]) {
    if (!subIds.has(p.subscriptionId) || p.refund === 'full') continue;
    stats.payments++;
    stats.revenue[p.currency] = (stats.revenue[p.currency] || 0) + p.amount;
    if (p.netUsd === null || p.netUsd === undefined) { stats.unsettled++; continue; }
    stats.netCents += p.netUsd;
    netBySub[p.subscriptionId] = (netBySub[p.subscriptionId] || 0) + p.netUsd;
    const m = p.createdAt?.slice(0, 7);
    if (m) earnedByMonth[m] = (earnedByMonth[m] || 0) + p.netUsd;
  }
  const share = c => Math.round((c * pct) / 100);
  stats.earnedCents = share(stats.netCents);
  stats.dueCents = Math.max(0, stats.earnedCents - paid);
  const allMonths = new Set([...Object.keys(months), ...Object.keys(earnedByMonth)]);
  stats.monthly = [...allMonths].sort().map(month => ({ month, count: months[month] || 0, earnedCents: share(earnedByMonth[month] || 0) }));
  stats.recent = subs.slice(0, 50).map(s => ({ date: s.createdAt, plan: s.plan, period: s.period, region: s.region, status: s.status, earnedCents: share(netBySub[s.id] || 0) }));
  return stats;
}

export async function listPartners(env, query = '') {
  const res = await db(env, `web_referral_partners?select=*&order=created_at.asc${query}`);
  if (!res.ok) throw new Error(`partners read ${res.status}`);
  return res.json();
}

export const serverError = (what, err) => {
  console.error(what, err?.message || err);
  return json({ error: 'Something went wrong loading referral data. Try again in a minute.' }, 502);
};
