/**
 * Shown once, right after onboarding and before the first job: a welcome letter
 * that names the pain of job hunting today and shows the same live counters
 * as the landing page hero (src/lib/liveStats.ts).
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLiveCount } from '@web/lib/liveStats';

const fmt = (n: number) => n.toLocaleString('en-US');

/** Rolls up from 0 to the live number once it scrolls into view, then follows it. */
function RollingCount({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const [bump, setBump] = useState(false);
  const prev = useRef(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setShown(value); setDone(true); return; }
    let timer = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = Date.now();
      const D = 1800;
      const tick = () => {
        const p = Math.min(1, (Date.now() - t0) / D);
        setShown(Math.round(value * (1 - Math.pow(1 - p, 4))));
        if (p < 1) timer = window.setTimeout(tick, 16); else setDone(true);
      };
      tick();
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); clearTimeout(timer); };
    // Roll up once, to the value at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!done) return;
    setShown(value);
    if (value !== prev.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 1400);
      prev.current = value;
      return () => clearTimeout(t);
    }
  }, [value, done]);

  return <span ref={ref} className={`wl-big num ${bump ? 'bump' : ''}`}>{fmt(shown)}</span>;
}

/** Fades a block in as it scrolls into view. */
function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`wl-reveal ${inView ? 'in' : ''} ${className}`} style={{ '--d': `${delay}ms` } as CSSProperties}>{children}</div>;
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 9) * 0.08,
  dur: 2.4 + ((i * 13) % 10) / 10,
  rot: (i * 47) % 360,
  hue: ['var(--brand)', 'var(--ok)', '#f2b84b', '#e86f8a', '#5aa9e6'][i % 5],
}));

export default function Welcome({ firstName, onContinue, onBack }: { firstName: string; onContinue: () => void; onBack: () => void }) {
  const interviews = useLiveCount('interviews');
  const companies = useLiveCount('companies');
  const jobs = useLiveCount('jobs');
  const name = firstName.trim();

  useEffect(() => { document.title = 'Welcome to Iris'; window.scrollTo(0, 0); }, []);

  return (
    <div className="wl">
      <div className="wl-confetti" aria-hidden="true">
        {CONFETTI.map((c, i) => (
          <i key={i} style={{ left: `${c.left}%`, background: c.hue, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, transform: `rotate(${c.rot}deg)` }} />
        ))}
      </div>

      <button className="btn ghost sm wl-back" onClick={onBack}><ArrowLeft />Back to my brief</button>
      <div className="wl-inner">
        <header className="wl-hero">
          <div className="wl-kicker t-overline">Welcome to Iris 🎉</div>
          <h1>{name ? <>{name}, you just made a <em>great decision.</em></> : <>You just made a <em>great decision.</em></>}</h1>
        </header>

        <div className="wl-grid">
        <section className="wl-pain">
          <Reveal delay={0}><p className="wl-lead">Let’s be honest about what job hunting looks like right now.</p></Reveal>
          <Reveal delay={90}><p>The market is brutal. There are layoffs every week, hiring freezes everywhere, and “recession” is in every headline. Companies are hiring fewer people and expecting more from each one.</p></Reveal>
          <Reveal delay={180}><p>When a job goes up, hundreds of people apply within a day. Most of them found it on LinkedIn, just like you did.</p></Reveal>
          <Reveal delay={270}><p>So you rewrite the same cover letter. You type the same answers into the same forms. Every application eats 30 or 40 minutes of your evening. Then you wait, and usually nothing comes back. <span className="wl-strike">Not even a rejection.</span></p></Reveal>
          <Reveal delay={360}><p>It isn’t that you’re not good enough. You’re doing exactly what everyone else does, in the same place, at the same time. <b>If everyone applies the same way, nobody stands out.</b> Doing more of it won’t get you a different result.</p></Reveal>
          <Reveal delay={450}><p className="wl-turn">You have to do something different.</p></Reveal>
          <Reveal delay={540}><p className="wl-sodid">So you did.</p></Reveal>
        </section>

        <div className="wl-side">
        <Reveal className="wl-stat-wrap" delay={500}>
          <section className="wl-stat" aria-label="Live Iris numbers">
            <div className="wl-live t-overline"><span className="wl-dot" aria-hidden="true" />Live</div>
            <RollingCount value={interviews} />
            <div className="wl-stat-label">people on Iris have landed interviews</div>
            <p className="wl-every"><b>Every minute, someone on Iris lands one.</b></p>
            <div className="wl-minis">
              <div><b className="num">{fmt(companies)}</b><span>companies hiring</span></div>
              <div><b className="num">{fmt(jobs)}</b><span>live jobs</span></div>
            </div>
          </section>
        </Reveal>

        <Reveal className="wl-vs-wrap" delay={650}>
          <section className="wl-vs">
            <div className="wl-col old">
              <div className="t-overline">Before Iris</div>
              <ul>
                <li>Hours of forms every week</li>
                <li>The same LinkedIn queue as everyone else</li>
                <li>Retyping your life story</li>
                <li>Silence</li>
              </ul>
            </div>
            <div className="wl-col new">
              <div className="t-overline">With Iris</div>
              <ul>
                <li><b>A few seconds per job</b></li>
                <li><span>Matched to roles that fit <em>you</em></span></li>
                <li>Your agent applies on the company’s own site</li>
                <li><b>Interviews</b></li>
              </ul>
            </div>
          </section>
        </Reveal>

        <Reveal className="wl-end" delay={800}>
          <p>You’ve done the hard part. From here, you swipe right on jobs you like and Iris does the rest.</p>
        </Reveal>
        </div>
        </div>
      </div>

      <div className="wl-bar">
        <div className="wl-bar-in">
          <p className="wl-ready">Your first match is ready.</p>
          <button className="btn lg block wl-cta" onClick={onContinue}>Show me my first job<ArrowRight /></button>
        </div>
      </div>
    </div>
  );
}
