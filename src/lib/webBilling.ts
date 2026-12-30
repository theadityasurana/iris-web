/**
 * Website-only billing. Dodo Payments for most buyers; Razorpay for new buyers in India
 * (the server decides, see functions/_lib/razorpay.js). Independent of the app's
 * Apple/Google subscriptions. Credits go to the shared wallet.
 */
import { useQuery } from '@tanstack/react-query';
import { getPromoCode } from '@web/lib/promo';
import { markDodoCheckoutPending, resetAbandonSurvey } from '@web/lib/checkoutAbandon';
import { useExperimentVariant, usePaywallFreeApplications } from '@web/lib/experiment';
import { useAuth } from '@web/auth/AuthProvider';
import { useApplications, useEntitlements, useFreeSwipes, useSubscription } from '@web/lib/queries';
import { supabase } from '@/lib/supabase';
import { freeSwipesPerCycle } from '@/lib/daily-swipes';
import { freeSpendableCredits } from '@web/lib/topupCredits.mjs';
import { getPlanDisplayName } from '@/lib/subscription';
import { AF_FREE_APPLICATIONS, type WebPricingRegion } from '@/lib/billing';
import { rc } from '@/lib/remote-config';

export interface WebPlan {
  plan: 'starter' | 'pro' | 'ultra' | 'trial';
  period: 'monthly' | 'quarterly' | 'biweekly';
  status: 'active' | 'on_hold' | 'cancelled' | 'expired';
  credits_remaining: number;
  credits_limit: number;
  current_period_end: string | null;
  provider?: 'dodo' | 'razorpay';
}

/** Trial gets Starter's features; its credits come from its own 14-day cycle. */
export const webPlanTier = (plan: WebPlan['plan']): 'starter' | 'pro' | 'ultra' => (plan === 'trial' ? 'starter' : plan);
export const webPlanName = (plan: WebPlan['plan']) => (plan === 'trial' ? 'Trial' : getPlanDisplayName(plan));
export const webPeriodName = (period: WebPlan['period']) => (period === 'biweekly' ? 'every 14 days' : period);

export function webPlanUsable(p: WebPlan | null | undefined): p is WebPlan {
  if (!p || (p.status !== 'active' && p.status !== 'cancelled')) return false;
  return !p.current_period_end || new Date(p.current_period_end).getTime() > Date.now();
}

export function useWebPlan() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['web-plan', userId],
    enabled: !!userId,
    staleTime: 60_000,
    // Before the billing table exists this simply returns no plan.
    queryFn: async (): Promise<WebPlan | null> => {
      await authedPost('/api/dodo/sync').catch(() => null);
      const { data, error } = await supabase.from('web_subscriptions').select('plan, period, status, credits_remaining, credits_limit, current_period_end, provider').eq('user_id', userId!).maybeSingle();
      return error ? null : (data as WebPlan | null);
    },
  });
}

/** Website Lifetime plan (one-time Dodo payment, or granted by the team). Null when not a member. */
export interface LifetimeMember { source: 'dodo' | 'granted' | 'razorpay'; granted_at: string }

export function useLifetime() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['web-lifetime', userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<LifetimeMember | null> => {
      const { data, error } = await supabase.from('web_lifetime_members').select('source, granted_at').eq('user_id', userId!).maybeSingle();
      return error ? null : (data as LifetimeMember | null);
    },
  });
}

/** Lifetime price: ₹15,000 in India, $299 everywhere else. Display only; Dodo holds the real price. */
export const LIFETIME_PRICE = { IN: { currency: '₹', price: 15000 }, INTL: { currency: '$', price: 299 }, AF: { currency: '$', price: 299 } } as const;
/** India-only top-up: ₹7.50 a credit, 10 to 75 in steps of 5. */
export const TOPUP = { perCredit: 7.5, min: 10, max: 75, step: 5 } as const;

export function useHasTopup() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['web-topup', userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc('has_web_topup');
      return !error && data === true;
    },
  });
}

