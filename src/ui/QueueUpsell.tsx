/**
 * Upgrade prompts for free users. Every claim here is backed by the system:
 * - the agent dispatches Premium applications first (claim_applications
 *   orders by is_premium), and upgrading flips a user's unfinished rows to
 *   Premium (sync_queue_premium_from_profile), so waiting ones move ahead;
 * - Starter's monthly applications come from PLAN_FEATURES;
 * - reply-rate projections use the user's own applications and replies.
 * All of them render nothing for paid users.
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Hourglass, TrendingUp } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useApplications, useEntitlements } from '@web/lib/queries';
import { useCredits } from '@web/lib/webBilling';
import { PLAN_FEATURES } from '@/lib/entitlements';
import { fetchInboundEmails } from '@/lib/resend';
import { classifyEmail, type CategoryTab } from '@/lib/mail-classify';

export const STARTER_APPS = PLAN_FEATURES.starter.creditsPerMonth;
/** Same rough figure the Applications page uses for "time saved". */
export const MINUTES_PER_APPLICATION = 4;
const WAITING = new Set(['pending', 'processing']);

/** True for users with no paid plan from either the app or the website. */
export function useIsFreeUser() {
  const ent = useEntitlements();
  const { webLeft } = useCredits();
  return !ent.paid && webLeft <= 0;
}

/** Applications still waiting for the agent to send them. */
export function useWaitingCount() {
  const { data: apps = [] } = useApplications();
  return apps.filter(a => WAITING.has(a.status)).length;
}

/** Toast text after an apply: free users are told they're in the free queue. */
export const appliedMessage = (company: string, free: boolean) =>
  free ? `Applying to ${company} · free queue, Premium goes first` : `Applying to ${company}`;

export function QueueUpsell({ waiting = 0 }: { waiting?: number }) {
  if (!useIsFreeUser()) return null;
  const title = waiting > 0
    ? `${waiting} ${waiting === 1 ? 'application is' : 'applications are'} waiting in the free queue`
    : 'Free applications wait in the free queue';
  return (
    <section className="queue-upsell" aria-label="Application queue">
      <div className="queue-upsell-icon"><Hourglass /></div>
      <div className="grow">
        <div className="t-callout queue-upsell-title">{title}</div>
        <p className="t-caption">Iris sends Premium applications first. Free ones go out when the queue clears. Upgrade and {waiting > 0 ? 'yours move' : 'every application moves'} to the front.</p>
      </div>
      <Link to="/app/plans" className="btn sm">Skip the queue<ArrowRight /></Link>
    </section>
  );
}

/** Mail that counts as a company replying (replies from people, not promotions or codes). */
const REPLY_TABS = new Set<CategoryTab>(['Primary', 'Updates', 'Reminder', 'Onboarding', 'Assessment', 'Interview', 'Job Offers', 'Rejection']);

/** The user's own reply rate, projected onto Starter's volume. Null until there's enough to say. */
export function useReplyProjection() {
  const { userId } = useAuth();
  const { data: apps = [] } = useApplications();
  const { data: mail = [] } = useQuery({
    queryKey: ['mail', 'tracker', userId], enabled: !!userId, staleTime: 2 * 60_000,
    queryFn: () => fetchInboundEmails(userId!),
  });
  return useMemo(() => {
    const sent = apps.filter(a => !WAITING.has(a.status) && a.status !== 'failed').length;
    const replies = mail.filter(m => !m.is_archived && REPLY_TABS.has(classifyEmail({ kind: 'inbound', data: m }))).length;
    if (sent < 3 || replies < 1) return null;
    return { sent, replies, projected: Math.max(1, Math.round((STARTER_APPS * replies) / sent)) };
  }, [apps, mail]);
}

export function ReplyRateUpsell({ className = '' }: { className?: string }) {
  const free = useIsFreeUser();
  const p = useReplyProjection();
  if (!free || !p) return null;
  return (
    <Link to="/app/plans" className={`reply-upsell ${className}`}>
      <TrendingUp size={16} />
      <span>
        You've had <b>{p.replies} {p.replies === 1 ? 'reply' : 'replies'}</b> from {p.sent} applications.
        At that rate, Starter's {STARTER_APPS} a month means about <b>{p.projected} replies</b>.
      </span>
    </Link>
  );
}

/** Home: how much of the free cycle is used, next to what Starter gives. */
export function FreeMeter() {
  const free = useIsFreeUser();
  const { left, freeLimit } = useCredits();
  if (!free) return null;
  const used = Math.max(0, freeLimit - left);
  const pct = freeLimit ? Math.min(100, (used / freeLimit) * 100) : 100;
  return (
    <Link to="/app/plans" className="free-meter" aria-label={`${used} of ${freeLimit} free applications used. View plans`}>
      <div className="free-meter-row">
        <span><b className="num">{used} of {freeLimit}</b> free applications used this cycle</span>
        <span className="free-meter-cta">Starter gets {STARTER_APPS}/month<ArrowRight size={14} /></span>
      </div>
      <div className="free-meter-bar"><i style={{ width: `${pct}%` }} /></div>
    </Link>
  );
}

/** Sidebar: plan status and a way out of the free queue. */
export function FreePlanCard() {
  const free = useIsFreeUser();
  const { left } = useCredits();
  if (!free) return null;
  return (
    <Link to="/app/plans" className="free-plan-card nav-text">
      <span className="t-overline">Free plan</span>
      <span className="free-plan-left">{left} free {left === 1 ? 'application' : 'applications'} left</span>
      <span className="free-plan-cta">Skip the queue<ArrowRight size={14} /></span>
    </Link>
  );
}
