import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { trackFunnel } from '@web/lib/funnel';
import { ABANDON_REASONS, markAbandonSurveyDone, type AbandonReason } from '@web/lib/checkoutAbandon';
import '@web/styles/checkout.css';

/** Asks why someone left payment without paying. Skip writes nothing. */
export function CheckoutAbandonSurvey({ userId, onDone }: { userId?: string | null; onDone: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') finish(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = (reason?: AbandonReason) => {
    if (reason) trackFunnel('checkout_abandon_reason', reason, userId);
    markAbandonSurveyDone();
    onDone();
  };

  return createPortal(
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) finish(); }}>
      <div className="modal ck-abandon" role="dialog" aria-modal="true" aria-labelledby="ck-abandon-title">
        <button className="icon-btn ck-abandon-x" type="button" aria-label="Skip" onClick={() => finish()}><X /></button>
        <h2 id="ck-abandon-title">Why did you not complete the payment?</h2>
        <p>What stopped you?</p>
        <div className="ck-abandon-opts">
          {ABANDON_REASONS.map(r => (
            <button key={r.id} type="button" className="btn outline block" onClick={() => finish(r.id)}>{r.label}</button>
          ))}
        </div>
        <button type="button" className="btn ghost ck-abandon-skip" onClick={() => finish()}>Skip</button>
      </div>
    </div>,
    document.body,
  );
}
