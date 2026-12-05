/**
 * Website-only extras on the Plans page: the Lifetime plan, India credit top-ups,
 * the WhatsApp discount picker, and the Lifetime badge shown on Home.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Crown, Infinity as InfinityIcon, Minus, Plus, Sparkles, Zap } from 'lucide-react';
import { Modal } from '@web/ui/Modal';
import { LIFETIME_PRICE, TOPUP, useLifetime } from '@web/lib/webBilling';
import { PLAN_CONFIGS, type WebPricingRegion } from '@/lib/billing';
import { formatDate } from '@web/ui/bits';

const money = (currency: string, n: number) => `${currency}${Number.isInteger(n) ? n.toLocaleString(currency === '₹' ? 'en-IN' : 'en-US') : n.toFixed(2)}`;

const LIFETIME_PERKS = [
  'Unlimited applications, for life',
  'Iris auto-apply on, always',
  'Every feature we ship, included',
  'Priority in the apply queue',
  'One payment. No renewals, ever',
];

/** Premium Lifetime card. Shows "You're a member" instead of a buy button for members. */
export function LifetimeCard({ region, busy, onBuy }: { region: WebPricingRegion; busy: boolean; onBuy: () => void }) {
  const { data: member } = useLifetime();
  const p = LIFETIME_PRICE[region];
  // Break-even against Ultra monthly, the plan Lifetime most often replaces.
  const ultra = PLAN_CONFIGS.find(x => x.id === 'ultra')!.pricing[region].monthly;
  const months = Math.ceil(p.price / ultra);
  return (
    <section className="lt-card" aria-label="Lifetime plan">
      <div className="lt-glow" aria-hidden="true" />
      <div className="lt-main">
        <span className="lt-flag"><Crown size={13} />Lifetime · Website exclusive</span>
        <h2 className="lt-title">Never pay for applications again.</h2>
        <p className="lt-sub">One payment unlocks unlimited applications on Iris, for as long as Iris exists. Pays for itself in about {months} months of Ultra.</p>
        <ul className="lt-perks">{LIFETIME_PERKS.map(f => <li key={f}><Check size={15} strokeWidth={2.6} />{f}</li>)}</ul>
      </div>
      <div className="lt-buy">
        <div className="lt-price"><b>{money(p.currency, p.price)}</b><span>once</span></div>
        <div className="lt-unl"><InfinityIcon size={18} />Unlimited applications</div>
        {member ? (
          <div className="lt-member"><Sparkles size={16} />You're a Lifetime member</div>
        ) : (
          <button className="lt-btn" disabled={busy} onClick={onBuy}>{busy ? <span className="spinner" /> : <>Get Lifetime access<ArrowRight size={17} /></>}</button>
        )}
        <p className="lt-fine">Secure one-time payment · No subscription</p>
      </div>
    </section>
  );
}

/** India only: buy exactly the credits you need, ₹7.50 each. */
export function TopUp({ busy, onBuy }: { busy: boolean; onBuy: (credits: number) => void }) {
  const [n, setN] = useState(25);
  const total = n * TOPUP.perCredit;
  const pct = ((n - TOPUP.min) / (TOPUP.max - TOPUP.min)) * 100;
  const step = (d: number) => setN(v => Math.min(TOPUP.max, Math.max(TOPUP.min, v + d * TOPUP.step)));
  return (
    <section className="tu-card" aria-label="Top up credits">
      <div className="tu-head">
        <div>
          <div className="t-overline muted"><Zap size={12} /> Top up · No subscription</div>
          <h2 className="t-heading">Just need a few more?</h2>
          <p className="soft">Pick exactly how many applications you want. ₹7.50 each, credits never expire.</p>
        </div>
        <div className="tu-total"><b>{money('₹', total)}</b><span>for {n} applications</span></div>
      </div>
      <div className="tu-row">
        <button className="tu-step" onClick={() => step(-1)} disabled={n <= TOPUP.min} aria-label="Fewer"><Minus size={16} /></button>
        <input className="tu-range" type="range" min={TOPUP.min} max={TOPUP.max} step={TOPUP.step} value={n} aria-label="Applications to buy" onChange={e => setN(+e.target.value)} style={{ ['--pct' as string]: `${pct}%` }} />
        <button className="tu-step" onClick={() => step(1)} disabled={n >= TOPUP.max} aria-label="More"><Plus size={16} /></button>
      </div>
      <div className="tu-ticks" aria-hidden="true"><span>10</span><span>25</span><span>50</span><span>75</span></div>
      <button className="pl-btn tu-btn" disabled={busy} onClick={() => onBuy(n)}>{busy ? <span className="spinner" /> : `Buy ${n} applications · ${money('₹', total)}`}</button>
    </section>
  );
}

