/**
 * Visa fit for people who need work-visa sponsorship (H-1B, F-1/OPT, ...).
 *
 * A US job is 'blocked' when it can't hire them: it needs a security
 * clearance (TS/SCI, Secret, polygraph — open to US citizens only), US
 * citizenship / a green card, ITAR "US person" status, or says it won't
 * sponsor. It is 'sponsors' when it says it sponsors visas, else 'unknown'.
 * Public Trust positions are not blocked: visa holders can sometimes hold them.
 *
 * Only US jobs are judged: clearance is a US concept, and a "no sponsorship"
 * job in someone's own country is fine for them. Self-contained (no imports)
 * so scripts/tests can load it directly.
 */

export type VisaFit = 'sponsors' | 'unknown' | 'blocked';

interface FitJob {
  jobTitle?: string;
  description?: string;
  detailedRequirements?: string;
  requirements?: string[];
  workAuthorization?: string;
  locCountries?: string[];
  location?: string;
}

interface FitProfile {
  needsSponsorship?: boolean | string | null;
  workAuthorizationStatus?: string;
}

const BLOCKED_TAGS = /citizen or green card|no sponsorship/i;
const SPONSOR_TAGS = /will sponsor/i;

const US = 'u\\.?\\s?s\\.?a?|united states';

const CLEARANCE = new RegExp([
  '\\bTS\\s*/\\s*SCI\\b', '\\bTS-SCI\\b', '\\btop[\\s-]secret\\b',
  '\\b(secret|security)\\s+clearance', '\\b[QL][\\s-]clearance\\b', '\\bclearable\\b',
  '\\bpolygraph\\b(?!\\s+protection)', '\\b(full[\\s-]scope|lifestyle|CI)\\s+poly\\b',
  '\\b(obtain|maintain|hold|possess|eligib\\w*)\\b[^.]{0,30}\\bclearance\\b',
  '\\bclearance\\b[^.]{0,30}\\b(required|is a must|must be)\\b',
  '\\bITAR\\b',
].join('|'), 'i');

const CITIZEN_ONLY = new RegExp([
  `\\b(must|required to|need to)\\s+(be|hold)\\s+(an?\\s+)?(${US})\\s+citizen`,
  `\\b(${US})\\s+citizenship\\s+(is\\s+)?(required|mandatory|needed)`,
  `\\b(requires?|requiring)\\s+(${US})\\s+citizenship`,
  `\\b(${US})\\s+citizens?\\s+only\\b`,
  `\\b(${US})\\s+persons?\\b[^.]{0,60}\\b(ITAR|EAR|export)`,
  '\\b(green card|permanent residents?)\\s+(holders?\\s+)?(only|required)\\b',
  `\\bcitizens?\\s+(or|and|/)\\s+(green card|permanent resident|lawful permanent)`,
].join('|'), 'i');

const NO_SPONSOR = new RegExp([
  '\\b(will not|won\'t|cannot|can\'t|can\\s?not|unable to|not able to|do(es)? not|don\'t|doesn\'t|not)\\s+(currently\\s+)?(provide\\s+|offer\\s+|support\\s+)?(visa\\s+|immigration\\s+|H-?1B\\s+|employment\\s+)?sponsor',
  '\\bsponsorship\\s+(is\\s+|will\\s+)?(not|n\'t)\\s+(be\\s+)?(available|provided|offered|possible|considered|supported)',
  '\\bno\\s+(visa\\s+|immigration\\s+|work\\s+|H-?1B\\s+)?sponsorship',
  '\\bnot\\s+(be\\s+)?(eligible|able)\\s+(for|to receive)\\s+(visa\\s+|immigration\\s+)?sponsorship',
  '\\bwithout\\s+(the\\s+)?(need\\s+for\\s+|requiring\\s+)?(current\\s+or\\s+future\\s+|present\\s+or\\s+future\\s+|future\\s+)?(visa\\s+|immigration\\s+|employer\\s+)?sponsorship',
].join('|'), 'i');

const SPONSORS = new RegExp([
  '\\b(visa|H-?1B|immigration)\\s+sponsorship\\s+(is\\s+)?(available|provided|offered|supported)',
  '\\bsponsorship\\s+(is\\s+)?(available|provided|offered)\\b',
  '\\b(we|will|can|able to|happy to|open to)\\s+(also\\s+)?sponsor\\s+(work\\s+)?(visas?|H-?1B)',
  '\\boffers?\\s+(visa|H-?1B)\\s+sponsorship',
  '\\bsupport\\s+(for\\s+)?(visa|H-?1B)\\s+(sponsorship|transfers?)',
  '\\bH-?1B\\s+(transfers?|sponsorship)\\s+(are\\s+|is\\s+)?(welcome|available|supported)',
].join('|'), 'i');

const VISA_STATUS = /\b(H-?1B|F-?1|OPT|CPT|L-?1|TN|O-?1|J-?1|H-?4)\b/i;

/** True for someone who needs a sponsor to work in the US. */
export function needsVisaSponsorship(p: FitProfile | null | undefined): boolean {
  if (!p) return false;
  const status = p.workAuthorizationStatus ?? '';
  if (/^\s*(US|U\.S\.) citizen\s*$/i.test(status)) return false;
  const n = p.needsSponsorship;
  return n === true || (typeof n === 'string' && /^(true|yes)$/i.test(n.trim())) || VISA_STATUS.test(status);
}

function isUsJob(j: FitJob): boolean {
  if (j.locCountries?.length) return j.locCountries.includes('United States');
  return /\b(United States|USA)\b/i.test(j.location ?? '');
}

const textOf = (j: FitJob) => [j.jobTitle, j.description, j.detailedRequirements, ...(j.requirements ?? [])].filter(Boolean).join('\n');

/** The phrase that rules a US job out for a visa holder, or null. */
export function visaBlockReason(j: FitJob): string | null {
  if (!isUsJob(j)) return null;
  const tag = j.workAuthorization ?? '';
  if (BLOCKED_TAGS.test(tag)) return tag;
  const text = textOf(j);
  // A Public Trust "clearance" is open to some visa holders, so it never counts.
  const m = text.replace(/public[\s-]+trust(\s+(security\s+)?clearance)?/gi, 'public-trust').match(CLEARANCE)
    ?? text.match(CITIZEN_ONLY) ?? text.match(NO_SPONSOR);
  return m ? m[0] : null;
}

export function visaFit(j: FitJob): VisaFit {
  if (!isUsJob(j)) return 'unknown';
  if (visaBlockReason(j)) return 'blocked';
  if (SPONSOR_TAGS.test(j.workAuthorization ?? '') || SPONSORS.test(textOf(j))) return 'sponsors';
  return 'unknown';
}

/**
 * For someone who needs sponsorship: drop jobs that can't hire them and move
 * jobs that sponsor to the front, keeping every other job in its order (so the
 * normal feed is the fallback). Anyone else gets the list back unchanged.
 */
export function applyVisaFit<T extends FitJob>(jobs: T[], profile: FitProfile | null | undefined): T[] {
  if (!needsVisaSponsorship(profile)) return jobs;
  const sponsors: T[] = [];
  const rest: T[] = [];
  for (const j of jobs) {
    const fit = visaFit(j);
    if (fit === 'sponsors') sponsors.push(j);
    else if (fit === 'unknown') rest.push(j);
  }
  return [...sponsors, ...rest];
}
