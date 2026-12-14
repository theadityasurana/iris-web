import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';

export function Panel({ title, sub, edit, action, children }: { title?: string; sub?: string; edit?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="pf-panel">
      {title && (
        <header className="pf-panel-head">
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          {edit ? <Link to={edit} className="pf-edit" aria-label={`Edit ${title}`}><Pencil size={13} />Edit</Link> : action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Row({ label, edit, action, children }: { label: string; edit?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="pf-row">
      <span className="pf-label">{label}</span>
      <div className="pf-value">{children}</div>
      {edit ? <Link to={edit} className="pf-edit" aria-label={`Edit ${label}`}><Pencil size={13} />Edit</Link> : action ?? <span />}
    </div>
  );
}

export function Tags({ items, top }: { items?: (string | null | undefined)[]; top?: string[] }) {
  const list = (items ?? []).filter((x): x is string => !!x);
  if (!list.length) return <em>Not set</em>;
  return <div className="pf-tags">{list.map(i => <span key={i} className={`pf-tag ${top?.includes(i) ? 'top' : ''}`}>{i}</span>)}</div>;
}
