import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BellRing, X } from 'lucide-react';
import { enablePush, pushState } from '@web/lib/webPush';

/**
 * "Get notified about the latest jobs": a corner popup after 8 seconds on the
 * site. Allow opens the browser's permission prompt and subscribes (linked to
 * the account when signed in). Shares its "Not now" memory with the landing
 * pages' /media/notify.js, so nobody is asked twice. Not on the jobs page,
 * which has its own card.
 */
const KEY = 'iris-notify-popup';
const SNOOZE_MS = 7 * 24 * 3600_000;
const DELAY_MS = 8000;

const snoozed = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < SNOOZE_MS; } catch { return true; } };
const snooze = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode */ } };

export function NotifyPopup() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const skip = pathname.startsWith('/app/jobs') || pathname.startsWith('/app/auth/callback');

  useEffect(() => {
    if (skip || open || pushState() !== 'default' || snoozed()) return;
    const t = setTimeout(() => { if (pushState() === 'default' && !snoozed()) setOpen(true); }, DELAY_MS);
    return () => clearTimeout(t);
  }, [skip, open]);

  useEffect(() => { if (skip && open && !done) setOpen(false); }, [skip, open, done]);

  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <div className="notify-popup" role="dialog" aria-label="Job notifications">
      <button className="notify-x" aria-label="Close" onClick={() => { snooze(); close(); }}><X /></button>
      <p className="notify-title"><BellRing />{done ? 'You’re all set' : 'Get notified about the latest jobs'}</p>
      <p className="notify-body">{done ? 'We’ll let you know when new matching jobs land.' : 'New roles that match you, the moment they’re posted. No spam, turn off anytime.'}</p>
      {!done && (
        <div className="notify-actions">
          <button className="btn sm" disabled={busy} onClick={async () => {
            setBusy(true);
            const state = await enablePush().catch(() => pushState());
            setBusy(false);
            if (state === 'granted') { setDone(true); setTimeout(close, 2500); } else { snooze(); close(); }
          }}>{busy ? <span className="spinner" /> : 'Allow'}</button>
          <button className="btn ghost sm" onClick={() => { snooze(); close(); }}>Not now</button>
        </div>
      )}
    </div>
  );
}
