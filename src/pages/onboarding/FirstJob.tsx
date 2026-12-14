/**
 * The last moment of onboarding: Iris picks one strong match from the real feed
 * and offers to apply. Everything shown comes from the job and the person's profile.
 */
import { useEffect, useMemo, useState } from 'react';
import { useLightTheme } from '@web/lib/useLightTheme';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Banknote, Briefcase, Check, Globe2, GraduationCap, MapPin, Users } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useToast } from '@web/ui/Toast';
import { CompanyLogo, formatSalary } from '@web/ui/bits';
import { titleMatchesKeyword } from '@/lib/feed-policy';
import { fetchJobById } from '@/lib/jobs';
import { CardSections } from '@web/pages/jobs/JobParts';
import type { Job } from '@/types';
import { EMPTY_FILTERS, useFeed } from '@web/pages/jobs/useFeed';
import { useJobActions } from '@web/pages/jobs/useJobActions';
import { FirstApplyShow } from '@web/pages/jobs/FirstApplyShow';
import Welcome from './Welcome';

const NO_TAGS: string[] = [];
const THINK_MS = 2600;
const MODE: Record<string, string> = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' };

function reasons(job: Job, roles: string[], skills: string[]) {
  const out: string[] = [];
  const title = (job.jobTitle || '').toLowerCase();
  const role = roles.find(r => titleMatchesKeyword(title, r.toLowerCase()));
  if (role) out.push(`Lines up with your target role, ${role}.`);
  const have = new Set(skills.map(s => s.toLowerCase()));
  const shared = (job.skills ?? []).filter(s => have.has(s.toLowerCase())).slice(0, 3);
  if (shared.length) out.push(`Asks for skills on your resume: ${shared.join(', ')}.`);
  if (job.locationType === 'remote') out.push('You can do this one remotely.');
  return out.slice(0, 3);
}

