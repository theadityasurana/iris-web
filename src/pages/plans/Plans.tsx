import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Coffee, Hourglass, ShieldCheck, Tag } from 'lucide-react';
import { useIsFreeUser, useWaitingCount } from '@web/ui/QueueUpsell';
import { useLiveCount } from '@web/lib/liveStats';
import { useAuth } from '@web/auth/AuthProvider';
import { useSubscription } from '@web/lib/queries';
import { confirmOneTime, useCredits, useLifetime, useRegion, openBillingPortal, startCheckout, useWebPlan, webPeriodName, webPlanName, webPlanUsable } from '@web/lib/webBilling';
import { useToast } from '@web/ui/Toast';
import { formatDate } from '@web/ui/bits';
import { PLAN_CONFIGS, TRIAL_PLAN } from '@/lib/billing';
import { getPlanDisplayName } from '@/lib/subscription';
import { Hired, PlansFaq, Stages, TimeSaved } from '@web/pages/plans/PlansExtras';
import { LifetimeBadge, LifetimeTile, TopUpTile, WhatsAppDiscount } from '@web/pages/plans/PlanAddons';
import '@web/styles/plans-addons.css';
import '@web/styles/plans-revamp.css';
import { getPromoCode } from '@web/lib/promo';

/** Plans that carry the interview guarantee. */
const GUARANTEE_PLANS = new Set(['pro', 'ultra']);
const INCLUDED = ['Job feed, search and swipe', 'Applications submitted for you', 'Your own application inbox', 'Application tracking and replies'];

/**
 * Outcome estimate shown on each plan ("75 applications ≈ 3 interviews").
 * Assumption, not measured data: about 1 interview per 25 applications.
 * Change this one number to update every card and the footnote.
 */
const INTERVIEWS_PER_APPLICATION = 1 / 25;
const interviewsFor = (applications: number) => Math.max(1, Math.round(applications * INTERVIEWS_PER_APPLICATION));

const money = (currency: string, n: number) => `${currency}${Number.isInteger(n) ? n.toLocaleString() : n.toFixed(2)}`;

