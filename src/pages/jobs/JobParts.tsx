import type { ReactNode } from 'react';
import { displayMatchScore } from '@/lib/match-scoring';
import { Link } from 'react-router-dom';
import { MapPin, Briefcase, Users, Building2, ExternalLink, GraduationCap, Banknote, Globe2, Bookmark, Sparkles } from 'lucide-react';
import type { Job } from '@/types';
import { CompanyLogo, formatSalary } from '@web/ui/bits';

const MODE: Record<string, string> = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' };

export type ApplyPhase = 'flip' | 'out' | null;
/** How long the "AI is applying" face holds after the flip starts, then how long it takes to leave. */
export const APPLY_FLIP_MS = 1500;
export const APPLY_OUT_MS = 320;
/** Home and Browse use a slower, step-by-step face so people see the work happening. */
export const APPLY_FLIP_LONG_MS = 5000;

/**
 * Wraps a job card so Apply can flip it over to an "AI is applying for you"
 * face before it leaves. The back face only mounts while applying, so its
 * step animation starts in sync with the flip.
 */
export function ApplyFlip({ phase, company, children, long = false }: { phase: ApplyPhase; company: string; children: ReactNode; long?: boolean }) {
  const steps = long
    ? ['Customizing your resume', 'Opening application portal', 'Filling in the application', `Applying to ${company}`]
    : ['Reading the role', 'Tailoring your answers', `Sending to ${company}`];
  return (
    <div className={`apply-flip ${long ? 'long' : ''} ${phase ? 'flipped' : ''} ${phase === 'out' ? 'out' : ''}`}>
      <div className="apply-flip-inner">
        <div className="apply-flip-front" aria-hidden={phase ? true : undefined}>{children}</div>
        {phase && (
          <div className="apply-flip-back" role="status" aria-live="polite">
            <div className="applying-orb"><Sparkles /></div>
            <div className="applying-title">AI is applying for you<span className="applying-dots"><i /><i /><i /></span></div>
            <div className="applying-steps">{steps.map(t => <span key={t} className="ellipsis">{t}</span>)}</div>
            <div className="applying-bar"><i /></div>
          </div>
        )}
      </div>
    </div>
  );
}

export function matchTone(realScore: number) {
  // Coloured by the displayed (80–100%) score.
  const score = displayMatchScore(realScore);
  if (score >= 75) return 'green';
  if (score >= 50) return 'amber';
  return '';
}

export function JobFacts({ job }: { job: Job }) {
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod, job.salaryRangeRaw);
  return (
    <div className="facts">
      <span><MapPin />{job.location}</span>
      <span><Globe2 />{MODE[job.locationType] ?? 'On-site'}</span>
      <span><Briefcase />{job.employmentType}</span>
      {job.experienceLevel && job.experienceLevel !== 'Not specified' && <span><GraduationCap />{job.experienceLevel}</span>}
      {salary && <span><Banknote />{salary}</span>}
    </div>
  );
}

/** Score bands, same wording everywhere the score appears. */
export function matchBand(score: number) {
  if (score >= 85) return { label: 'Best match', strong: true };
  if (score >= 70) return { label: 'Top pick', strong: true };
  if (score >= 60) return { label: 'Strong fit', strong: false };
  return { label: 'Worth applying', strong: false };
}