export default function FirstJob() {
  useLightTheme();
  const { profile, swipedJobIds } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const feed = useFeed(profile, swipedJobIds, NO_TAGS, EMPTY_FILTERS);
  const actions = useJobActions();
  const [thinking, setThinking] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  // Straight from onboarding: show the welcome letter first while the feed loads behind it.
  const [welcome, setWelcome] = useState(() => { try { return sessionStorage.getItem('iris_show_first_job') === '1'; } catch { return false; } });

  useEffect(() => { try { sessionStorage.removeItem('iris_show_first_job'); } catch { /* private mode */ } }, []);
  useEffect(() => {
    if (welcome) return;
    document.title = 'Your first match | Iris';
    window.scrollTo(0, 0);
    const t = setTimeout(() => setThinking(false), THINK_MS);
    return () => clearTimeout(t);
  }, [welcome]);

  const job = useMemo(() => [...feed.visible].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))[0] ?? null, [feed.visible]);
  const more = Math.max(0, feed.visible.length - 1);
  const ready = !thinking && !!job;
  // The feed row is light: load the whole posting for the card's details.
  const [full, setFull] = useState<Job | null>(null);
  useEffect(() => {
    if (!job?.id) return;
    let current = true;
    fetchJobById(job.id).then(j => { if (current && j) setFull(j); }).catch(() => {});
    return () => { current = false; };
  }, [job?.id]);
  const detail = job && full?.id === job.id ? { ...job, ...full, companyLogo: job.companyLogo || full.companyLogo } : job;
  const size = detail?.companySize && !/^(null|unknown|other|not specified)$/i.test(detail.companySize) ? detail.companySize : null;
  const empty = !thinking && feed.initialLoaded && !feed.loading && !job;

  const why = useMemo(() => (job ? reasons(job, profile?.desiredRoles ?? [], profile?.skills ?? []) : []), [job, profile]);
  const salary = job ? formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod, job.salaryRangeRaw) : null;
  const exp = job?.experienceLevel && job.experienceLevel !== 'Not specified' ? job.experienceLevel : null;

  const apply = async () => {
    if (!job) return;
    setApplying(true);
    const outcome = await actions.apply(job);
    setApplying(false);
    if (outcome === 'applied') {
      feed.remove(job.id);
      setApplied(true);
    } else if (outcome === 'failed') {
      toast('Your application could not be queued. Please try again.', 'error');
    }
  };
  const skip = () => { if (!job) return; feed.remove(job.id); actions.skip(job); };

  const backToBrief = () => {
    try { sessionStorage.setItem('iris_onboarding_edit', '1'); sessionStorage.setItem('iris_show_first_job', '1'); } catch { /* private mode */ }
    navigate('/app/onboarding');
  };
  if (welcome) return <Welcome firstName={(profile?.name ?? '').split(' ')[0]} onContinue={() => setWelcome(false)} onBack={backToBrief} />;

  // Anyone whose feed comes back empty goes straight on to Home.
  if (empty) return <Navigate to="/app/home" replace />;

  return (
    <div className="fj">
      {/* One sheet: what happens on the left, the job itself on the right. Stacks on phones. */}
      <div className="fj-sheet">
        <div className="fj-head">
          <span className="fj-badge">{ready && more > 0 ? <><b className="num">{more}</b> more matches waiting</> : 'Your first match'}</span>
          <h1 className="fj-title">{ready ? 'Your agent picked one to start with.' : 'Your agent is choosing your first job.'}</h1>
          <p className="fj-sub">{ready ? 'Tap apply and Iris does the form for you.' : 'Reading your profile against today’s live roles.'}</p>
        </div>

        <article className={`fj-card ${ready ? 'ready' : ''}`} aria-busy={!ready}>
          {ready && job ? (
            <>
              <header>
                <CompanyLogo name={job.companyName} url={job.companyLogo} website={job.companyWebsite} size="xl" />
                <div className="grow"><b className="ellipsis">{job.companyName}</b>{detail?.industry && <div className="t-callout muted ellipsis">{detail.industry}</div>}</div>
              </header>
              <h2 className="fj-role">{job.jobTitle}</h2>
              <dl className="fj-facts">
                <div><dt><MapPin />Location</dt><dd>{job.location}</dd></div>
                <div><dt><Globe2 />Work style</dt><dd>{MODE[job.locationType] ?? 'On-site'}</dd></div>
                {salary && <div><dt><Banknote />Salary</dt><dd>{salary}</dd></div>}
                {exp && <div><dt><GraduationCap />Level</dt><dd>{exp}</dd></div>}
                {detail?.employmentType && <div><dt><Briefcase />Job type</dt><dd>{detail.employmentType}</dd></div>}
                {size && <div><dt><Users />Company size</dt><dd>{size}</dd></div>}
              </dl>
              {why.length > 0 && (
                <div className="fj-why">
                  <div className="t-overline muted">Why this one</div>
                  <ul>{why.map(w => <li key={w}><span><Check size={12} /></span>{w}</li>)}</ul>
                </div>
              )}
              {detail && <div className="fj-more"><CardSections job={detail} /></div>}
            </>
          ) : (
            <div aria-hidden="true">
              <header><div className="sk" style={{ width: 56, height: 56, borderRadius: 14 }} /><div className="grow stack gap-6"><div className="sk" style={{ height: 15, width: '48%' }} /><div className="sk" style={{ height: 10, width: '26%' }} /></div></header>
              <div className="sk" style={{ height: 26, width: '72%', marginTop: 22 }} />
              <div className="fj-facts">{[0, 1, 2, 3].map(n => <div key={n} className="sk" style={{ height: 56, borderRadius: 14 }} />)}</div>
              <div className="fj-think"><span className="spinner" /><span className="t-callout soft">Picking the one to start with…</span></div>
              <div className="stack gap-6">{[92, 78, 58].map(w => <div key={w} className="sk" style={{ height: 10, width: `${w}%` }} />)}</div>
            </div>
          )}
        </article>

        <div className="fj-act">
          <ol className="fj-steps">
            <li><span>1</span>Iris fills in the form from your resume and answers.</li>
            <li><span>2</span>It submits on the company’s own job portal.</li>
            <li><span>3</span>You follow it under Applications.</li>
          </ol>
          <div className="fj-btns">
            <button className="btn lg block fj-cta" disabled={!ready || applying} onClick={apply}>{applying ? <><span className="spinner" />Sending to your agent</> : <>Apply with agent<ArrowRight /></>}</button>
            <button className="btn outline block fj-skip" disabled={!ready || applying} onClick={skip}>Not for me, show another</button>
          </div>
          <p className="fj-note">This is a real application and uses one credit.</p>
          <Link to="/app/home" className="link t-caption">Go to my dashboard</Link>
        </div>
      </div>
      {applied && <FirstApplyFallback onDone={() => navigate('/app/home')} />}
      <FirstApplyShow />
    </div>
  );
}

/** A returning device has already seen the show, so just move on. */
function FirstApplyFallback({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(() => { if (!document.querySelector('.fa-wrap')) onDone(); }, 150);
    return () => clearTimeout(t);
  }, [onDone]);
  return null;
}
