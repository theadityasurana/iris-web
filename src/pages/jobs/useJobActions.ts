/**
 * Apply / skip / save — the same order of operations as the app's swipe
 * handler: charge first (paid credit or free swipe), and only a charged swipe
 * becomes a live_application_queue row.
 */
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@web/auth/AuthProvider';
import { useApplications, useEntitlements, useFreeSwipes, useSubscription } from '@web/lib/queries';
import { experimentQuery, experimentSettingsQuery, paywallFreeFrom, usePaywallFreeApplications, useExperimentVariant } from '@web/lib/experiment';
import { REGION_QUERY, africaAllowanceQuery, useAfricaAllowance, useHasTopup, useRegion, useWebPlan, webPlanUsable } from '@web/lib/webBilling';
import { AF_FREE_APPLICATIONS } from '@/lib/billing';
import { supabase } from '@/lib/supabase';
import { canApply } from '@/lib/entitlements';
import { decrementApplicationCount } from '@/lib/subscription';
import { useDailySwipe as consumeFreeSwipe } from '@/lib/daily-swipes';
import { freeSpendableCredits } from '@web/lib/topupCredits.mjs';
import { addToLiveApplicationQueue, fetchUserApplications, incrementRightSwipe, saveJob } from '@/lib/jobs';
import { FIRST_APPLY_EVENT, type FirstApplyDetail } from '@web/pages/jobs/FirstApplyShow';
import { recordSwipe, useSwipeCap } from '@web/lib/swipeCap';
import type { Job } from '@/types';

export type ApplyOutcome = 'applied' | 'no-credits' | 'failed' | 'capped';

const firstApplyKey = (userId: string) => `iris_first_apply_seen_${userId}`;

/** True only for someone with no earlier applications, once per device. */
async function isFirstApplication(userId: string, cached: unknown[] | undefined) {
  try {
    if (localStorage.getItem(firstApplyKey(userId))) return false;
    const earlier = cached ?? await fetchUserApplications(userId);
    localStorage.setItem(firstApplyKey(userId), '1');
    return earlier.length === 0;
  } catch { return false; }
}

