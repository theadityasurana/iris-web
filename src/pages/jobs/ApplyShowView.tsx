/**
 * The picture of an application being filled: a long company form, typed at
 * speed and scrolling as it goes. Presentational only; `t` runs 0 → 1.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Check, ChevronDown, FileText, Lock, Sparkles } from 'lucide-react';

export type ApplyUnit =
  | { kind: 'section'; label: string; sub?: string }
  | { kind: 'file' | 'area' | 'select' | 'text'; label: string; value: string; wide?: boolean }
  | { kind: 'yesno'; label: string; value: boolean }
  | { kind: 'check'; label: string }
  | { kind: 'submit' };

const WEIGHT: Record<ApplyUnit['kind'], number> = { section: 0.3, file: 1.2, area: 2.2, select: 0.7, text: 1, yesno: 0.6, check: 0.4, submit: 0.8 };
const FILL_END = 0.92;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function ApplyShowView({ units, t, title, company, host, logo, onClose }: {
  units: ApplyUnit[]; t: number; title: string; company: string; host: string; logo: ReactNode; onClose: () => void;
}) {
  const view = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);

  // Each field gets a slice of the run in proportion to how much there is to fill in.
  const total = units.reduce((s, u) => s + WEIGHT[u.kind], 0);
  let acc = 0;
  const span = units.map(u => { const a = acc; acc += (WEIGHT[u.kind] / total) * FILL_END; return { a, b: acc }; });
  const found = span.findIndex(s => t < s.b);
  const cur = found < 0 ? units.length - 1 : found;
  const done = t >= 0.95;
  const count = units.filter(u => u.kind !== 'section' && u.kind !== 'submit').length;
  const filled = units.filter((u, i) => u.kind !== 'section' && u.kind !== 'submit' && t >= span[i].b).length;

  // Keep the field being typed a little above the middle, moving smoothly to the next.
  useLayoutEffect(() => {
    const box = view.current, now = rows.current[cur];
    if (!box || !now) return;
    const next = rows.current[cur + 1] ?? now;
    const frac = clamp((t - span[cur].a) / (span[cur].b - span[cur].a));
    box.scrollTop = now.offsetTop + (next.offsetTop - now.offsetTop) * frac - box.clientHeight * 0.42;
  });

  const render = (u: ApplyUnit, p: number, on: boolean) => {
    if (u.kind === 'section') return <div className="fa-sec"><b>{u.label}</b>{u.sub && <small>{u.sub}</small>}</div>;
    if (u.kind === 'submit') return <div className={`fa-submit ${on ? 'on' : ''}`}>Submit application</div>;
    if (u.kind === 'check') return <div className="fa-check"><span className={p > 0.5 ? 'on' : ''}>{p > 0.5 && <Check size={12} />}</span>{u.label}</div>;
    if (u.kind === 'yesno') {
      const pick = p > 0.5 ? u.value : null;
      return <><label>{u.label}</label><div className="fa-yn"><span className={pick === true ? 'on' : ''}>Yes</span><span className={pick === false ? 'on' : ''}>No</span></div></>;
    }
    if (u.kind === 'file') {
      return (
        <>
          <label>{u.label}</label>
          <div className={`fa-file ${on ? 'on' : ''}`}>
            {p > 0.3 ? <><FileText size={18} /><div className="grow"><b className="ellipsis">{u.value}</b><i><em style={{ width: `${clamp((p - 0.3) / 0.6) * 100}%` }} /></i></div>{p > 0.9 && <Check size={16} />}</> : <span>Upload file</span>}
          </div>
        </>
      );
    }
    if (u.kind === 'select') {
      return <><label>{u.label}</label><div className={`fa-input ${on ? 'on' : ''}`}><span className={p > 0.45 ? '' : 'ph'}>{p > 0.45 ? u.value : 'Select…'}</span><ChevronDown size={14} /></div></>;
    }
    const text = u.value.slice(0, Math.ceil(p * u.value.length));
    return <><label>{u.label}</label><div className={`fa-input ${u.kind === 'area' ? 'area' : ''} ${on ? 'on' : ''}`}><span>{text}{on && p < 1 && <i className="fa-caret" />}</span></div></>;
  };

  return (
    <div className="fa-wrap" role="dialog" aria-modal="true" aria-label={`Iris is applying to ${company}`}>
      <div className="fa fa-long">
        <div className="fa-head">
          {logo}
          <div className="grow">
            <div className="t-overline muted">Your first application</div>
            <h2 className="t-title">{done ? <>Submitted to <em>{company}.</em></> : <>Iris is applying to <em>{company}.</em></>}</h2>
            <p className="t-callout soft ellipsis">{title}</p>
          </div>
        </div>

        <div className="fa-browser">
          <div className="fa-bar"><span /><span /><span /><div className="fa-url"><Lock size={11} />{host}</div></div>
          <div className="fa-view" ref={view} aria-hidden="true">
            <div className="fa-sheet">
              <div className="fa-job"><b>{title}</b><small>{company} · Application</small></div>
              <div className="fa-grid">
                {units.map((u, i) => {
                  const p = clamp((t - span[i].a) / (span[i].b - span[i].a));
                  const wide = u.kind !== 'text' && u.kind !== 'select' ? true : !!u.wide;
                  return <div key={i} ref={el => { rows.current[i] = el; }} className={`fa-unit ${wide ? 'wide' : ''}`}>{render(u, p, i === cur && t < FILL_END)}</div>;
                })}
              </div>
            </div>
          </div>
          {!done && <div className="fa-pill"><Sparkles size={13} />{t < FILL_END ? 'Filling application' : 'Submitting'}<small className="num">{filled}/{count}</small></div>}
          {done && <div className="fa-done"><span><Check size={34} /></span><b>Application submitted</b><small>{company} · {title}</small></div>}
        </div>

        <div className="fa-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(t * 100)} aria-label="Application progress"><i style={{ width: `${t * 100}%` }} /></div>
        <div className="row between gap-12">
          <p className="t-caption muted">A preview of the work. Follow the real status in Applications.</p>
          <button className="btn ghost sm" onClick={onClose}>{done ? 'Continue' : 'Skip'}</button>
        </div>
      </div>
    </div>
  );
}
