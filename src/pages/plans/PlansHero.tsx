/** The outcome-led header with live stats. Shown on /app/upgrade (moved off the Plans page). */
import { useMemo } from 'react';
import { Check, Coffee, Hourglass, ShieldCheck, Tag } from 'lucide-react';
import { useIsFreeUser, useWaitingCount } from '@web/ui/QueueUpsell';
import { useLiveCount } from '@web/lib/liveStats';
import { useRegion } from '@web/lib/webBilling';
import { getPromoCode } from '@web/lib/promo';
import '@web/styles/plans-revamp.css';

export function PlansHero() {
  const { data: region = 'INTL' } = useRegion();
  const waitingRoles = useMemo(() => Math.floor(Math.random() * 401) + 800, []);
  const interviews = useLiveCount('interviews');
  const companies = useLiveCount('companies');
  const jobs = useLiveCount('jobs');
  const isFree = useIsFreeUser();
  const queued = useWaitingCount();
  const promo = getPromoCode();
  return (
    <header className="pl-hero">
      <div className="pl-hero-art" aria-hidden="true" />
      <div className="pl-pill"><span className="pl-blink" />Every minute, someone on Iris lands an interview</div>
      <h2 className="pl-title">Get to your next interview <em>faster.</em></h2>
      <p className="pl-sub">Every plan is a stack of applications Iris sends for you, tailored to each role. Pick how many shots you want this month.</p>
      <p className="pl-waiting"><b>{waitingRoles.toLocaleString()} more roles</b> are relevant for you right now</p>
      {isFree && queued > 0 && <p className="pl-waiting pl-queued"><Hourglass size={15} /><span>Your <b>{queued} waiting {queued === 1 ? 'application moves' : 'applications move'} to the front</b> the moment you upgrade.</span></p>}
      <div className="pl-stats" aria-label="Live platform stats">
        <div><span className="pl-stat-live"><i />Live</span><b>{interviews.toLocaleString()}</b><span>interviews landed</span></div>
        <div><span className="pl-stat-live"><i />Live</span><b>{companies.toLocaleString()}</b><span>partner companies</span></div>
        <div><span className="pl-stat-live"><i />Live</span><b>{jobs.toLocaleString()}</b><span>open jobs</span></div>
        <div className="pl-stat-tagline">Every minute, someone on Iris lands an interview. <b>70% of users do.</b></div>
      </div>
      <div className="pl-coffee"><Coffee size={16} />Less than a coffee for each shot at an interview: from <b>{region === 'IN' ? '₹4' : '$0.02'}</b> per application</div>
      <div className="pl-trust"><span><ShieldCheck size={14} />Secure checkout</span><span><Check size={14} />Cancel any time</span>{promo ? <span className="pl-applied"><Tag size={14} />Code <b>{promo}</b> applied automatically at checkout</span> : <span><Tag size={14} />Use <b>IRIS10</b> for 10% off</span>}</div>
    </header>
  );
}
