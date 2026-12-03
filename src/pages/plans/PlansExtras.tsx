/** The rest of the Plans page, adapted from the mobile app's premium screen. */
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, FileText, Search, Send, Inbox } from 'lucide-react';

const WHATSAPP_NUMBER = '917722004343';
const WHATSAPP_MESSAGE = encodeURIComponent('Hey, I am looking for a discount to upgrade on Iris. Could you help me out?');
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${WHATSAPP_MESSAGE}`;

export function WhatsAppDiscount() {
  return (
    <section className="wa-discount" aria-label="Get a discount">
      <div className="wa-discount-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      </div>
      <div className="wa-discount-body">
        <div className="t-overline muted">Exclusive offer</div>
        <h2 className="t-heading">Looking for a discount?</h2>
        <p className="soft">Reach out to our team directly and we'll see what we can do for you.</p>
      </div>
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="wa-discount-btn"
        aria-label="Chat on WhatsApp to get a discount"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
        Chat on WhatsApp
      </a>
    </section>
  );
}
import { CompanyLogo } from '@web/ui/bits';
import { freeSwipesPerCycle } from '@/lib/daily-swipes';

const JOBS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
const DAYS = [7, 14, 21, 30, 45, 60, 90, 120];
// The app's estimate of minutes per application at each volume.
const MINUTES = [17, 22, 19, 26, 21, 28, 18, 24, 20, 25];
const COMPANIES = ['OpenAI', 'Anthropic', 'Stripe', 'Figma', 'Notion', 'Ramp', 'Datadog', 'Cloudflare', 'Duolingo', 'Pinterest', 'Linear', 'Uber', 'Zepto', 'Groww', 'CRED', 'Postman', 'Perplexity', 'ElevenLabs', 'Supabase', 'Replit'];

function formatTime(mins: number) {
  const h = Math.floor(mins / 60);
  if (h < 1) return `${Math.round(mins)} minutes`;
  if (h < 24) return `${h} hours`;
  const d = Math.floor(h / 24), r = h % 24;
  return r ? `${d} days, ${r} hours` : `${d} days`;
}

export function TimeSaved() {
  const [j, setJ] = useState(1);
  const [d, setD] = useState(3);
  const total = JOBS[j] * DAYS[d] * MINUTES[j];
  return (
    <section className="px-section card px-calc">
      <div>
        <div className="t-overline muted">Time saved</div>
        <h2 className="t-title">What is your search costing you?</h2>
        <p className="soft">Move the sliders to estimate the hours spent filling out forms by hand.</p>
        <label className="px-slider"><span>Applications per day <b className="num">{JOBS[j]}</b></span><input type="range" min={0} max={JOBS.length - 1} value={j} aria-label="Applications per day" onChange={e => setJ(+e.target.value)} /></label>
        <label className="px-slider"><span>Days of searching <b className="num">{DAYS[d]}</b></span><input type="range" min={0} max={DAYS.length - 1} value={d} aria-label="Days of searching" onChange={e => setD(+e.target.value)} /></label>
      </div>
      <div className="px-calc-out">
        <span className="t-overline">Filling forms by hand</span>
        <b>{formatTime(total)}</b>
        <p>{JOBS[j] * DAYS[d]} applications at about {MINUTES[j]} minutes each. With Iris, each one takes a swipe.</p>
      </div>
    </section>
  );
}

export function Hired() {
  const row = useMemo(() => [...COMPANIES, ...COMPANIES], []);
  return (
    <section className="px-section" aria-label="Companies in the Iris feed">
      <div className="t-overline muted px-center">Roles from companies like</div>
      <div className="ia-marquee"><div className="ia-marquee-track">{row.map((c, i) => <span key={i} aria-hidden={i >= COMPANIES.length} title={c}><CompanyLogo name={c} /></span>)}</div></div>
    </section>
  );
}

const STAGES = [
  { icon: Search, tab: 'Find', title: 'Iris finds what fits', body: 'It watches company career pages and ranks new roles against your resume.', rows: [['Senior Frontend Engineer · Stripe', '92%'], ['Product Engineer · Linear', '88%'], ['Data Engineer · Notion', '84%']] },
  { icon: FileText, tab: 'Prep', title: 'Your resume, tuned to the role', body: 'Keywords and requirements come from the job description. Your experience stays yours.', rows: [['Keywords matched', '12 of 14'], ['ATS score', '94 / 100'], ['Tailoring level', 'Honest']] },
  { icon: Send, tab: 'Apply', title: 'Every field, filled in', body: 'Iris completes the company’s own form, attaches your resume and submits.', rows: [['Your details', 'Filled'], ['Resume', 'Attached'], ['Screening questions', 'Answered']] },
  { icon: Inbox, tab: 'Track', title: 'Replies find their application', body: 'Confirmations and recruiter emails land in one inbox, and your tracker updates itself.', rows: [['Stripe', 'Interview'], ['Anthropic', 'Replied'], ['Vercel', 'Received']] },
];

export function Stages() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setI(n => (n + 1) % STAGES.length), 4500);
    return () => clearTimeout(t);
  }, [i, paused]);
  const s = STAGES[i];
  return (
    <section className="px-section" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="t-overline muted">What your credits do</div>
      <h2 className="t-title">One credit, the whole application.</h2>
      <div className="ia-tabs" role="tablist" style={{ marginTop: 16 }}>
        {STAGES.map((x, n) => <button key={x.tab} role="tab" aria-selected={i === n} className={i === n ? 'on' : ''} onClick={() => setI(n)}>{x.tab}{i === n && !paused && <i key={i} style={{ animationDuration: '4500ms' }} />}</button>)}
      </div>
      <article className="px-stage" key={i}>
        <div><s.icon size={26} /><h3 className="t-heading">{s.title}</h3><p>{s.body}</p></div>
        <div className="px-stage-rows" aria-label="Example">{s.rows.map(([a, b]) => <div key={a}><span className="ellipsis">{a}</span><b>{b}</b></div>)}</div>
      </article>
      <p className="t-caption muted" style={{ marginTop: 8 }}>Example data, for illustration</p>
    </section>
  );
}

export function PlansFaq() {
  const items = [
    { q: 'What is a credit?', a: 'One credit is one job application submitted for you. Website plans include the number of applications shown on each plan.' },
    { q: 'Is there a free plan?', a: `Yes. You get ${freeSwipesPerCycle()} free applications to start, with no card required.` },
    { q: 'What is the Trial plan?', a: 'A low-cost way to try Iris: 30 applications every 14 days. It renews every 14 days until you cancel, and you can move to Starter, Pro or Ultra any time.' },
    { q: 'Can I cancel any time?', a: 'Yes. Open Manage billing to cancel. Your plan and remaining credits stay active until the end of the period you paid for.' },
    { q: 'What is the difference between monthly and quarterly?', a: 'Quarterly costs less per application and gives you three months of credits at once.' },
    { q: 'Do mobile app plans work here?', a: 'Yes. A plan bought in the iOS or Android app also works on the website, but it is managed through the App Store or Google Play.' },
    { q: 'Will recruiters know I used Iris?', a: 'Your application arrives through the company’s normal portal, in your name, with your real details.' },
    { q: 'How does resume tailoring work?', a: 'Iris uses the job description to reword and reorder your resume around what matters for that role, based on your real experience. You choose how far it goes, or switch it off.' },
    { q: 'Does Iris work for remote jobs?', a: 'Yes. You can filter by remote, hybrid or on-site.' },
  ];
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="px-section">
      <div className="t-overline muted">FAQ</div>
      <h2 className="t-title" style={{ marginBottom: 14 }}>Questions before you upgrade.</h2>
      <div className="card faq-card">
        {items.map((f, i) => (
          <div className="faq-item" key={f.q}>
            <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}><span>{f.q}</span><ChevronDown size={17} style={{ transform: open === i ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} /></button>
            {open === i && <p className="t-callout soft">{f.a}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
