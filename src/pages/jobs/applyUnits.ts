/** The rows of the illustrated application, from the person's own profile. Missing answers are left out. */
import type { UserProfile } from '@/types';
import type { ApplyUnit } from './ApplyShowView';

const words = (v?: string | null) => (v ? v.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()) : '');

export function applyUnits(profile: UserProfile | null, email: string | null | undefined, job: { title: string; company: string }): ApplyUnit[] {
  const p: Partial<UserProfile> = profile ?? {};
  const units: ApplyUnit[] = [];
  const field = (kind: 'text' | 'select' | 'area' | 'file', label: string, value?: string | null, wide?: boolean) => {
    if (value) units.push({ kind, label, value, wide });
  };
  const yesno = (label: string, value?: boolean | null) => { if (typeof value === 'boolean') units.push({ kind: 'yesno', label, value }); };
  const section = (label: string, fill: () => void, sub?: string) => {
    const at = units.length;
    fill();
    if (units.length > at) units.splice(at, 0, { kind: 'section', label, sub });
  };

  const [first, ...rest] = (p.name || '').trim().split(/\s+/);
  const work = p.experience?.find(w => w.isCurrent) ?? p.experience?.[0];
  const study = p.education?.[0];
  const skills = (p.topSkills?.length ? p.topSkills : p.skills) ?? [];

  field('file', 'Resume', `${(p.name || 'Your').replace(/\s+/g, '_')}_Resume.pdf`);
  section('Your details', () => {
    field('text', 'First name', first);
    field('text', 'Last name', rest.join(' '));
    field('text', 'Email', email || p.email, true);
    field('text', 'Phone', p.phone);
    field('text', 'Current location', p.location);
    field('text', 'LinkedIn', p.linkedinUrl, true);
    field('text', 'GitHub', p.githubUrl, true);
  });
  section('Experience', () => {
    field('text', 'Current title', work?.title || p.headline);
    field('text', 'Company', work?.company);
    field('select', 'Experience level', words(p.experienceLevel));
    field('text', 'Key skills', skills.slice(0, 6).join(', '), true);
  });
  section('Education', () => {
    field('text', 'School', study?.institution, true);
    field('text', 'Degree', study?.degree);
    field('text', 'Field of study', study?.field);
  });
  section('Work authorization', () => {
    yesno('Are you legally authorized to work in this country?', p.authorizedToWork);
    yesno('Will you need visa sponsorship, now or in the future?', p.needsSponsorship);
    yesno('Are you open to working in person?', p.openToInPerson);
    yesno('Are you willing to relocate?', p.willingToRelocate);
    yesno('Can you start immediately?', p.canStartImmediately);
  });
  section('Questions', () => {
    const background = [work?.title || p.headline, skills.length ? `experience in ${skills.slice(0, 3).join(', ')}` : ''].filter(Boolean).join(' with ');
    field('area', `Why do you want to work at ${job.company}?`,
      p.coverLetter?.trim().slice(0, 320) || `The ${job.title} role fits what I do${background ? `: ${background}` : ''}. I would like to bring that to ${job.company}.`);
    field('area', 'Anything else we should know?', p.additionalInfo?.trim().slice(0, 220));
  });
  section('Voluntary self-identification', () => {
    field('select', 'Gender', words(p.gender));
    field('select', 'Race or ethnicity', words(p.ethnicity || p.race));
    field('select', 'Veteran status', words(p.veteranStatus), true);
    field('select', 'Disability status', words(p.disabilityStatus), true);
  }, 'Your answers will not affect your application.');
  units.push({ kind: 'check', label: 'I agree to the candidate privacy notice.' }, { kind: 'submit' });
  return units;
}
