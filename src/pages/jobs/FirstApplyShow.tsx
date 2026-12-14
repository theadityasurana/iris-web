/**
 * Shown once, after someone's first application: a few seconds of Iris filling in a
 * long form with their real details, then back to Home. It illustrates
 * the work; the real status lives under Applications.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApplyShowView } from './ApplyShowView';
import { applyUnits } from './applyUnits';
import { useAuth } from '@web/auth/AuthProvider';
import { CompanyLogo } from '@web/ui/bits';

const DURATION = 4000;
export const FIRST_APPLY_EVENT = 'iris:first-apply';
export interface FirstApplyDetail { title: string; company: string; logo?: string; website?: string; portalUrl?: string }

const hostOf = (url?: string) => { try { return new URL(url!).hostname; } catch { return 'company careers page'; } };

export function FirstApplyShow() {
  const { profile, email } = useAuth();
  const navigate = useNavigate();
  const [job, setJob] = useState<FirstApplyDetail | null>(null);
  const [t, setT] = useState(0);

  useEffect(() => {
    const onEvent = (e: Event) => { setT(0); setJob((e as CustomEvent<FirstApplyDetail>).detail); };
    window.addEventListener(FIRST_APPLY_EVENT, onEvent);
    return () => window.removeEventListener(FIRST_APPLY_EVENT, onEvent);
  }, []);

  useEffect(() => {
    if (!job) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      setT(Math.min(1, elapsed / DURATION));
      if (elapsed < DURATION + 900) raf = requestAnimationFrame(tick);
      else finish();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  const finish = () => { setJob(null); navigate('/app/home'); };

  const units = useMemo(() => (job ? applyUnits(profile, email, job) : []), [profile, email, job]);

  if (!job) return null;
  return (
    <ApplyShowView units={units} t={t} title={job.title} company={job.company} host={hostOf(job.portalUrl)}
      logo={<CompanyLogo name={job.company} url={job.logo} website={job.website} />} onClose={finish} />
  );
}