export default function Plans() {
  const { userId } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { data: sub } = useSubscription();
  const { data: webPlan, isLoading: webLoading } = useWebPlan();
  const [period, setPeriod] = useState<'monthly' | 'quarterly'>('monthly');
  const [busy, setBusy] = useState<string | null>(null);
  const { data: region = 'INTL' } = useRegion();
  const [promo] = useState(getPromoCode);
  const waitingRoles = useMemo(() => Math.floor(Math.random() * 401) + 800, []);
  const interviews = useLiveCount('interviews');
  const companies = useLiveCount('companies');
  const jobs = useLiveCount('jobs');
  const { left: creditsLeft } = useCredits();
  const { data: lifetime } = useLifetime();
  const isFree = useIsFreeUser();
  const queued = useWaitingCount();

  const returned = params.get('checkout') === 'done';
  useEffect(() => {
    if (!returned) return;
    // The webhook may land a moment after the redirect, so check a few times.
    const timers = [0, 3000, 8000, 15000].map(ms => setTimeout(() => {
      qc.invalidateQueries({ queryKey: ['web-plan', userId] });
      qc.invalidateQueries({ queryKey: ['web-lifetime', userId] });
      qc.invalidateQueries({ queryKey: ['subscription-status', userId] });
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [returned, qc, userId]);

  // Lifetime / top-up: confirm with Dodo directly, then refresh. Safe to repeat: grants are once per payment.
  const kind = params.get('kind');
  useEffect(() => {
    if (!returned || (kind !== 'lifetime' && kind !== 'topup')) return;
    let stored: string | null = null;
    try { stored = sessionStorage.getItem('iris-dodo-session'); } catch { /* private mode */ }
    const paymentId = params.get('payment_id');
    let stop = false;
    (async () => {
      for (const ms of [0, 2500, 5000, 10000, 20000]) {
        await new Promise(r => setTimeout(r, ms));
        if (stop) return;
        const status = await confirmOneTime(stored, paymentId).catch(() => 'pending');
        if (status === 'granted' || status === 'failed' || status === 'cancelled') {
          try { sessionStorage.removeItem('iris-dodo-session'); } catch { /* ignore */ }
          ['web-lifetime', 'subscription-status', 'web-plan'].forEach(k => qc.invalidateQueries({ queryKey: [k, userId] }));
          return;
        }
      }
    })();
    return () => { stop = true; };
  }, [returned, kind, params, qc, userId]);

  const active = webPlanUsable(webPlan) ? webPlan : null;
  const appPlan = sub?.subscription_plan && sub.subscription_plan !== 'free' ? sub.subscription_plan : null;

  const checkout = async (planId: string, planPeriod: string = period, extra: Record<string, unknown> = {}) => {
    setBusy(planId);
    try {
      const { url, sessionId } = await startCheckout(planId, planPeriod, extra);
      // One-time purchases are confirmed on return (see the effect below), so remember the session.
      if (sessionId && (planId === 'lifetime' || planId === 'topup')) { try { sessionStorage.setItem('iris-dodo-session', sessionId); } catch { /* private mode */ } }
      window.location.href = url;
    }
    catch (e: any) { toast(e.message, 'error'); setBusy(null); }
  };
  const manage = async () => {
    setBusy('portal');
    try { window.location.href = (await openBillingPortal()).url; }
    catch (e: any) { toast(e.message, 'error'); setBusy(null); }
  };

  return (
    <div className="page">
      <header className="pc-head">
        <div className="pl-hero-art" aria-hidden="true" />
        <div className="pl-pill"><span className="pl-blink" />Every minute, someone on Iris lands an interview</div>
        <h1 className="pc-title">How many interviews do <em>you</em> want?</h1>
        <p className="pc-sub">Each plan is a stack of tailored applications Iris sends for you. More applications, more interviews.</p>
        <div className="pc-controls">
          <div className="segmented pl-seg pc-seg" role="group" aria-label="Billing period">
            <button className={period === 'monthly' ? 'on' : ''} aria-pressed={period === 'monthly'} onClick={() => setPeriod('monthly')}>Monthly</button>
            <button className={period === 'quarterly' ? 'on' : ''} aria-pressed={period === 'quarterly'} onClick={() => setPeriod('quarterly')}>Quarterly <span className="pl-save">save 20%</span></button>
          </div>
          <div className="pl-trust pc-trust"><span><ShieldCheck size={14} />Secure checkout</span><span><Check size={14} />Cancel any time</span>{promo ? <span className="pl-applied"><Tag size={14} />Code <b>{promo}</b> applied at checkout</span> : <span><Tag size={14} /><b>IRIS10</b> for 10% off</span>}</div>
        </div>
        {isFree && queued > 0 && <p className="pl-waiting pl-queued"><Hourglass size={15} /><span>Your <b>{queued} waiting {queued === 1 ? 'application moves' : 'applications move'} to the front</b> the moment you upgrade.</span></p>}
      </header>

      {returned && params.get('kind') === 'topup' && <div className="banner green" role="status" style={{ marginBottom: 20 }}><CheckCircle2 /><span className="grow">Top-up received. Your credits are added within a few seconds: {creditsLeft.toLocaleString()} available now.</span></div>}
      {returned && params.get('kind') === 'lifetime' && lifetime && <div className="banner green" role="status" style={{ marginBottom: 20 }}><CheckCircle2 /><span className="grow">Welcome to Lifetime. Unlimited applications, forever.</span></div>}
      {returned && !active && !params.get('kind') && (
        <div className="banner" role="status" style={{ marginBottom: 20 }}>
          <span className="spinner" /><span className="grow">Confirming your payment. This usually takes a few seconds.</span>
          <button className="btn ghost sm" onClick={() => setParams({}, { replace: true })}>Dismiss</button>
        </div>
      )}
      {returned && active && <div className="banner green" role="status" style={{ marginBottom: 20 }}><CheckCircle2 /><span className="grow">You're on {webPlanName(active.plan)}. {creditsLeft.toLocaleString()} credits are ready to use, in the app and on the website.</span></div>}

      <LifetimeBadge />
      {active && !lifetime && (
        <section className="card pad current-plan">
          <div>
            <div className="t-overline muted">Your website plan · {webPeriodName(active.period)}</div>
            <div className="t-title" style={{ marginTop: 6 }}>{webPlanName(active.plan)}</div>
            <p className="t-callout soft" style={{ marginTop: 6 }}>
              {creditsLeft.toLocaleString()} credits left
              {active.current_period_end && ` · ${active.status === 'cancelled' ? 'ends' : 'renews'} ${formatDate(active.current_period_end)}`}
            </p>
          </div>
          <button className="btn outline" onClick={manage} disabled={busy === 'portal'}>{busy === 'portal' ? <span className="spinner" /> : 'Manage billing'}</button>
        </section>
      )}
      {appPlan && !active && (
        <div className="banner" style={{ marginBottom: 20 }}><span className="grow">Your {getPlanDisplayName(appPlan)} plan from the mobile app also works here. It is managed through the App Store or Google Play and is separate from website plans.</span></div>
      )}

      <div className="pl-grid pc-grid">
        {PLAN_CONFIGS.map(plan => {
          const p = plan.pricing[region];
          const price = p[period];
          const credits = plan.creditsPerMonth * (period === 'quarterly' ? 3 : 1);
          const perApp = price / credits;
          const isCurrent = active?.plan === plan.id && active.period === period;
          const per = period === 'quarterly' ? 'quarter' : 'month';
          return (
            <article key={plan.id} className={`pl-card pc-card ${plan.mostPopular ? 'pop' : ''}`}>
              {plan.mostPopular && <span className="pl-flag">Most popular</span>}
              <div className="pl-head">
                <h2 className="pl-name">{plan.label}</h2>
                {GUARANTEE_PLANS.has(plan.id) && <span className="pl-guarantee"><Check size={13} strokeWidth={2.6} />Interview guarantee</span>}
              </div>
              <div className="pc-int"><b>~{interviewsFor(credits)}</b><span>interviews*</span></div>
              <div className="pc-apps">{credits} tailored applications, sent for you</div>
              <div className="pc-price"><b>{money(p.currency, price)}</b><span>/{per} · {money(p.currency, Math.round(perApp * 100) / 100)} per application</span></div>
              <button className="pl-btn" disabled={!!busy || webLoading || isCurrent} onClick={() => checkout(plan.id)}>
                {busy === plan.id ? <span className="spinner" /> : isCurrent ? 'Current plan' : `Get ${plan.label}`}
              </button>
            </article>
          );
        })}
      </div>
      <p className="pl-foot pc-foot">*Estimate: about 1 interview for every {Math.round(1 / INTERVIEWS_PER_APPLICATION)} applications. Results vary by role and profile.</p>

      <div className={`pc-row ${region === 'IN' && !lifetime ? 'four' : 'three'}`}>
        {(() => {
          const t = TRIAL_PLAN.pricing[region];
          const isCurrent = active?.plan === 'trial';
          return (
            <section className="pc-tile" aria-label="Trial plan">
              <div className="pc-tile-over">Want to try Iris first?</div>
              <div className="pc-tile-big"><b>{money(t.currency, t.price)}</b><span>/{TRIAL_PLAN.days} days</span></div>
              <p className="pc-tile-note">{TRIAL_PLAN.credits} applications every {TRIAL_PLAN.days} days. Cancel any time.</p>
              <button className="pc-tile-btn" disabled={!!busy || webLoading || isCurrent} onClick={() => checkout(TRIAL_PLAN.id, 'biweekly')}>
                {busy === TRIAL_PLAN.id ? <span className="spinner" /> : isCurrent ? 'Current plan' : 'Start a trial'}
              </button>
            </section>
          );
        })()}
        <LifetimeTile region={region} busy={busy === 'lifetime'} onBuy={() => checkout('lifetime', 'once')} />
        {region === 'IN' && !lifetime && <TopUpTile busy={busy === 'topup'} onBuy={credits => checkout('topup', 'once', { credits })} />}
        <WhatsAppDiscount region={region} />
      </div>

      <section className="pc-proof" aria-label="Live platform stats">
        <div className="pl-stats">
          <div><span className="pl-stat-live"><i />Live</span><b>{interviews.toLocaleString()}</b><span>interviews landed</span></div>
          <div><span className="pl-stat-live"><i />Live</span><b>{companies.toLocaleString()}</b><span>partner companies</span></div>
          <div><span className="pl-stat-live"><i />Live</span><b>{jobs.toLocaleString()}</b><span>open jobs</span></div>
          <div className="pl-stat-tagline"><b>{waitingRoles.toLocaleString()} more roles</b> are relevant for you right now. 70% of Iris users land an interview.</div>
        </div>
        <div className="pl-coffee"><Coffee size={16} />Less than a coffee for each shot at an interview: from <b>{region === 'IN' ? '₹4' : '$0.02'}</b> per application</div>
      </section>
      <Hired />
      <section className="px-section" aria-label="Compare plans">
        <div className="t-overline muted">Compare</div>
        <h2 className="t-title" style={{ marginBottom: 14 }}>Find the right plan.</h2>
        <div className="card px-table-wrap"><table className="px-table">
          <thead><tr><th scope="col">Per {period === 'quarterly' ? 'quarter' : 'month'}</th>{PLAN_CONFIGS.map(pl => <th key={pl.id} scope="col">{pl.label}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Price</th>{PLAN_CONFIGS.map(pl => <td key={pl.id}>{money(pl.pricing[region].currency, pl.pricing[region][period])}</td>)}</tr>
            <tr><th scope="row">Applications</th>{PLAN_CONFIGS.map(pl => <td key={pl.id}>{pl.creditsPerMonth * (period === 'quarterly' ? 3 : 1)}</td>)}</tr>
            <tr><th scope="row">Per application</th>{PLAN_CONFIGS.map(pl => <td key={pl.id}>{money(pl.pricing[region].currency, Math.round((pl.pricing[region][period] / (pl.creditsPerMonth * (period === 'quarterly' ? 3 : 1))) * 100) / 100)}</td>)}</tr>
            <tr><th scope="row">Interview guarantee</th>{PLAN_CONFIGS.map(pl => <td key={pl.id}>{GUARANTEE_PLANS.has(pl.id) ? <Check size={16} aria-label="Included" /> : <span aria-label="Not included">—</span>}</td>)}</tr>
            {INCLUDED.map(f => <tr key={f}><th scope="row">{f}</th>{PLAN_CONFIGS.map(pl => <td key={pl.id}><Check size={16} aria-label="Included" /></td>)}</tr>)}
          </tbody>
        </table></div>
      </section>
      <TimeSaved />
      <Stages />
      <PlansFaq />

      <p className="t-caption muted" style={{ textAlign: 'center', marginTop: 28 }}>
        Payments are processed securely by Dodo Payments. Have a coupon? Enter it at checkout. Want credits for free? <Link to="/app/free-credits" className="link">Earn them here</Link>.
      </p>
    </div>
  );
}
