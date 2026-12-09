import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Copy, GraduationCap, Briefcase, Link2, Send, Share2, Sparkles, UserMinus, Wallet, HelpCircle } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useToast } from '@web/ui/Toast';
import { trackFunnel } from '@web/lib/funnel';
import { SHARE_SHEETS, sheetLink, type SheetKey } from '@web/lib/sheets';
import { createReferralCode } from '@/lib/referral';
import { rc } from '@/lib/remote-config';
import { supabase } from '@/lib/supabase';
import { universities } from '@/constants/universities';
import { PLAN_CONFIGS } from '@/lib/billing';

/**
 * Earn money while applying (/app/earn). Same referral code as Free credits: friends get free
 * applications, and the sharer gets 20% of what those friends pay on the website. First visit
 * asks "laid off, student, …?" (and the college), which shapes the WhatsApp message.
 * Payout details are saved through /api/earn (service role only). Every share is tracked.
 */

type Segment = 'laid_off' | 'student' | 'working' | 'other';
type Payout = { method: 'upi' | 'bank_in' | 'bank_us'; payeeName: string; upiId: string | null; ifsc: string | null; account: string | null; routing: string | null; accountType: string | null; bankName: string | null; updatedAt: string | null };
type EarnProfile = { segment: Segment | null; college: string | null; gradYear: number | null; onboarded: boolean; payout: Payout | null };
type Money = Record<string, number>;
type EarnData = {
  code: string | null;
  sharePercent: number;
  balance: Money;
  payouts: { id: string; amounts: Money; status: 'requested' | 'paid' | 'rejected'; createdAt: string; paidAt: string | null }[];
  profile: EarnProfile | null;
  stats: { clicks: number; clickPeople: number; sheetClicks: number; joined: number; paid: number; payments: number; totals: Record<string, { paid: number; earned: number }> };
  friends: { name: string; joinedAt: string; paid: boolean; earned: Money }[];
  feed: { who: string; country: string | null; currency: string; earned: number; at: string }[];
};

async function api<T>(method: 'GET' | 'POST', body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch('/api/earn', {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
  return out as T;
}

const inIndia = (() => { try { return /Asia\/(Kolkata|Calcutta)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return false; } })();
const inAmericas = (() => { try { return /^America\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return false; } })();

const fmt = (minor: number, currency: string, round = false) => {
  const whole = round && currency === 'INR' ? Math.round(minor / 100) * 100 : minor;
  try { return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, minimumFractionDigits: whole % 100 ? 2 : 0, maximumFractionDigits: whole % 100 ? 2 : 0 }).format(whole / 100); }
  catch { return `${(minor / 100).toFixed(2)} ${currency}`; }
};
const fmtMoney = (m: Money) => {
  const parts = Object.entries(m).filter(([, v]) => v > 0).map(([c, v]) => fmt(v, c));
  return parts.length ? parts.join(' + ') : fmt(0, inIndia ? 'INR' : 'USD');
};

function Flag({ country }: { country: string | null }) {
  const cc = (country || '').toLowerCase();
  return (
    <span className="earn-flag" aria-label={country || 'Unknown country'}>
      {/^[a-z]{2}$/.test(cc) ? <img src={`https://flagcdn.com/w80/${cc}.png`} alt="" width={28} height={28} loading="lazy" /> : <span>🌍</span>}
    </span>
  );
}

/* ---------- First visit: who are you? ---------- */

const SEGMENTS: { id: Segment; label: string; sub: string; icon: typeof UserMinus }[] = [
  { id: 'laid_off', label: 'I was laid off', sub: 'Looking for my next role', icon: UserMinus },
  { id: 'student', label: "I'm in college", sub: 'Graduating soon, or recently', icon: GraduationCap },
  { id: 'working', label: "I'm working", sub: 'Looking to switch', icon: Briefcase },
  { id: 'other', label: 'Something else', sub: '', icon: HelpCircle },
];
const YEAR = new Date().getFullYear();
const GRAD_YEARS = [YEAR - 1, YEAR, YEAR + 1, YEAR + 2, YEAR + 3, YEAR + 4];