export function useCredits() {
  const ent = useEntitlements();
  const { data: sub } = useSubscription();
  const { data: free } = useFreeSwipes();
  const { data: web } = useWebPlan();
  const { data: hasTopup } = useHasTopup();
  const { data: region } = useRegion();
  const { data: apps } = useApplications();
  const { data: variant } = useExperimentVariant();
  // Africa, and the "pay after first application" test group, share the same rule.
  const firstOnly = region === 'AF' || variant === 'paywall';
  const paywallFree = usePaywallFreeApplications();
  // Africa keeps its own fixed free count; the test group's comes from the dashboard.
  const freeBase = region === 'AF' ? AF_FREE_APPLICATIONS : paywallFree;
  const { data: allowance } = useAfricaAllowance(firstOnly, freeBase);
  const webLeft = webPlanUsable(web) ? web.credits_remaining : 0;
  const wallet = Math.max(0, sub?.credits_remaining ?? 0);
  let base = ent.usesCredits
    ? ent.creditsRemaining
    : freeSpendableCredits({ dailyRemaining: free?.remaining ?? freeSwipesPerCycle(), walletRemaining: wallet, hasTopup: !!hasTopup });
  const paid = ent.usesCredits || webLeft > 0 || (!!hasTopup && wallet > 0);
  // Free applications a free user gets this cycle (bonus credits can push it higher).
  let freeLimit = Math.max(freeSwipesPerCycle(), base);
  // Africa: free users get the onboarding application plus any credits they earned, then pay.
  if (firstOnly && !paid) {
    freeLimit = allowance ?? freeBase;
    base = Math.min(base, Math.max(0, freeLimit - (apps?.length ?? 0)));
  }
  return { left: base + webLeft, webLeft, freeLimit, noun: paid ? 'credits' : 'free applications' };
}

