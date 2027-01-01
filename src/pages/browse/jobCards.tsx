import { MapPin } from 'lucide-react';
import { CompanyLogo } from '@web/ui/bits';
import { getDefaultJobLevelsFromExperience } from '@/lib/feed-policy';
import { nearFromProfile } from '@/lib/feed-home';
import { fetchJobsBatch } from '@/lib/jobs';
import type { Job, UserProfile } from '@/types';

export interface Card { id: string; title: string; company: string; website: string | null; location: string; type: string | null; experience: string | null; salary: string | null; skills: string[]; ats: string | null }

export const TINTS = ['tint-sand', 'tint-sage', 'tint-rose', 'tint-sky', 'tint-lilac'];

const atsOf = (url?: string) => {
  const u = (url || '').toLowerCase();
  if (u.includes('greenhouse')) return 'Greenhouse';
  if (u.includes('lever.co')) return 'Lever';
  if (u.includes('ashbyhq')) return 'Ashby';
  if (u.includes('smartrecruiters')) return 'SmartRecruiters';
  return null;
};
export const toCard = (j: Job): Card => ({
  id: j.id, title: j.jobTitle, company: j.companyName, website: j.companyWebsite ?? null,
  location: j.location, type: j.employmentType || null,
  experience: j.experienceLevel && j.experienceLevel !== 'Not specified' ? j.experienceLevel : null,
  salary: j.salaryRangeRaw || null,
  skills: j.skills ?? [], ats: atsOf(j.portalUrl),
});

export function personalSearch(profile: UserProfile, excludeIds: string[]) {
  const roles = profile.desiredRoles ?? [];
  const near = nearFromProfile(profile);
  const home = [...near.countries, ...near.cities];
  const levels = getDefaultJobLevelsFromExperience(profile.experienceLevel);
  const run = (world: boolean, offset: number) => fetchJobsBatch({
    tab: 'unified', limit: 24, offset, companyCap: 1, desiredRoles: roles,
    excludeIds,
    filters: { jobLevels: levels.length ? levels : undefined, ...(!world && home.length ? { locations: home } : {}) },
  });
  return { home, run };
}

export function JobSummary({ job }: { job: Card }) {
  return (
    <>
      <div className="bj-brand">
        <CompanyLogo name={job.company} website={job.website} size="xl" />
        <div className="grow"><b className="clamp-2">{job.company}</b>{job.ats && <small className="ellipsis">{job.ats}</small>}</div>
      </div>
      <div className="bj-top">
        <span className="ellipsis"><MapPin size={12} />{job.location || 'Location open'}</span>
        {job.salary && <b className="bj-pay ellipsis">{job.salary}</b>}
      </div>
      <h2 className="bj-title">{job.title}</h2>
      <div className="bj-tags">
        {job.experience && <span>{job.experience}</span>}
        {job.type && <span>{job.type}</span>}
        {job.skills.slice(0, 3).map(s => <span key={s}>{s}</span>)}
      </div>
    </>
  );
}