/** Home: shown only to Lifetime members. */
export function LifetimeBadge() {
  const { data: member } = useLifetime();
  if (!member) return null;
  return (
    <section className="lt-badge" aria-label="Lifetime membership">
      <div className="lt-badge-icon"><InfinityIcon size={26} /></div>
      <div className="lt-badge-body">
        <div className="lt-badge-over"><Crown size={12} />Lifetime member{member.granted_at ? ` · since ${formatDate(member.granted_at)}` : ''}</div>
        <h2>Lifetime free · Unlimited credits</h2>
        <p>Apply to as many jobs as you want, forever. Auto-apply stays on, and you never see a renewal.</p>
      </div>
      <Link to="/app/jobs" className="lt-badge-btn">Start applying<ArrowRight size={16} /></Link>
    </section>
  );
}

// ── WhatsApp discount: pick a plan first so the team gets a specific message ──
const WHATSAPP_NUMBER = '917722004343';
const WA_ICON = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z';
const WaIcon = ({ size = 18 }: { size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true"><path d={WA_ICON} /></svg>;

export function whatsappMessage(planLabel: string, period: 'monthly' | 'quarterly', price: string) {
  return `Hi Iris team! I'm interested in the ${planLabel} plan (${period}, ${price}). Is there a discount you can offer me?`;
}

export function WhatsAppDiscount({ region }: { region: WebPricingRegion }) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState<'monthly' | 'quarterly'>('monthly');
  const [plan, setPlan] = useState<string>('pro');
  const chosen = PLAN_CONFIGS.find(p => p.id === plan)!;
  const price = money(chosen.pricing[region].currency, chosen.pricing[region][period]);
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMessage(chosen.label, period, price))}`;
  return (
    <>
      <section className="wa2" aria-label="Get a discount">
        <div className="wa2-left">
          <div className="wa2-avatars" aria-hidden="true"><span><WaIcon size={22} /></span></div>
          <div>
            <div className="wa2-over"><i />Exclusive offer · talk to the team directly</div>
            <h2 className="wa2-title">Price a little high? Let's talk.</h2>
            <p className="wa2-sub">Tell us which plan you want and we'll see what discount we can offer you, one to one on WhatsApp.</p>
          </div>
        </div>
        <button className="wa2-btn" onClick={() => setOpen(true)}><WaIcon />Ask for a discount</button>
      </section>

      <Modal open={open} onClose={() => setOpen(false)} title="Which plan are you looking at?" subtitle="We'll send the team a message about this plan.">
        <div className="wa2-modal">
          <div className="segmented wa2-seg" role="group" aria-label="Billing period">
            <button className={period === 'monthly' ? 'on' : ''} aria-pressed={period === 'monthly'} onClick={() => setPeriod('monthly')}>Monthly</button>
            <button className={period === 'quarterly' ? 'on' : ''} aria-pressed={period === 'quarterly'} onClick={() => setPeriod('quarterly')}>Quarterly</button>
          </div>
          <div className="wa2-plans" role="radiogroup" aria-label="Plan">
            {PLAN_CONFIGS.map(p => {
              const pr = p.pricing[region];
              const credits = p.creditsPerMonth * (period === 'quarterly' ? 3 : 1);
              return (
                <button key={p.id} role="radio" aria-checked={plan === p.id} className={`wa2-plan ${plan === p.id ? 'on' : ''}`} onClick={() => setPlan(p.id)}>
                  <span className="wa2-radio" aria-hidden="true" />
                  <span className="wa2-plan-name">{p.label}{p.mostPopular && <em>Popular</em>}</span>
                  <span className="wa2-plan-meta">{credits} applications</span>
                  <b>{money(pr.currency, pr[period])}</b>
                </button>
              );
            })}
          </div>
          <div className="wa2-preview" aria-label="Message preview"><WaIcon size={14} /><span>{whatsappMessage(chosen.label, period, price)}</span></div>
          <a className="wa2-btn wa2-go" href={url} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}><WaIcon />Continue on WhatsApp</a>
        </div>
      </Modal>
    </>
  );
}

/** Bottom-right WhatsApp button that opens a small chat: pick a plan, then hand off to WhatsApp. */
export function WhatsAppFab({ region }: { region: WebPricingRegion }) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState<'monthly' | 'quarterly' | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const chosen = plan ? PLAN_CONFIGS.find(p => p.id === plan)! : null;
  const price = chosen && period ? money(chosen.pricing[region].currency, chosen.pricing[region][period]) : '';
  const message = chosen && period ? whatsappMessage(chosen.label, period, price) : '';
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  const reset = () => { setPeriod(null); setPlan(null); };
  return (
    <>
      {open && (
        <div className="wf-panel" role="dialog" aria-label="Chat with the Iris team">
          <div className="wf-head">
            <span className="wf-av"><WaIcon size={18} /></span>
            <div><b>Iris team</b><span>Replies on WhatsApp</span></div>
            <button className="wf-x" onClick={() => setOpen(false)} aria-label="Close chat">×</button>
          </div>
          <div className="wf-body">
            <div className="wf-msg bot">Price too high? Talk to our team 👋</div>
            <div className="wf-msg bot">Which kind of plan are you looking for?</div>
            {!period ? (
              <div className="wf-chips">
                <button onClick={() => setPeriod('monthly')}>Monthly</button>
                <button onClick={() => setPeriod('quarterly')}>Quarterly</button>
              </div>
            ) : (
              <>
                <div className="wf-msg me">{period === 'monthly' ? 'Monthly' : 'Quarterly'}</div>
                <div className="wf-msg bot">Got it. Which plan?</div>
                {!chosen ? (
                  <div className="wf-chips col">
                    {PLAN_CONFIGS.map(p => (
                      <button key={p.id} onClick={() => setPlan(p.id)}>
                        <span>{p.label}</span><b>{money(p.pricing[region].currency, p.pricing[region][period])}</b>
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="wf-msg me">{chosen.label} · {price}</div>
                    <div className="wf-msg bot">Perfect. Tap below and we'll pick it up on WhatsApp with this message:</div>
                    <div className="wf-quote">{message}</div>
                  </>
                )}
              </>
            )}
          </div>
          <div className="wf-foot">
            {chosen && period ? (
              <>
                <a className="wa2-btn wf-go" href={url} target="_blank" rel="noopener noreferrer"><WaIcon />Continue on WhatsApp</a>
                <button className="wf-reset" onClick={reset}>Start over</button>
              </>
            ) : <span className="wf-hint">Pick an option above</span>}
          </div>
        </div>
      )}
      <button className={`wf-fab ${open ? 'on' : ''}`} onClick={() => setOpen(o => !o)} aria-label={open ? 'Close chat' : 'Price too high? Chat with our team'}>
        {open ? <span className="wf-fab-x">×</span> : <WaIcon size={28} />}
        {!open && <span className="wf-fab-tip">Price too high? Talk to us</span>}
      </button>
    </>
  );
}