export function useJobActions() {
  const { userId, profile, addSwipedJobId } = useAuth();
  const entitlements = useEntitlements();
  const { data: sub } = useSubscription();
  const { data: free } = useFreeSwipes();
  const { data: hasTopup } = useHasTopup();
  const qc = useQueryClient();
  const navigate = useNavigate();
  // Daily application limit (set in the NextQuark dashboard): on a break, nothing can be applied.
  const cap = useSwipeCap();
  const capped = cap.enabled && cap.locked;
  // Out of swipes/credits: the outcome page first; its buttons lead to /app/plans.
  const goToPlans = () => navigate('/app/upgrade');

  const wallet = Math.max(0, sub?.credits_remaining ?? 0);
  const freeLeft = freeSpendableCredits({ dailyRemaining: free?.remaining ?? 0, walletRemaining: wallet, hasTopup: !!hasTopup });
  const { data: webPlan } = useWebPlan();
  const webCredits = webPlanUsable(webPlan) ? webPlan.credits_remaining : 0;
  const { data: region } = useRegion();
  const paying = webCredits > 0 || entitlements.usesCredits || (!!hasTopup && wallet > 0);
  const { data: cachedApps } = useApplications();
  // Africa (website only): a free user gets the onboarding application plus earned credits, then must pay.
  const { data: variant } = useExperimentVariant();
  // Africa and the "pay after first application" test group: the onboarding application
  // (plus anything earned) is free, then the paywall.
  const firstOnly = region === 'AF' || variant === 'paywall';
  const paywallFree = usePaywallFreeApplications();
  const freeBase = region === 'AF' ? AF_FREE_APPLICATIONS : paywallFree;
  const { data: allowance = freeBase } = useAfricaAllowance(firstOnly, freeBase);
  const africaLocked = firstOnly && !paying && (cachedApps?.length ?? 0) >= allowance;

  const apply = useCallback(async (job: Job): Promise<ApplyOutcome> => {
    if (!userId || !profile) return 'failed';
    if (capped) return 'capped';
    if (webCredits <= 0 && !canApply(entitlements, freeLeft)) { goToPlans(); return 'no-credits'; }
    if (!paying) {
      const r = region ?? await qc.fetchQuery(REGION_QUERY).catch(() => 'INTL');
      const v = variant !== undefined ? variant : await qc.fetchQuery(experimentQuery(userId)).catch(() => null);
      if (r === 'AF' || v === 'paywall') {
        // Always read fresh: the cached list can lag right after the onboarding application.
        const earlier = await fetchUserApplications(userId).catch(() => cachedApps ?? []);
        const base = r === 'AF' ? AF_FREE_APPLICATIONS : paywallFreeFrom(await qc.fetchQuery(experimentSettingsQuery).catch(() => null));
        const limit = await qc.fetchQuery(africaAllowanceQuery(userId, base)).catch(() => base);
        if (earlier.length >= limit) { goToPlans(); return 'no-credits'; }
      }
    }

    // Website credits are spent first and live in their own table.
    let charged = false;
    if (webCredits > 0) {
      const { data, error } = await supabase.rpc('consume_web_credit');
      charged = !error && data === true;
      qc.invalidateQueries({ queryKey: ['web-plan', userId] });
    }
    if (!charged && canApply(entitlements, freeLeft)) {
      charged = entitlements.usesCredits ? await decrementApplicationCount(userId) : await consumeFreeSwipe(userId);
    }
    if (!charged && hasTopup && wallet > 0) {
      charged = await consumeFreeSwipe(userId);
    }
    qc.invalidateQueries({ queryKey: ['subscription-status', userId] });
    qc.invalidateQueries({ queryKey: ['daily-swipes', userId] });
    if (!charged) { goToPlans(); return 'no-credits'; }

    const first = await isFirstApplication(userId, qc.getQueryData<unknown[]>(['user-applications', userId]));
    addSwipedJobId(job.id);
    incrementRightSwipe(job.id).catch(() => {});
    const ok = await addToLiveApplicationQueue(userId, job, profile);
    qc.invalidateQueries({ queryKey: ['user-applications', userId] });
    if (ok) void recordSwipe(qc, userId, 'apply');
    if (ok && first) {
      const detail: FirstApplyDetail = { title: job.jobTitle, company: job.companyName, logo: job.companyLogo, website: job.companyWebsite, portalUrl: job.portalUrl };
      window.dispatchEvent(new CustomEvent(FIRST_APPLY_EVENT, { detail }));
    }
    return ok ? 'applied' : 'failed';
  }, [userId, profile, entitlements, freeLeft, webCredits, paying, region, variant, cachedApps, addSwipedJobId, qc, capped, hasTopup, wallet]);

  const skip = useCallback((job: Job) => {
    addSwipedJobId(job.id);
    if (cap.enabled) void recordSwipe(qc, userId, 'skip');
  }, [addSwipedJobId, cap.enabled, qc, userId]);

  const save = useCallback(async (job: Job) => {
    addSwipedJobId(job.id);
    if (!userId) return false;
    const ok = await saveJob(userId, job.id);
    qc.invalidateQueries({ queryKey: ['saved-jobs', userId] });
    if (cap.enabled) void recordSwipe(qc, userId, 'save');
    return ok;
  }, [userId, addSwipedJobId, qc, cap.enabled]);

  /** Same pre-check apply() runs first; lets the UI skip the applying animation when it would just open the paywall. */
  const hasCredits = (webCredits > 0 || canApply(entitlements, freeLeft)) && !africaLocked;

  return { apply, hasCredits, capped, cap, skip, save, entitlements, freeLeft, freeResetAt: free?.resetAt ?? 0 };
}
