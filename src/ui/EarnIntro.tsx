import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { trackFunnel } from '@web/lib/funnel';
import { PLAN_CONFIGS } from '@/lib/billing';
import { EarnStrip } from '@web/pages/earn/payouts';

/**
 * "Earn money while applying" intro: shown once to people whose account existed before the
 * Earn page launched, the next time they open the app. Remembered per user on this device;
 * visiting /app/earn counts as seen. New sign-ups find Earn in the sidebar instead.
 */
const LAUNCH = Date.parse('2026-12-09T13:30:00Z'); // Earn page went live (7 PM IST, Dec 9)
const SHARE_PERCENT = 20; // keep in step with functions/api/earn.js
const DELAY_MS = 1200;
const key = (uid: string) => `iris-earn-intro:${uid}`;
const seen = (uid: string) => { try { return !!localStorage.getItem(key(uid)); } catch { return true; } };
const markSeen = (uid: string) => { try { localStorage.setItem(key(uid), String(Date.now())); } catch { /* private mode */ } };

const inIndia = (() => { try { return /Asia\/(Kolkata|Calcutta)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return false; } })();

/** "50 friends on Pro" in the user's currency, from the real website Pro price. */
function potential(friends: number) {
  const pro = PLAN_CONFIGS.find(p => p.id === 'pro')!.pricing[inIndia ? 'IN' : 'INTL'].monthly;
  const amount = Math.round(pro * SHARE_PERCENT / 100 * friends);
  return inIndia ? `₹${amount.toLocaleString('en-IN')}` : `$${amount.toLocaleString('en-US')}`;
}

const SKIP = /^\/app\/(earn|onboarding|first-job|upgrade|auth)/;

export function EarnIntro() {
  const { userId, session } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const createdAt = Date.parse(session?.user.created_at ?? '');
  const existing = Number.isFinite(createdAt) && createdAt < LAUNCH;

  useEffect(() => {
    if (!userId) return;
    if (pathname.startsWith('/app/earn')) { markSeen(userId); setOpen(false); return; }
    if (open || !existing || SKIP.test(pathname) || seen(userId)) return;
    const t = setTimeout(() => {
      if (seen(userId)) return;
      markSeen(userId);
      setOpen(true);
      trackFunnel('earn_intro_shown', 'login-popup', userId);
    }, DELAY_MS);
    return () => clearTimeout(t);
  }, [userId, existing, pathname, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;
  const close = () => setOpen(false);
  const go = () => { trackFunnel('earn_nav_click', 'login-popup', userId); setOpen(false); navigate('/app/earn'); };

  return createPortal(
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="earn-intro-pop" role="dialog" aria-modal="true" aria-labelledby="earn-intro-title">
        <button className="earn-intro-x" onClick={close} aria-label="Close"><X size={18} /></button>
        <div className="earn-intro-grid">
          <div className="earn-intro-body">
            <div className="earn-intro-top">
              <span className="earn-intro-coin" aria-hidden="true">$</span>
              <span className="earn-intro-new">New on Iris</span>
            </div>
            <h2 id="earn-intro-title">Get paid while you apply to jobs</h2>
            <p className="earn-intro-hook">Job hunting doesn't pay. This does.</p>
            <p className="earn-intro-lead">
              Everyone you know is job hunting too. Send them Iris, and every time one of them buys a plan on the website,
              <b> {SHARE_PERCENT}% of it is yours.</b>
            </p>
            <ol className="earn-intro-steps">
              <li><i>1</i><span><b>Share your link</b>College groups, WhatsApp, LinkedIn</span></li>
              <li><i>2</i><span><b>A friend gets a plan</b>Pro, Ultra or Lifetime</span></li>
              <li><i>3</i><span><b>You get {SHARE_PERCENT}%</b>Paid every week to {inIndia ? 'UPI or bank' : 'your bank'}</span></li>
            </ol>
            <p className="earn-intro-math">50 friends on Pro = <strong>{potential(50)}</strong> for you, every month they stay.</p>
          </div>
          <EarnStrip feed={[]} pct={SHARE_PERCENT} className="on-dark" />
        </div>
        <div className="earn-intro-actions">
          <button className="btn earn-intro-cta" onClick={go}>Start earning</button>
          <button className="earn-intro-later" onClick={close}>Maybe later</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
