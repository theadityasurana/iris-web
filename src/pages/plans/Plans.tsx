import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useSubscription } from '@web/lib/queries';
import { cancelRazorpayPlan, confirmOneTime, useBillingProvider, useCredits, useLifetime, useRegion, openBillingPortal, startCheckout, useWebPlan, webPeriodName, webPlanName, webPlanUsable } from '@web/lib/webBilling';
import { useToast } from '@web/ui/Toast';
import { formatDate } from '@web/ui/bits';
import { quarterlySavings } from '@web/lib/webPrices';
import '@web/styles/savings.css';
import { PLAN_CONFIGS, TRIAL_PLAN } from '@/lib/billing';
import { getPlanDisplayName } from '@/lib/subscription';
import { refreshDailySwipesFromServer } from '@/lib/daily-swipes';
import { Hired, PlansFaq, Stages, TimeSaved } from '@web/pages/plans/PlansExtras';
import { LifetimeBadge, LifetimeCard, TopUp, WhatsAppFab } from '@web/pages/plans/PlanAddons';
import { ExitOffer } from '@web/ui/ExitOffer';
import { CheckoutAbandonSurvey } from '@web/ui/CheckoutAbandonSurvey';
import { trackFunnel } from '@web/lib/funnel';
import { usePlansBanner } from '@web/lib/plansBanner';
import { setPromoCode } from '@web/lib/promo';
import { abandonSurveyDone, clearDodoCheckoutPending, dodoCheckoutPending } from '@web/lib/checkoutAbandon';
import '@web/styles/plans-addons.css';
import '@web/styles/plans-revamp.css';