function EarnOnboarding({ onDone }: { onDone: (p: EarnProfile) => void }) {
  const toast = useToast();
  const [segment, setSegment] = useState<Segment | null>(null);
  const [college, setCollege] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const ready = segment && (segment !== 'student' || college.trim().length >= 2);

  async function save() {
    if (!ready) return;
    setSaving(true);
    try {
      const { profile } = await api<{ profile: EarnProfile }>('POST', { action: 'onboard', segment, college, grad_year: year });
      onDone(profile);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page narrow earn-ob">
      <div className="earn-ob-card card">
        <div className="earn-ob-badge"><Sparkles size={15} />Earn money while applying</div>
        <h1 className="t-title">First, which one sounds like you?</h1>
        <p className="soft">We'll write your share message to fit, so it lands with the people you send it to.</p>
        <div className="earn-seg">
          {SEGMENTS.map(s => (
            <button key={s.id} type="button" className={`earn-seg-opt ${segment === s.id ? 'on' : ''}`} onClick={() => setSegment(s.id)} aria-pressed={segment === s.id}>
              <s.icon size={20} />
              <span><b>{s.label}</b>{s.sub && <small>{s.sub}</small>}</span>
              {segment === s.id && <Check size={18} className="earn-seg-tick" />}
            </button>
          ))}
        </div>
        {segment === 'student' && (
          <div className="earn-college">
            <label className="t-callout" htmlFor="earn-college">Which college?</label>
            <input id="earn-college" className="input" list="earn-colleges" placeholder="Start typing, e.g. IIT Delhi" value={college} onChange={e => setCollege(e.target.value)} autoFocus />
            <datalist id="earn-colleges">{universities.map(u => <option key={u} value={u} />)}</datalist>
            <label className="t-callout">Graduating in</label>
            <div className="chips">{GRAD_YEARS.map(y => <button key={y} type="button" className={`chip ${year === y ? 'on' : ''}`} onClick={() => setYear(year === y ? null : y)}>{y}</button>)}</div>
          </div>
        )}
        <button className="btn lg block" disabled={!ready || saving} onClick={save}>{saving ? <span className="spinner" /> : 'Show me how to earn'}</button>
      </div>
    </div>
  );
}

/* ---------- Share messages ---------- */

function inviteMessage(p: EarnProfile | null, link: string, reward: number) {
  const pitch = 'Iris applies to jobs for you: swipe right on a role and its AI fills in and submits the application on the company\'s own site.';
  if (p?.segment === 'student') {
    const who = p.college ? `${p.college} folks` : 'everyone';
    return `Hey ${who} 👋 If you're applying for placements or off-campus roles, try Iris. ${pitch}\n\nSign up with my link and you get ${reward} free applications:\n${link}`;
  }
  if (p?.segment === 'laid_off') {
    return `If you were hit by layoffs too, this saved me hours: ${pitch}\n\nYou get ${reward} free applications with my link:\n${link}`;
  }
  return `Job hunting? Try Iris. ${pitch}\n\n${reward} free applications with my link:\n${link}`;
}

function sheetMessage(place: string, sheetUrl: string, link: string, reward: number) {
  return `Free Google Sheet of open jobs in ${place}, pulled straight from company career pages 👇\n${sheetUrl}\n\nWant to apply to them without filling forms? Iris applies for you. ${reward} free applications here:\n${link}`;
}

const wa = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/* ---------- Payouts strip ---------- */

/** 20% of a real website price, in minor units. */
const cut = (price: number, pct: number) => Math.round(price * 100 * pct / 100);
const planPrice = (id: string, region: 'IN' | 'INTL', period: 'monthly' | 'quarterly') => PLAN_CONFIGS.find(p => p.id === id)!.pricing[region][period];

/**
 * Example payouts: illustrative people in India, the US and Europe, each earning 20% of a real Iris
 * price. Labelled "Examples" on the page. Real payouts replace them once there are enough.
 */
function examplePayouts(pct: number) {
  const IN = (who: string, plan: string, price: number) => ({ who, country: 'IN', plan, minor: cut(price, pct), currency: 'INR' });
  const US = (who: string, country: string, plan: string, price: number) => ({ who, country, plan, minor: cut(price, pct), currency: 'USD' });
  return [
    IN('Priya N.', 'Lifetime', 15000),
    US('Emily C.', 'US', 'Lifetime', 299),
    IN('Aarav S.', 'Ultra quarterly', planPrice('ultra', 'IN', 'quarterly')),
    US('Lukas B.', 'DE', 'Ultra quarterly', planPrice('ultra', 'INTL', 'quarterly')),
    IN('Rohan M.', 'Pro quarterly', planPrice('pro', 'IN', 'quarterly')),
    US('Sophie M.', 'FR', 'Pro quarterly', planPrice('pro', 'INTL', 'quarterly')),
    US('Jake M.', 'US', 'Ultra monthly', planPrice('ultra', 'INTL', 'monthly')),
    IN('Ananya I.', 'Ultra monthly', planPrice('ultra', 'IN', 'monthly')),
    US('Matteo R.', 'IT', 'Lifetime', 299),
    IN('Karan G.', 'Pro monthly', planPrice('pro', 'IN', 'monthly')),
    US('Oliver S.', 'GB', 'Pro monthly', planPrice('pro', 'INTL', 'monthly')),
    IN('Sneha R.', 'Lifetime', 15000),
    US('Marcus L.', 'US', 'Pro quarterly', planPrice('pro', 'INTL', 'quarterly')),
    US('Emma V.', 'NL', 'Ultra monthly', planPrice('ultra', 'INTL', 'monthly')),
    IN('Vikram P.', 'Starter quarterly', planPrice('starter', 'IN', 'quarterly')),
    US('Lucía G.', 'ES', 'Pro monthly', planPrice('pro', 'INTL', 'monthly')),
  ];
}

function EarnStrip({ feed, pct }: { feed: EarnData['feed']; pct: number }) {
  const real = feed.length >= 6;
  const items = useMemo(() => real
    ? feed.map((f, i) => ({ key: `r${i}`, country: f.country, who: f.who, amount: fmt(f.earned, f.currency, true), sub: 'A friend paid for Iris' }))
    : examplePayouts(pct).map((e, i) => ({ key: `e${i}`, country: e.country, who: e.who, amount: fmt(e.minor, e.currency, true), sub: `A friend bought ${e.plan}` })),
  [real, feed, pct]);
  return (
    <aside className="earn-strip" aria-label="Payouts">
      <header>
        <span className="earn-live"><i />Recent payouts</span>
        {!real && <span className="earn-tag">Examples</span>}
      </header>
      <div className="earn-strip-window">
        <ul className="earn-strip-track" style={{ animationDuration: `${items.length * 3}s` }}>
          {[...items, ...items].map((it, i) => (
            <li key={it.key + '-' + i} aria-hidden={i >= items.length}>
              <Flag country={it.country} />
              <span className="grow"><b>{it.who}</b><small>{it.sub}</small></span>
              <em>+{it.amount}</em>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/* ---------- Payout details ---------- */

function PayoutForm({ current, onSaved }: { current: Payout | null; onSaved: (p: EarnProfile) => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(!current);
  const [method, setMethod] = useState<Payout['method']>(current?.method ?? (inIndia ? 'upi' : inAmericas ? 'bank_us' : 'upi'));
  const [f, setF] = useState({ payee_name: current?.payeeName ?? '', upi_id: current?.upiId ?? '', ifsc: '', account_number: '', confirm: '', routing_number: '', account_type: 'checking', bank_name: '' });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF(prev => ({ ...prev, [k]: e.target.value }));
  const needsAccount = method !== 'upi';
  const mismatch = needsAccount && f.confirm && f.confirm.replace(/\s/g, '') !== f.account_number.replace(/\s/g, '');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (mismatch) return;
    setSaving(true);
    try {
      const { profile } = await api<{ profile: EarnProfile }>('POST', { action: 'payout', method, ...f });
      onSaved(profile);
      setEditing(false);
      toast('Payout details saved');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  if (current && !editing) {
    const line = current.method === 'upi' ? `UPI · ${current.upiId}`
      : current.method === 'bank_in' ? `${current.bankName ? current.bankName + ' · ' : ''}IFSC ${current.ifsc} · ${current.account}`
      : `${current.bankName ? current.bankName + ' · ' : ''}${current.accountType === 'savings' ? 'Savings' : 'Checking'} ${current.account} · routing ${current.routing}`;
    return (
      <div className="card earn-payout-saved">
        <span className="earn-payout-ic"><Wallet size={20} /></span>
        <div className="grow">
          <b>{current.payeeName}</b>
          <p className="t-caption soft">{line}</p>
        </div>
        <button className="btn sm outline" onClick={() => setEditing(true)}>Change</button>
      </div>
    );
  }

  return (
    <form className="card pad earn-payout" onSubmit={save}>
      <div className="segmented" role="tablist">
        {([['upi', 'UPI'], ['bank_in', 'Indian bank'], ['bank_us', 'US bank']] as const).map(([m, label]) => (
          <button key={m} type="button" role="tab" aria-selected={method === m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{label}</button>
        ))}
      </div>
      <label>Name on the account<input className="input" value={f.payee_name} onChange={set('payee_name')} autoComplete="name" required /></label>
      {method === 'upi' && <label>UPI ID<input className="input" value={f.upi_id} onChange={set('upi_id')} placeholder="yourname@okaxis" autoCapitalize="off" required /></label>}
      {method === 'bank_in' && (
        <>
          <label>IFSC code<input className="input mono" value={f.ifsc} onChange={set('ifsc')} placeholder="HDFC0001234" maxLength={11} style={{ textTransform: 'uppercase' }} required /></label>
          <label>Bank name <small className="muted">optional</small><input className="input" value={f.bank_name} onChange={set('bank_name')} /></label>
        </>
      )}
      {method === 'bank_us' && (
        <>
          <label>Routing number (ABA)<input className="input mono" value={f.routing_number} onChange={set('routing_number')} inputMode="numeric" maxLength={9} placeholder="9 digits" required /></label>
          <label>Account type
            <select className="select" value={f.account_type} onChange={set('account_type')}><option value="checking">Checking</option><option value="savings">Savings</option></select>
          </label>
          <label>Bank name <small className="muted">optional</small><input className="input" value={f.bank_name} onChange={set('bank_name')} /></label>
        </>
      )}
      {needsAccount && (
        <>
          <label>Account number<input className="input mono" value={f.account_number} onChange={set('account_number')} inputMode="numeric" autoComplete="off" required /></label>
          <label>Confirm account number<input className="input mono" value={f.confirm} onChange={set('confirm')} inputMode="numeric" autoComplete="off" required />
            {mismatch && <small style={{ color: 'var(--danger)' }}>The account numbers don't match.</small>}
          </label>
        </>
      )}
      <div className="earn-payout-actions">
        {current && <button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>}
        <button className="btn" disabled={saving || !!mismatch}>{saving ? <span className="spinner" /> : 'Save payout details'}</button>
      </div>
      <p className="t-caption muted">Only the Iris team can see these, and only to send you your earnings.</p>
    </form>
  );
}

/* ---------- Page ---------- */

/** "If 50 people from your college get Pro…": real Pro price, 20%, in the user's currency. */
function Potential({ profile, pct }: { profile: EarnProfile; pct: number }) {
  const n = 50;
  const minor = inIndia ? cut(planPrice('pro', 'IN', 'monthly'), pct) * n : cut(planPrice('pro', 'INTL', 'monthly'), pct) * n;
  const amount = fmt(minor, inIndia ? 'INR' : 'USD', true);
  const head = profile.segment === 'student' && profile.college
    ? <>There are thousands of students at <b>{profile.college}</b>, and almost all of them are hunting for jobs.</>
    : profile.segment === 'student' ? <>There are thousands of students in your college, and almost all of them are hunting for jobs.</>
    : profile.segment === 'laid_off' ? <>Your old team, your batchmates and your LinkedIn are full of people looking for their next job.</>
    : <>Everyone in your college groups, your office and your LinkedIn knows someone who's job hunting.</>;
  return (
    <section className="earn-potential">
      <p>{head}</p>
      <p className="earn-potential-math">If just {n} of them get Iris Pro, that's <strong>{amount}</strong> for you. <span>Every month they stay.</span></p>
    </section>
  );
}

function Balance({ data, onChange }: { data: EarnData; onChange: (d: EarnData) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pending = data.payouts.find(p => p.status === 'requested');
  const paidOut: Money = {};
  for (const p of data.payouts) if (p.status === 'paid') for (const [c, v] of Object.entries(p.amounts)) paidOut[c] = (paidOut[c] || 0) + v;
  const hasBalance = Object.keys(data.balance).length > 0;
  const hasDetails = !!data.profile?.payout;
  const reason = pending ? null : !hasBalance ? 'You can request a payout once a friend pays.' : !hasDetails ? 'Add your UPI or bank details below first.' : null;

  async function request() {
    setBusy(true);
    try {
      onChange(await api<EarnData>('POST', { action: 'request_payout' }));
      toast('Payout requested. It goes out with this week\'s payouts.');
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  return (
    <div className="earn-balance">
      <span className="earn-balance-label">Available to withdraw</span>
      <b className="earn-balance-num num">{fmtMoney(data.balance)}</b>
      <span className="earn-balance-sub">Earned {fmtMoney(Object.fromEntries(Object.entries(data.stats.totals).map(([c, t]) => [c, t.earned])))}{Object.keys(paidOut).length ? ` · Paid out ${fmtMoney(paidOut)}` : ''}</span>
      {pending ? (
        <div className="earn-pending"><Clock size={15} />{fmtMoney(pending.amounts)} requested {new Date(pending.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}. Arrives with this week's payouts.</div>
      ) : (
        <button className="btn block earn-withdraw" disabled={busy || !!reason} onClick={request}>{busy ? <span className="spinner" /> : <><Wallet />Request payout</>}</button>
      )}
      <span className="earn-balance-foot">{reason ?? 'Payouts go out every week, to UPI or your bank.'}</span>
    </div>
  );
}

export default function Earn() {
  const { userId, profile: me } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const reward = rc('limits').referral_reward_referee;
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['earn', userId], queryFn: () => api<EarnData>('GET'), enabled: !!userId, refetchInterval: 60_000 });
  const [copied, setCopied] = useState<string | null>(null);
  const creating = useRef(false);

  useEffect(() => { trackFunnel('earn_view', null, userId); }, [userId]);

  // Everyone gets a code: the same one that earns free applications.
  useEffect(() => {
    if (!data || data.code || creating.current || !userId) return;
    creating.current = true;
    createReferralCode(userId, me?.name || 'User').then(() => refetch()).catch(() => {});
  }, [data, userId, me?.name, refetch]);

  const setData = (d: EarnData) => qc.setQueryData<EarnData>(['earn', userId], d);
  const setProfile = (p: EarnProfile) => qc.setQueryData<EarnData>(['earn', userId], d => (d ? { ...d, profile: p } : d));

  if (isLoading || !data) {
    return <div className="page"><div className="card pad">{error ? <p>{(error as Error).message} <button className="btn sm outline" onClick={() => refetch()}>Retry</button></p> : <span className="spinner" />}</div></div>;
  }
  if (!data.profile?.onboarded) return <EarnOnboarding onDone={setProfile} />;

  const code = data.code;
  const link = code ? `https://irisjobs.live/invite/${code}` : '';
  const message = code ? inviteMessage(data.profile, link, reward) : '';
  const s = data.stats;
  const sheets = inAmericas ? SHARE_SHEETS : [...SHARE_SHEETS.filter(x => x.country === 'IN'), ...SHARE_SHEETS.filter(x => x.country === 'US')];

  const shared = (source: string) => trackFunnel('earn_share', source, userId, code);
  async function copy(text: string, what: string, source: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what); setTimeout(() => setCopied(null), 1800);
      toast('Copied');
      shared(source);
    } catch { toast('Could not copy. Select the text and copy it by hand.', 'error'); }
  }
  async function nativeShare() {
    try { await navigator.share({ text: message }); shared('share-sheet'); } catch { /* cancelled */ }
  }

  return (
    <div className="page earn">
      <section className="earn-top">
        <div className="earn-intro">
          <span className="earn-kicker">Share &amp; earn</span>
          <h1 className="t-display">Earn money while you apply.</h1>
          <p>Share Iris with friends. They get {reward} free applications, and every time one of them pays, <b>{data.sharePercent}% of it is yours</b>. Paid out every week.</p>
          <dl className="earn-stats">
            <div><dd className="num">{s.clicks.toLocaleString()}</dd><dt>Link clicks</dt></div>
            <div><dd className="num">{s.joined.toLocaleString()}</dd><dt>Joined</dt></div>
            <div><dd className="num">{s.paid.toLocaleString()}</dd><dt>Paid</dt></div>
          </dl>
        </div>
        <Balance data={data} onChange={setData} />
      </section>

      <div className="earn-grid">
        <div className="earn-main">
          <Potential profile={data.profile} pct={data.sharePercent} />

          <section className="earn-section">
            <header>
              <h2 className="t-title">Send it to your groups</h2>
              <p className="soft">{data.profile.segment === 'student' && data.profile.college ? `Written for ${data.profile.college}. ` : ''}Your code is <b className="mono">{code ?? '…'}</b>.</p>
            </header>
            <div className="card earn-share">
              <pre className="earn-msg">{message || 'Creating your link…'}</pre>
              <div className="earn-share-btns">
                <a className={`btn lg earn-wa ${code ? '' : 'disabled'}`} href={code ? wa(message) : undefined} target="_blank" rel="noopener" onClick={() => shared('whatsapp-invite')}>
                  <WhatsAppMark />Share on WhatsApp
                </a>
                <button className="btn lg secondary" disabled={!code} onClick={() => copy(message, 'msg', 'copy-message')}>{copied === 'msg' ? <Check /> : <Copy />}Copy message</button>
                <button className="btn lg secondary" disabled={!code} onClick={() => copy(link, 'link', 'copy-link')}>{copied === 'link' ? <Check /> : <Link2 />}Copy link</button>
                {'share' in navigator && <button className="btn lg ghost" disabled={!code} onClick={nativeShare}><Share2 /></button>}
              </div>
            </div>
          </section>

          <section className="earn-section">
            <header>
              <h2 className="t-title">Share a free job list</h2>
              <p className="soft">Groups love these. Each is a live Google Sheet of open roles, with your link in the message.</p>
            </header>
            <div className="card earn-list">
              {sheets.map(sh => {
                const text = code ? sheetMessage(sh.place, sheetLink(sh.key as SheetKey, code), link, reward) : '';
                return (
                  <div key={sh.key} className="earn-row">
                    <Flag country={sh.country} />
                    <span className="grow"><b>Jobs in {sh.place}</b><small>{sh.blurb}</small></span>
                    <button className="icon-btn" disabled={!code} onClick={() => copy(text, sh.key, `copy-sheet:${sh.key}`)} aria-label={`Copy the ${sh.place} message`}>{copied === sh.key ? <Check size={17} /> : <Copy size={17} />}</button>
                    <a className={`btn sm earn-wa ${code ? '' : 'disabled'}`} href={code ? wa(text) : undefined} target="_blank" rel="noopener" onClick={() => shared(`whatsapp-sheet:${sh.key}`)}><WhatsAppMark />Share</a>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="earn-section">
            <header>
              <h2 className="t-title">Where should we send your money?</h2>
              <p className="soft">UPI or a bank account in India, or a US bank account.</p>
            </header>
            <PayoutForm current={data.profile.payout} onSaved={setProfile} />
          </section>

          <section className="earn-section">
            <header><h2 className="t-title">Your friends</h2></header>
            {data.friends.length === 0 ? (
              <div className="card earn-empty"><Send size={20} /><p>No one has joined with your link yet. Your college and alumni groups are the best place to start.</p></div>
            ) : (
              <div className="card earn-list">
                {data.friends.map((f, i) => (
                  <div key={i} className="earn-row">
                    <span className="earn-avatar">{f.name[0]?.toUpperCase()}</span>
                    <span className="grow"><b>{f.name}</b><small>Joined {new Date(f.joinedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></span>
                    {f.paid ? <span className="earn-plus">+{fmtMoney(f.earned)}</span> : <span className="t-caption muted">Not paid yet</span>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {data.payouts.length > 0 && (
            <section className="earn-section">
              <header><h2 className="t-title">Payouts</h2></header>
              <div className="card earn-list">
                {data.payouts.map(p => (
                  <div key={p.id} className="earn-row">
                    <span className="grow"><b>{fmtMoney(p.amounts)}</b><small>Requested {new Date(p.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></span>
                    <span className={`badge ${p.status === 'paid' ? 'green' : ''}`}>{p.status === 'paid' ? `Paid ${p.paidAt ? new Date(p.paidAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''}` : p.status === 'rejected' ? 'Not approved' : 'On its way'}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <p className="t-caption muted earn-fine">
            You earn {data.sharePercent}% of what friends pay for Iris on this website after joining with your link or code. App store purchases aren't included.
          </p>
        </div>
        <EarnStrip feed={data.feed} pct={data.sharePercent} />
      </div>
    </div>
  );
}

function WhatsAppMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.5 9.5 0 0 1-4.84-1.33l-.35-.2-3.6.94.96-3.5-.23-.36A9.45 9.45 0 0 1 2.5 12C2.5 6.76 6.77 2.5 12.05 2.5c2.55 0 4.95 1 6.75 2.8a9.46 9.46 0 0 1 2.8 6.74c0 5.24-4.27 9.46-9.55 9.46zm8.13-17.6A11.4 11.4 0 0 0 12.05.5C5.7.5.53 5.65.53 12c0 2.03.53 4 1.54 5.75L.43 23.5l5.9-1.54A11.5 11.5 0 0 0 12.04 23.5h.01c6.34 0 11.5-5.15 11.5-11.5 0-3.07-1.2-5.95-3.37-8.1z" />
    </svg>
  );
}