/** Postings sometimes carry raw markdown: show plain text, never links or ### marks. */
function stripMarkdown(s: string): string {
  return s
    .replace(/\[([^\]]*)\]\s*\(\s*https?:[^)]*\)?/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/[\[\]]/g, '')
    .replace(/^#+\s*/, '')
    .replace(/\*\*|__/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitLines(text: string): string[] {
  return text.split(/\n+|•|·/).map(s => stripMarkdown(s).replace(/^[-*\s]+/, '').trim()).filter(s => s.length > 2);
}

// The mapper fills missing text with stock sentences; cards show only real text.
const STOCK = /^No description available|^Please refer to the job description|is an innovative organization looking for/;
const real = (text?: string) => (text && !STOCK.test(text) && !text.includes('is an innovative organization looking for') ? text.trim() : '');

/** Stored descriptions can stop mid-word: end on the last full sentence. */
function wholeSentences(text: string): string {
  if (!text || /[.!?…]$/.test(text)) return text;
  const end = Math.max(text.lastIndexOf('. '), text.lastIndexOf('.\n'));
  return end > 80 ? text.slice(0, end + 1) : `${text}…`;
}

/** Bullet points for a card: the listed requirements, else the lines under the posting's own list heading. */
function highlights(job: Job): string[] {
  if (job.requirements.length) return job.requirements;
  const lines = splitLines(real(job.detailedRequirements) || real(job.description));
  const at = lines.findIndex(l => l.length < 80 && /requirement|qualification|responsibilit|what you|you have|you will|looking for/i.test(l));
  const fits = (l: string) => l.length >= 25 && l.length <= 260;
  const listed = lines.slice(at + 1).filter(fits);
  return listed.length >= 3 ? listed : lines.flatMap(l => l.split(/(?<=[.!?])\s+(?=[A-Z])/)).filter(fits);
}

/** Every short fact we hold about the job, as coloured chips. */
function JobChips({ job }: { job: Job }) {
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod, job.salaryRangeRaw);
  const chips: [string | undefined | null, string, typeof MapPin?][] = [
    [job.industry, 'violet', Building2],
    [job.companyType, 'green'],
    [job.employmentType, 'amber', Briefcase],
    [MODE[job.locationType] ?? 'On-site', 'plain', Globe2],
    [job.experienceLevel !== 'Not specified' ? job.experienceLevel : null, 'blue', GraduationCap],
    [salary, 'plain', Banknote],
    [job.educationLevel, 'blue', GraduationCap],
    [job.companySize, 'plain', Users],
  ];
  return (
    <div className="jc-chips">
      {chips.map(([label, tone, Icon]) => label && !/^(null|unknown|other|not specified)$/i.test(label) ? <span key={`${tone}-${label}`} className={tone}>{Icon && <Icon />}{label}</span> : null)}
    </div>
  );
}

/** The written part of a card: requirements first, then skills, benefits and the role itself. */
export function CardSections({ job }: { job: Job }) {
  const points = highlights(job);
  // Without listed requirements the bullets come from this same text, so don't print it twice.
  const about = job.requirements.length || !points.length ? wholeSentences(real(job.description)) : '';
  const company = real(job.companyDescription);
  return (
    <>
      {points.length > 0 && (
        <section>
          <h4>{job.requirements.length ? 'Requirements' : 'Highlights'}</h4>
          <ul className="jc-points">{points.slice(0, 20).map((r, i) => <li key={i}>{r}</li>)}</ul>
        </section>
      )}
      {job.skills.length > 0 && (
        <section>
          <h4>Skills</h4>
          <div className="jc-tags">{job.skills.map(s => <span key={s}>{s}</span>)}</div>
        </section>
      )}
      {job.benefits.length > 0 && (
        <section>
          <h4>Benefits</h4>
          <div className="jc-tags">{job.benefits.map(b => <span key={b}>{b}</span>)}</div>
        </section>
      )}
      {about && (
        <section className="jc-about">
          <h4>About the role</h4>
          <p>{about}</p>
        </section>
      )}
      {company && (
        <section className="jc-about">
          <h4>About {job.companyName}</h4>
          <p>{company}</p>
        </section>
      )}
    </>
  );
}

/** Feed card: used by Home and the Jobs grid. */
export function JobTile({ job, onSave, onPass, onApply, busy }: { job: Job; onSave: () => void; onPass: () => void; onApply: () => void; busy?: boolean }) {
  return (
    <article className="tile job-tile">
      <header className="tile-head">
        <CompanyLogo name={job.companyName} url={job.companyLogo} website={job.companyWebsite} size="xl" />
        <div className="grow">
          <Link to={`/app/companies/${encodeURIComponent(job.companyName)}`} className="tile-company ellipsis">{job.companyName}</Link>
          {job.industry && <div className="t-caption muted ellipsis">{job.industry}</div>}
        </div>
      </header>
      <div className="tile-body">
        <h3 className="tile-title"><Link to={`/app/jobs/${job.id}`}>{job.jobTitle}</Link></h3>
        <div className="tile-place"><MapPin />{job.location}</div>
        <JobChips job={job} />
        <CardSections job={job} />
      </div>
      <footer className="tile-actions">
        <button className="btn outline" onClick={onSave} disabled={busy}><Bookmark />Save</button>
        <button className="btn outline" onClick={onPass} disabled={busy}>Pass</button>
        <button className="btn" onClick={onApply} disabled={busy}>Apply</button>
      </footer>
    </article>
  );
}

export function JobTileSkeleton() {
  return (
    <div className="tile job-tile" aria-hidden="true">
      <div className="tile-head">
        <div className="sk" style={{ width: 76, height: 76, borderRadius: 18, flexShrink: 0 }} />
        <div className="grow stack gap-6"><div className="sk" style={{ height: 15, width: '60%' }} /><div className="sk" style={{ height: 11, width: '38%' }} /></div>
        <div className="sk" style={{ width: 44, height: 30 }} />
      </div>
      <div className="tile-body stack gap-8">
        <div className="sk" style={{ height: 22, width: '82%' }} />
        <div className="sk" style={{ height: 11, width: '30%' }} />
        <div className="row gap-6 wrap" style={{ marginTop: 8 }}><div className="sk" style={{ height: 28, width: 96, borderRadius: 99 }} /><div className="sk" style={{ height: 28, width: 76, borderRadius: 99 }} /><div className="sk" style={{ height: 28, width: 104, borderRadius: 99 }} /></div>
      </div>
      <div className="tile-actions"><div className="sk" style={{ height: 42, flex: 1, borderRadius: 99 }} /><div className="sk" style={{ height: 42, flex: 1, borderRadius: 99 }} /><div className="sk" style={{ height: 42, flex: 1, borderRadius: 99 }} /></div>
    </div>
  );
}

/** The swipe card. */
export function JobCard({ job }: { job: Job }) {
  return (
    <article className="job-card">
      <header className="row gap-12">
        <CompanyLogo name={job.companyName} url={job.companyLogo} website={job.companyWebsite} size="xl" />
        <div className="grow">
          <div className="t-callout muted ellipsis">{job.companyName}</div>
          <h2 className="t-heading clamp-2" style={{ marginTop: 2 }}>{job.jobTitle}</h2>
          <div className="tile-place"><MapPin />{job.location}</div>
        </div>
      </header>
      {/* Scrolls inside the card; sideways drags still swipe it. */}
      <div className="jc-body">
        <JobChips job={job} />
        {job.relevanceTier === 'adjacent' && <div className="t-caption muted">A transferable role from a neighbouring field</div>}
        {job.fitWriteup && (
          <div className="fit">
            <div className="t-overline muted">Why it fits</div>
            <p className="t-callout soft" style={{ marginTop: 6 }}>{job.fitWriteup}</p>
          </div>
        )}
        <CardSections job={job} />
      </div>
    </article>
  );
}

/** Full job information; used beside the deck and on /app/jobs/:id. */
export function JobDetail({ job, compact, embedded }: { job: Job; compact?: boolean; embedded?: boolean }) {
  const Title = embedded ? 'h2' : 'h1';
  const requirements = job.requirements.length ? job.requirements : [];
  return (
    <div className="job-detail">
      {!compact && (
        <header className="row gap-16" style={{ alignItems: 'flex-start' }}>
          <CompanyLogo name={job.companyName} url={job.companyLogo} website={job.companyWebsite} size="lg" />
          <div className="grow">
            <Link to={`/app/companies/${encodeURIComponent(job.companyName)}`} className="t-callout muted">{job.companyName}</Link>
            <Title className="t-title" style={{ marginTop: 2 }}>{job.jobTitle}</Title>
          </div>
        </header>
      )}
      {!compact && <JobFacts job={job} />}

      {job.fitWriteup && (
        <section className="jd-section">
          <h3 className="t-sub">Why it fits you</h3>
          <p className="t-body soft" style={{ marginTop: 8 }}>{job.fitWriteup}</p>
        </section>
      )}

      <section className="jd-section">
        <h3 className="t-sub">About the role</h3>
        <div className="prose" style={{ marginTop: 8 }}>{job.description}</div>
      </section>

      {requirements.length > 0 && (
        <section className="jd-section">
          <h3 className="t-sub">Requirements</h3>
          <ul className="bullets">{requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </section>
      )}
      {requirements.length === 0 && job.detailedRequirements && job.detailedRequirements !== job.description && (
        <section className="jd-section">
          <h3 className="t-sub">Requirements</h3>
          <ul className="bullets">{splitLines(job.detailedRequirements).slice(0, 14).map((r, i) => <li key={i}>{r}</li>)}</ul>
        </section>
      )}

      {job.skills.length > 0 && (
        <section className="jd-section">
          <h3 className="t-sub">Skills</h3>
          <div className="chips" style={{ marginTop: 10 }}>{job.skills.map(s => <span key={s} className="chip static">{s}</span>)}</div>
        </section>
      )}

      {job.benefits.length > 0 && (
        <section className="jd-section">
          <h3 className="t-sub">Benefits</h3>
          <ul className="bullets">{job.benefits.map((b, i) => <li key={i}>{b}</li>)}</ul>
        </section>
      )}

      <section className="jd-section">
        <h3 className="t-sub">About {job.companyName}</h3>
        <p className="t-body soft" style={{ marginTop: 8 }}>{job.companyDescription}</p>
        <div className="facts" style={{ marginTop: 12 }}>
          {job.industry && <span><Building2 />{job.industry}</span>}
          {job.companySize && <span><Users />{job.companySize}</span>}
          {job.companyWebsite && (
            <a href={job.companyWebsite.startsWith('http') ? job.companyWebsite : `https://${job.companyWebsite}`} target="_blank" rel="noreferrer"><ExternalLink />Website</a>
          )}
        </div>
      </section>

      {job.applicantsCount > 0 && <p className="t-caption muted" style={{ marginTop: 18 }}>{job.applicantsCount} people applied through Iris</p>}
    </div>
  );
}