async function authHeader() {
  const { data } = await supabase.auth.getSession();
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` };
}

async function authedPost<T = any>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, { method: 'POST', headers: await authHeader(), body: body ? JSON.stringify(body) : undefined });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
  return out;
}

type CheckoutStart =
  | { provider: 'dodo'; url: string; sessionId?: string | null }
  | { provider: 'razorpay'; purchase: 'subscription' | 'lifetime' | 'topup'; amount: number; listAmount: number; percent: number | null; checkout: Record<string, unknown> };

/** Dodo: on the way to Dodo's page. Razorpay: go to the Iris checkout page at `path`. */
export type CheckoutResult = { done: 'redirect' } | { done: 'checkout'; path: string };

/** The Iris checkout page (Razorpay buyers) for a plan. */
export function checkoutPath(plan: string, period: string, extra: Record<string, unknown> = {}) {
  const q = new URLSearchParams({ plan, period });
  if (extra.credits) q.set('credits', String(extra.credits));
  return `/app/checkout?${q}`;
}

/**
 * Starts a purchase. Razorpay buyers (new buyers in India) go to the Iris
 * checkout page; everyone else is sent to Dodo's payment page. A saved partner code goes along.
 */
export async function startCheckout(plan: string, period: string, extra: Record<string, unknown> = {}, provider?: 'dodo' | 'razorpay'): Promise<CheckoutResult> {
  if (provider === 'razorpay') return { done: 'checkout', path: checkoutPath(plan, period, extra) };
  const start = await authedPost<CheckoutStart>('/api/dodo/checkout', { plan, period, promo: getPromoCode(), ...extra });
  if (start.provider === 'razorpay') return { done: 'checkout', path: checkoutPath(plan, period, extra) };
  if (!start.url) throw new Error('Could not start checkout. Please try again.');
  // Confirmed on return (Plans page), so remember the session if Dodo omits payment_id.
  if (start.sessionId) { try { sessionStorage.setItem('iris-dodo-session', start.sessionId); } catch { /* private mode */ } }
  resetAbandonSurvey();
  markDodoCheckoutPending();
  window.location.href = start.url;
  return { done: 'redirect' };
}

let razorpayScript: Promise<void> | null = null;
/** The Razorpay Checkout script, loaded once (the checkout page warms it on open). */
export function loadRazorpay(): Promise<void> {
  if ((window as any).Razorpay) return Promise.resolve();
  razorpayScript ??= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = 'https://checkout.razorpay.com/v1/checkout.js';
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => { razorpayScript = null; reject(new Error('Could not load the payment window. Check your connection and try again.')); };
    document.head.appendChild(el);
  });
  return razorpayScript;
}

export type RazorpayResult = { done: 'paid'; granted: boolean; purchase: 'subscription' | 'lifetime' | 'topup' } | { done: 'dismissed' };

/** Iris checkout page: creates the Razorpay purchase and opens Razorpay's payment window over the page. */
export async function payWithRazorpay(plan: string, period: string, extra: Record<string, unknown> = {}): Promise<RazorpayResult> {
  const [start] = await Promise.all([
    authedPost<CheckoutStart>('/api/dodo/checkout', { plan, period, promo: getPromoCode(), ...extra }),
    loadRazorpay(),
  ]);
  if (start.provider !== 'razorpay') {
    // Shouldn't happen (this buyer pays through Dodo): send them there instead.
    if (start.url) {
      resetAbandonSurvey();
      markDodoCheckoutPending();
      window.location.href = start.url;
    }
    return { done: 'dismissed' };
  }
  return new Promise((resolve, reject) => {
    const rzp = new (window as any).Razorpay({
      ...start.checkout,
      handler: async (resp: Record<string, string>) => {
        // Paid: the server verifies and grants it now (the webhook is the backup).
        const out = await authedPost<{ status: string }>('/api/razorpay/verify', resp).catch(() => ({ status: 'pending' }));
        resolve({ done: 'paid', purchase: start.purchase, granted: out.status === 'granted' });
      },
      modal: { ondismiss: () => resolve({ done: 'dismissed' }) },
    });
    try { rzp.open(); } catch (e) { reject(e); }
  });
}

export const openBillingPortal = () => authedPost<{ url: string }>('/api/dodo/portal');
/** Razorpay plans: cancel at the end of the paid cycle (there is no Razorpay portal). */
export const cancelRazorpayPlan = () => authedPost<{ status: string; endsAt?: string | null }>('/api/razorpay/cancel');

/** Who this buyer pays through, and whether `code` gives a discount there. */
export function useBillingProvider(code: string | null = null, once = false) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['billing-provider', userId, code, once],
    enabled: !!userId,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<{ provider: 'dodo' | 'razorpay'; promo: { code: string; percent: number } | null }> => {
      try {
        const q = new URLSearchParams();
        if (code) q.set('code', code);
        if (once) q.set('once', '1');
        const res = await fetch(`/api/razorpay/provider${q.size ? `?${q}` : ''}`, { headers: await authHeader() });
        if (res.ok) return await res.json();
      } catch { /* fall through */ }
      return { provider: 'dodo', promo: null };
    },
  });
}

/** After Dodo checkout: ask the server to confirm the payment and grant it. */
export async function confirmOneTime(sessionId: string | null, paymentId: string | null, subscriptionId: string | null = null): Promise<string> {
  const res = await fetch('/api/dodo/confirm', { method: 'POST', headers: await authHeader(), body: JSON.stringify({ sessionId, paymentId, subscriptionId }) });
  const out = await res.json().catch(() => ({}));
  return out.status || 'pending';
}

export async function fetchRegion(): Promise<WebPricingRegion> {
  try {
    const res = await fetch('/api/dodo/checkout');
    if (res.ok) { const { region } = await res.json(); if (region === 'IN' || region === 'INTL' || region === 'AF') return region; }
  } catch { /* fall through to the local guess */ }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'IN';
  return tz.startsWith('Africa/') ? 'AF' : 'INTL';
}

export const REGION_QUERY = { queryKey: ['pricing-region'], queryFn: fetchRegion, staleTime: 60 * 60_000 } as const;

/** The visitor's pricing region, decided server-side from their IP (Cloudflare). */
export function useRegion() {
  return useQuery(REGION_QUERY);
}

/**
 * Africa (website only): free applications = the onboarding one + credits earned
 * from referrals and social follows. Read from existing columns; nothing is written.
 */
export async function fetchAfricaAllowance(userId: string, base: number = AF_FREE_APPLICATIONS): Promise<number> {
  const limits = rc('limits');
  const [{ data: p }, { count }] = await Promise.all([
    supabase.from('profiles').select('referral_swipes_earned, followed_instagram, followed_twitter, followed_linkedin').eq('id', userId).maybeSingle(),
    supabase.from('referrals').select('id', { count: 'exact', head: true }).eq('referee_id', userId),
  ]);
  const follows = p ? [p.followed_instagram, p.followed_twitter, p.followed_linkedin].filter(Boolean).length : 0;
  const earned = (p?.referral_swipes_earned ?? 0) + follows * (limits.social_follow_reward ?? 0) + ((count ?? 0) > 0 ? (limits.referral_reward_referee ?? 0) : 0);
  return base + Math.max(0, earned);
}

/** `base` = the free applications before earned credits (Africa: 1; paywall test group: dashboard setting). */
export const africaAllowanceQuery = (userId: string, base: number = AF_FREE_APPLICATIONS) => ({ queryKey: ['af-allowance', userId, base], queryFn: () => fetchAfricaAllowance(userId, base), staleTime: 60_000 });

export function useAfricaAllowance(enabled: boolean, base: number = AF_FREE_APPLICATIONS) {
  const { userId } = useAuth();
  return useQuery({ ...africaAllowanceQuery(userId ?? '', base), enabled: enabled && !!userId });
}
