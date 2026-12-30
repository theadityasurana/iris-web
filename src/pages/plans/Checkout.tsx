/**
 * Iris checkout page for Razorpay buyers (new buyers in India).
 * Shows what they're buying, takes a discount code, and opens Razorpay's payment window here.
 * Paid → back to Plans with the "done" banner. Dodo buyers never land here (they go to Dodo).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Lock, Tag, X } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { LIFETIME_PRICE, loadRazorpay, payWithRazorpay, useBillingProvider } from '@web/lib/webBilling';
import { getPromoCode, normPromo, setPromoCode } from '@web/lib/promo';
import { useToast } from '@web/ui/Toast';
import { trackFunnel } from '@web/lib/funnel';
import { PLAN_CONFIGS, TRIAL_PLAN } from '@/lib/billing';
import { getPlanDisplayName } from '@/lib/subscription';
import { refreshDailySwipesFromServer } from '@/lib/daily-swipes';
import { abandonSurveyDone, resetAbandonSurvey } from '@web/lib/checkoutAbandon';
import { CheckoutAbandonSurvey } from '@web/ui/CheckoutAbandonSurvey';
import '@web/styles/checkout.css';

const TOPUP_RUPEES_PER_CREDIT = 7.5;

type Item = { title: string; sub: string; price: number; once: boolean; renews?: string; points: string[] };

function itemFor(plan: string, period: string, credits: number): Item | null {
  if (plan === 'trial') return { title: 'Trial', sub: `${TRIAL_PLAN.credits} applications every ${TRIAL_PLAN.days} days`, price: TRIAL_PLAN.pricing.IN.price, once: false, renews: `every ${TRIAL_PLAN.days} days`, points: ['Applications submitted for you', 'Your own application inbox', 'Cancel any time'] };
  if (plan === 'lifetime') return { title: 'Lifetime', sub: 'Unlimited applications, forever', price: LIFETIME_PRICE.IN.price, once: true, points: ['Pay once, never again', 'Every feature, now and later'] };
  if (plan === 'topup') {
    if (!Number.isInteger(credits) || credits < 10 || credits > 75) return null;
    return { title: `${credits} credits`, sub: 'One-time top-up', price: credits * TOPUP_RUPEES_PER_CREDIT, once: true, points: ['Added to your balance straight away', 'Works in the app and on the website'] };
  }
  const cfg = PLAN_CONFIGS.find(p => p.id === plan);
  if (!cfg || (period !== 'monthly' && period !== 'quarterly')) return null;
  const apps = cfg.creditsPerMonth * (period === 'quarterly' ? 3 : 1);
  return {
    title: getPlanDisplayName(cfg.id), sub: `${apps} applications ${period === 'quarterly' ? 'every 3 months' : 'every month'}`,
    price: cfg.pricing.IN[period], once: false, renews: period === 'quarterly' ? 'every 3 months' : 'every month',
    points: ['Applications submitted for you', 'Your own application inbox', 'Cancel any time'],
  };
}

const inr = (n: number) => `₹${Number.isInteger(n) ? n.toLocaleString('en-IN') : n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Checkout() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const { userId } = useAuth();
  const plan = params.get('plan') || '';
  const period = params.get('period') || '';
  const credits = Number(params.get('credits') || 0);
  const item = useMemo(() => itemFor(plan, period, credits), [plan, period, credits]);

  const [code, setCode] = useState<string | null>(() => getPromoCode());
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [survey, setSurvey] = useState(false);
  const { data: billing, isFetching: checking } = useBillingProvider(code, item?.once);
  const paid = useRef(false);
  const leaving = useRef(false);
  const pendingTo = useRef('/app/plans');

  useEffect(() => { loadRazorpay().catch(() => {}); }, []);
  useEffect(() => { resetAbandonSurvey(); }, []);
  // Funnel: reached the payment step (dashboard Marketing → Website funnels, Sales & Outreach → Checkout).
  useEffect(() => {
    if (!item || !userId) return;
    trackFunnel('checkout_start', plan === 'lifetime' ? 'lifetime' : plan === 'topup' ? `topup:${credits}` : `${plan}/${period}`, userId);
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
  // A Dodo buyer who lands here (old link) goes back to Plans, where checkout sends them to Dodo.
  useEffect(() => {
    if (billing && billing.provider !== 'razorpay') {
      leaving.current = true;
      navigate('/app/plans', { replace: true });
    }
  }, [billing, navigate]);

  const askThenLeave = (to: string) => {
    if (paid.current || leaving.current || abandonSurveyDone()) {
      leaving.current = true;
      navigate(to);
      return;
    }
    pendingTo.current = to;
    setSurvey(true);
  };

  // Keep them on checkout until they answer or skip, including the browser back button.
  useEffect(() => {
    history.pushState({ irisCheckout: 1 }, '');
    const onPop = () => {
      if (paid.current || leaving.current) return;
      history.pushState({ irisCheckout: 1 }, '');
      askThenLeave('/app/plans');
    };
    const onClick = (e: MouseEvent) => {
      if (paid.current || leaving.current || survey) return;
      const a = (e.target as HTMLElement | null)?.closest?.('a');
      if (!a || a.target === '_blank') return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('mailto:') || href.startsWith('tel:')) return;
      const url = new URL(href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname.startsWith('/app/checkout')) return;
      e.preventDefault();
      e.stopPropagation();
      askThenLeave(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener('popstate', onPop);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('click', onClick, true);
    };
  }, [survey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!item) return (
    <div className="ck-wrap"><div className="ck-card"><p className="t-body">That plan isn't available.</p><Link to="/app/plans" className="btn outline" style={{ marginTop: 16 }}>Back to plans</Link></div></div>
  );

  const percent = billing?.promo && billing.promo.code === code ? billing.promo.percent : 0;
  const discount = percent ? item.price - Math.round(item.price * (1 - percent / 100)) : 0;
  const total = item.price - discount;
  const codeRejected = !!code && !checking && billing && !percent;

  const apply = () => {
    const c = normPromo(draft);
    if (!c) { toast('Enter a valid code.', 'error'); return; }
    setPromoCode(c); setCode(c); setEditing(false); setDraft('');
  };
  const removeCode = () => {
    try { localStorage.removeItem('iris_promo_code'); } catch { /* private mode */ }
    setCode(null);
  };

  const pay = async () => {
    setBusy(true);
    try {
      // Only a code that applies here goes along; a rejected one is left out.
      if (!percent) { try { localStorage.removeItem('iris_promo_code'); } catch { /* */ } }
      const r = await payWithRazorpay(plan, period, plan === 'topup' ? { credits } : {});
      if (r.done === 'dismissed') { setBusy(false); if (percent && code) setPromoCode(code); return; }
      paid.current = true;
      leaving.current = true;
      ['web-plan', 'web-lifetime', 'subscription-status', 'billing-provider', 'credits', 'daily-swipes', 'web-topup'].forEach(k => qc.invalidateQueries({ queryKey: [k, userId] }));
      if (userId) await refreshDailySwipesFromServer(userId).catch(() => {});
      const q = new URLSearchParams({ checkout: 'done', via: 'razorpay' });
      if (r.purchase !== 'subscription') q.set('kind', r.purchase);
      navigate(`/app/plans?${q}`, { replace: true });
    } catch (e: any) {
      toast(e?.message || 'Could not start the payment. Please try again.', 'error');
      setBusy(false);
    }
  };

  return (
    <div className="ck-wrap">
      <Link to="/app/plans" className="ck-back"><ArrowLeft /> Back to plans</Link>
      <div className="ck-shell">
        <section className="ck-summary">
          <div className="ck-brand"><img src="/pwa/icon-192.png" alt="" width={28} height={28} /> Iris</div>
          <div className="ck-kind">{item.once ? 'One-time payment' : 'Subscription'}</div>
          <h1 className="ck-title">{item.title}</h1>
          <p className="ck-sub">{item.sub}</p>
          <ul className="ck-points">
            {item.points.map(p => <li key={p}><Check /> {p}</li>)}
          </ul>
          {item.renews && <p className="ck-renew">Renews {item.renews}. Cancel any time from Plans.</p>}
        </section>

        <section className="ck-pane" aria-label="Payment">
          <h2 className="ck-pane-title">Order summary</h2>
          <div className="ck-row"><span>{item.title}</span><span className="num">{inr(item.price)}</span></div>

          {(code && !codeRejected ? (
            <div className="ck-row ck-discount">
              <span><Tag /> {code}{percent ? ` · ${percent}% off` : ''}<button className="ck-x" aria-label="Remove code" onClick={removeCode}><X /></button></span>
              <span className="num">{checking ? '…' : `−${inr(discount)}`}</span>
            </div>
          ) : editing ? (
            <div className="ck-code">
              <input className="input" autoFocus value={draft} placeholder="Discount code" aria-label="Discount code"
                onChange={e => setDraft(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === 'Enter') apply(); }} />
              <button className="btn outline" onClick={apply}>Apply</button>
            </div>
          ) : (
            <button className="ck-link" onClick={() => { setEditing(true); if (codeRejected) removeCode(); }}>
              <Tag /> {codeRejected ? `${code} doesn't apply here. Try another code` : 'Add a discount code'}
            </button>
          ))}

          <div className="ck-total">
            <span>Total today</span>
            <span className="num">{inr(total)}</span>
          </div>
          {item.renews && <p className="ck-then">Then {inr(total)} {item.renews}</p>}

          <button className="btn lg block ck-pay" disabled={busy || checking} onClick={pay}>
            {busy ? <span className="spinner" /> : <><Lock /> Pay {inr(total)}</>}
          </button>
          <p className="ck-secure">Secured by Razorpay · UPI, cards, net banking</p>
        </section>
      </div>
      {survey && (
        <CheckoutAbandonSurvey userId={userId} onDone={() => {
          leaving.current = true;
          setSurvey(false);
          navigate(pendingTo.current);
        }} />
      )}
    </div>
  );
}