/** Promo banner above the plans (dashboard → Settings → Switches → Plans page banner). */
function PromoBanner() {
  const b = usePlansBanner();
  const [copied, setCopied] = useState(false);
  const { userId } = useAuth();
  const tag = b?.code || 'banner';
  // Seen: once per browser tab session per banner, so refreshing doesn't inflate it.
  useEffect(() => {
    if (!b) return;
    const k = `iris_promo_seen_${tag}`;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch { /* private mode */ }
    trackFunnel('promo_banner_view', tag, userId);
  }, [b, tag, userId]);
  if (!b) return null;
  const copy = async () => {
    trackFunnel('promo_code_copy', tag, userId);
    setPromoCode(b.code);
    try { await navigator.clipboard.writeText(b.code); } catch { /* clipboard blocked: the code is already saved for checkout */ }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const external = /^https?:/i.test(b.cta_url);
  return (
    <section className={`pl-promo ${b.theme}`} aria-label="Offer">
      <div className="pl-promo-glow" aria-hidden="true" />
      <div className="pl-promo-text">
        {b.eyebrow && <span className="pl-promo-eye">{b.eyebrow}</span>}
        {b.title && <h2>{b.title}</h2>}
        {b.body && <p>{b.body}</p>}
      </div>
      <div className="pl-promo-act">
        {b.code && (
          <button className="pl-promo-code" onClick={copy} aria-label={`Copy code ${b.code}`}>
            <span>{copied ? 'Copied, applies at checkout' : 'Tap to copy code'}</span><b>{b.code}</b>
          </button>
        )}
        {b.cta_text && b.cta_url && (external
          ? <a className="pl-promo-cta" href={b.cta_url} target="_blank" rel="noopener noreferrer" onClick={() => trackFunnel('promo_banner_cta_click', tag, userId)}>{b.cta_text}</a>
          : <Link className="pl-promo-cta" to={b.cta_url} onClick={() => trackFunnel('promo_banner_cta_click', tag, userId)}>{b.cta_text}</Link>)}
      </div>
    </section>
  );
}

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
  const from = (useLocation().state as { from?: string } | null)?.from ?? null;
  // Once per visit to the page (from: 'upgrade' when they came from the 'Get started' button).
  useEffect(() => { trackFunnel('plans_view', from || 'direct', userId); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { data: sub } = useSubscription();
  const { data: webPlan, isLoading: webLoading } = useWebPlan();
  const [period, setPeriod] = useState<'monthly' | 'quarterly'>(params.get('period') === 'quarterly' ? 'quarterly' : 'monthly');
  const [busy, setBusy] = useState<string | null>(null);
  const [abandonSurvey, setAbandonSurvey] = useState(false);
  const { data: region = 'INTL', isLoading: regionLoading } = useRegion();
  const offer = params.get('offer');
  useEffect(() => {
    if (!offer || regionLoading || webLoading) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById('plan-' + offer)?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [offer, regionLoading, webLoading]);
  const { left: creditsLeft } = useCredits();
  const { data: lifetime } = useLifetime();
  const navigate = useNavigate();
  const { data: billing } = useBillingProvider();
  const viaRazorpay = billing?.provider === 'razorpay';
  const failed = params.get('checkout') === 'failed';
  const [confirmCancel, setConfirmCancel] = useState(false);

  const returned = params.get('checkout') === 'done';
  useEffect(() => {
    if (!returned) return;
    // The webhook may land a moment after the redirect, so check a few times.
    // Razorpay subscriptions are confirmed by webhook, so keep checking for longer.
    const steps = params.get('via') === 'razorpay' ? [0, 3000, 8000, 15000, 25000, 40000, 60000, 90000] : [0, 3000, 8000, 15000];
    const timers = steps.map(ms => setTimeout(() => {
      qc.invalidateQueries({ queryKey: ['web-plan', userId] });
      qc.invalidateQueries({ queryKey: ['web-lifetime', userId] });
      qc.invalidateQueries({ queryKey: ['subscription-status', userId] });
      qc.invalidateQueries({ queryKey: ['daily-swipes', userId] });
      qc.invalidateQueries({ queryKey: ['web-topup', userId] });
      if (userId) void refreshDailySwipesFromServer(userId);
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [returned, qc, userId]);

  // Dodo return: confirm the payment directly, then refresh. Safe to repeat: grants are once per period.
  // Subscriptions used to wait only on the webhook, so a missed delivery left the buyer unpaid.
  useEffect(() => {
    // Razorpay purchases were already verified in the pop-up; this loop is for Dodo returns.
    if (!returned || params.get('via') === 'razorpay') return;
    let stored: string | null = null;
    try { stored = sessionStorage.getItem('iris-dodo-session'); } catch { /* private mode */ }
    const paymentId = params.get('payment_id');
    const subscriptionId = params.get('subscription_id');
    let stop = false;
    (async () => {
      for (const ms of [0, 2500, 5000, 10000, 20000]) {
        await new Promise(r => setTimeout(r, ms));
        if (stop) return;
        const status = await confirmOneTime(stored, paymentId, subscriptionId).catch(() => 'pending');
        if (status === 'granted' || status === 'failed' || status === 'cancelled') {
          try { sessionStorage.removeItem('iris-dodo-session'); } catch { /* ignore */ }
          ['web-lifetime', 'subscription-status', 'web-plan', 'daily-swipes', 'web-topup'].forEach(k => qc.invalidateQueries({ queryKey: [k, userId] }));
          if (userId) void refreshDailySwipesFromServer(userId);
          if (status === 'granted') clearDodoCheckoutPending();
          else if (dodoCheckoutPending() && !abandonSurveyDone()) setAbandonSurvey(true);
          return;
        }
      }
      if (!stop && dodoCheckoutPending() && !abandonSurveyDone()) setAbandonSurvey(true);
    })();
    return () => { stop = true; };
  }, [returned, params, qc, userId]);

  const active = webPlanUsable(webPlan) ? webPlan : null;
  const appPlan = sub?.subscription_plan && sub.subscription_plan !== 'free' ? sub.subscription_plan : null;

  // Dodo: they left for the payment page. If they come back without checkout=done, ask why they stopped.
  useEffect(() => {
    if (webLoading) return;
    if (active || lifetime) { clearDodoCheckoutPending(); setAbandonSurvey(false); return; }
    if (returned || !dodoCheckoutPending() || abandonSurveyDone()) return;
    setAbandonSurvey(true);
  }, [webLoading, active, lifetime, returned]);

  const checkout = async (planId: string, planPeriod: string = period, extra: Record<string, unknown> = {}) => {
    setBusy(planId);
    // Dodo: leaves for Dodo's page (the button spins until then). Razorpay: the Iris checkout page.
    try {
      const r = await startCheckout(planId, planPeriod, extra, billing?.provider);
      if (r.done === 'checkout') navigate(r.path);
    }
    catch (e: any) { toast(e.message, 'error'); setBusy(null); }
  };
  const cancelPlan = async () => {
    setBusy('portal');
    try {
      const r = await cancelRazorpayPlan();
      toast('Cancelled. No more charges, and the credits you have stay in your account.');
      setConfirmCancel(false);
      ['web-plan', 'subscription-status'].forEach(k => qc.invalidateQueries({ queryKey: [k, userId] }));
    }
    catch (e: any) { toast(e.message, 'error'); }
    finally { setBusy(null); }
  };
  const manage = async () => {
    if (active?.provider === 'razorpay') { setConfirmCancel(true); return; }
    setBusy('portal');
    try { window.location.href = (await openBillingPortal()).url; }
    catch (e: any) { toast(e.message, 'error'); setBusy(null); }
  };

  return (
    <div className="page">

      {returned && params.get('kind') === 'topup' && <div className="banner green" role="status" style={{ marginBottom: 20 }}><CheckCircle2 /><span className="grow">Top-up received. Your credits are added within a few seconds: {creditsLeft.toLocaleString()} available now.</span></div>}
      {returned && params.get('kind') === 'lifetime' && lifetime && <div className="banner green" role="status" style={{ marginBottom: 20 }}><CheckCircle2 /><span className="grow">Welcome to Lifetime. Unlimited applications, forever.</span></div>}
      {returned && !active && !params.get('kind') && (
        <div className="banner" role="status" style={{ marginBottom: 20 }}>
          <span className="spinner" /><span className="grow">{params.get('via') === 'razorpay' && !params.get('kind') ? 'Paid on Razorpay? Confirming your payment. Your plan shows up here within a minute.' : 'Confirming your payment. This usually takes a few seconds.'}</span>
          <button className="btn ghost sm" onClick={() => setParams({}, { replace: true })}>Dismiss</button>
        </div>
      )}
      {returned && active && <div className="banner green" role="status" style={{ marginBottom: 20 }}><CheckCircle2 /><span className="grow">You're on {webPlanName(active.plan)}. {creditsLeft.toLocaleString()} credits are ready to use, in the app and on the website.</span></div>}

      {failed && (
        <div className="banner" role="alert" style={{ marginBottom: 20 }}>
          <span className="grow">The payment didn't go through. Please try again, or message us on WhatsApp if you were charged.</span>
          <button className="btn ghost sm" onClick={() => setParams({}, { replace: true })}>Dismiss</button>
        </div>
      )}
      <PromoBanner />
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
          {active.provider === 'razorpay' ? (
            active.status === 'cancelled' ? null : confirmCancel ? (
              <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                <span className="t-callout soft">Cancel? You won't be charged again, and the credits you have stay in your account.</span>
                <button className="btn outline sm" onClick={() => setConfirmCancel(false)} disabled={busy === 'portal'}>Keep plan</button>
                <button className="btn sm" onClick={cancelPlan} disabled={busy === 'portal'}>{busy === 'portal' ? <span className="spinner" /> : 'Yes, cancel'}</button>
              </div>
            ) : <button className="btn outline" onClick={manage}>Cancel plan</button>
          ) : <button className="btn outline" onClick={manage} disabled={busy === 'portal'}>{busy === 'portal' ? <span className="spinner" /> : 'Manage billing'}</button>}
        </section>
      )}
      {appPlan && !active && (
        <div className="banner" style={{ marginBottom: 20 }}><span className="grow">Your {getPlanDisplayName(appPlan)} plan from the mobile app also works here. It is managed through the App Store or Google Play and is separate from website plans.</span></div>
      )}

      <div className="segmented pl-seg" role="group" aria-label="Billing period">
        <button className={period === 'monthly' ? 'on' : ''} aria-pressed={period === 'monthly'} onClick={() => setPeriod('monthly')}>Monthly</button>
        <button className={period === 'quarterly' ? 'on' : ''} aria-pressed={period === 'quarterly'} onClick={() => setPeriod('quarterly')}>Quarterly <span className="pl-save">save more</span></button>
      </div>

      <div className="savings-note">
        Save up to {Math.max(...PLAN_CONFIGS.map(plan => quarterlySavings(plan.pricing[region]).percent))}% with quarterly billing compared with three monthly payments.
      </div>
      <div className="pl-grid">
        {PLAN_CONFIGS.map(plan => {
          const p = plan.pricing[region];
          const price = p[period];
          const credits = plan.creditsPerMonth * (period === 'quarterly' ? 3 : 1);
          const perApp = price / credits;
          const { baseline, percent } = quarterlySavings(p);
          const isCurrent = active?.plan === plan.id && active.period === period;
          const per = period === 'quarterly' ? 'quarter' : 'month';
          return (
            <article key={plan.id} id={`plan-${plan.id}`} className={`pl-card ${plan.mostPopular ? 'pop' : ''}`}>
              {plan.mostPopular && <span className="pl-flag">Most popular</span>}
              <div className="pl-head">
                <h2 className="pl-name">{plan.label}</h2>
                {GUARANTEE_PLANS.has(plan.id) && <span className="pl-guarantee"><Check size={13} strokeWidth={2.6} />Interview guarantee</span>}
              </div>
              <div className="pl-per"><b>{money(p.currency, Math.round(perApp * 100) / 100)}</b><span>per application</span></div>
              {period === 'quarterly' && <div className="savings-line"><s>{money(p.currency, baseline)}</s><b>{percent}% off</b></div>}
              <div className="pl-billed"><strong>{money(p.currency, price)}</strong> billed per {per}</div>
              <div className="pl-outcome">
                <div><b>{credits} applications ≈ {interviewsFor(credits)} interviews*</b><span>sent for you, tailored to each role</span></div>
              </div>
              <ul className="pl-list">
                {INCLUDED.map(f => <li key={f}><Check size={15} />{f}</li>)}
              </ul>
              <button className="pl-btn" disabled={!!busy || webLoading || isCurrent} onClick={() => checkout(plan.id)}>
                {busy === plan.id ? <span className="spinner" /> : isCurrent ? 'Current plan' : `Get ${plan.label}`}
              </button>
            </article>
          );
        })}
      </div>
      <p className="pl-foot">*Estimate, based on about 1 interview for every {Math.round(1 / INTERVIEWS_PER_APPLICATION)} applications. Results vary by role and profile.</p>

      <LifetimeCard region={region} busy={busy === 'lifetime'} onBuy={() => checkout('lifetime', 'once')} />
      {(() => {
        const t = TRIAL_PLAN.pricing[region];
        const isCurrent = active?.plan === 'trial';
        return (
          <section id="plan-trial" className="trial-strip pl-trial" aria-label="Trial plan">
            <div>
              <div className="t-overline muted">Trial plan</div>
              <h2 className="t-heading" style={{ marginTop: 4 }}>Want to try Iris first? Start at {money(t.currency, t.price)}.</h2>
              <p className="t-callout soft" style={{ marginTop: 4 }}>
                {TRIAL_PLAN.credits} applications every {TRIAL_PLAN.days} days · {money(t.currency, Math.round((t.price / TRIAL_PLAN.credits) * 100) / 100)} per application. Renews every {TRIAL_PLAN.days} days, cancel any time.
              </p>
            </div>
            <button className="btn outline lg" disabled={!!busy || webLoading || isCurrent} onClick={() => checkout(TRIAL_PLAN.id, 'biweekly')}>
              {busy === TRIAL_PLAN.id ? <span className="spinner" /> : isCurrent ? 'Current plan' : 'Start a trial'}
            </button>
          </section>
        );
      })()}

      {region === 'IN' && !lifetime && <TopUp busy={busy === 'topup'} onBuy={credits => checkout('topup', 'once', { credits })} />}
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
        {viaRazorpay
          ? <>Payments are processed securely by Razorpay (UPI, cards, net banking). Have a discount code? Add it at checkout. Want credits for free? <Link to="/app/free-credits" className="link">Earn them here</Link>.</>
          : <>Payments are processed securely by Dodo Payments. Have a coupon? Enter it at checkout. Want credits for free? <Link to="/app/free-credits" className="link">Earn them here</Link>.</>}
      </p>
      <WhatsAppFab region={region} />
      {/* Only for people not paying yet, and not on the way back from checkout. */}
      <ExitOffer source="plans" userId={userId} enabled={!returned && !webLoading && !active && !appPlan && !lifetime && !abandonSurvey} />
      {abandonSurvey && <CheckoutAbandonSurvey userId={userId} onDone={() => { clearDodoCheckoutPending(); setAbandonSurvey(false); }} />}
    </div>
  );
}

