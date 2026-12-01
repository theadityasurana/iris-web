import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { cardDismissedRecently, dismissCard, enablePush, pushState, syncPush, type PushState } from '@web/lib/webPush';

/**
 * "Get notified" card on the jobs page. Browsers only show their permission
 * prompt after a tap, so this card's button is what opens Chrome's prompt.
 * Hidden once allowed or blocked, and for a week after "Not now".
 */
export function PushCard() {
  const [state, setState] = useState<PushState>(() => pushState());
  const [hidden, setHidden] = useState(() => cardDismissedRecently());
  const [busy, setBusy] = useState(false);

  useEffect(() => { void syncPush(); }, []);

  if (hidden || state !== 'default') return null;
  return (
    <div className="card push-card" role="region" aria-label="Notifications">
      <BellRing className="push-card-icon" aria-hidden />
      <div className="push-card-text">
        <b>Get notified about new jobs</b>
        <span>We'll tell you when fresh matches land, so you can apply first.</span>
      </div>
      <button className="btn sm" disabled={busy} onClick={async () => { setBusy(true); setState(await enablePush().catch(() => pushState())); setBusy(false); }}>
        {busy ? <span className="spinner" /> : 'Turn on'}
      </button>
      <button className="icon-btn" aria-label="Not now" onClick={() => { dismissCard(); setHidden(true); }}><X /></button>
    </div>
  );
}
