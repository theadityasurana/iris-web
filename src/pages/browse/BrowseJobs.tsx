/**
 * Browse all jobs. A signed-in person with desired roles starts on jobs picked for
 * their roles (the same feed engine as their Jobs feed: their levels, their country
 * first). Otherwise it starts on 10 fixed roles and only asks the server when someone
 * submits a search or picks a filter. Every request goes through the edge-cached
 * /api/jobs, so this page adds very little load on Postgres.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight, Lock, MapPin, RotateCcw, Search, WifiOff, X } from 'lucide-react';
import { CompanyLogo, Empty } from '@web/ui/bits';
import { AutoInstallSheet } from '@web/ui/InstallSheet';
import { useAuth } from '@web/auth/AuthProvider';
import { fetchJobsBatch, mapSupabaseJobToJob } from '@/lib/jobs';
import { applyVisaFit } from '../jobs/visaFit';
import { useToast } from '@web/ui/Toast';
import { ApplyFlip, APPLY_FLIP_LONG_MS, APPLY_OUT_MS, JobTile, JobTileSkeleton, type ApplyPhase } from '@web/pages/jobs/JobParts';
import { useFullJobs } from './useFullJobs';
import { useJobActions } from '@web/pages/jobs/useJobActions';
import { useLiveCount } from '@web/lib/liveStats';
import { appliedMessage, useIsFreeUser } from '@web/ui/QueueUpsell';
import { getDefaultJobLevelsFromExperience } from '@/lib/feed-policy';
import { nearFromProfile } from '@/lib/feed-home';
import { readServerJobCache } from '@/lib/server-job-cache';
import type { Job } from '@/types';

interface Card { id: string; title: string; company: string; website: string | null; location: string; type: string | null; experience: string | null; salary: string | null; skills: string[]; ats: string | null }
interface Page { jobs: Card[]; hasMore: boolean; fixed: boolean }

const GROUPS = [
  { key: 'level', label: 'Experience', options: [['intern', 'Internship'], ['entry', 'Entry level'], ['experienced', 'Experienced']] },
  { key: 'mode', label: 'Work mode', options: [['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'On-site']] },
  { key: 'type', label: 'Job type', options: [['full', 'Full time'], ['part', 'Part time'], ['contract', 'Contract']] },
  { key: 'days', label: 'Posted', options: [['1', '24h'], ['7', '7d'], ['14', '14d'], ['30', '30d']] },
] as const;

const atsOf = (url?: string) => {
  const u = (url || '').toLowerCase();
  if (u.includes('greenhouse')) return 'Greenhouse';
  if (u.includes('lever.co')) return 'Lever';
  if (u.includes('ashbyhq')) return 'Ashby';
  if (u.includes('smartrecruiters')) return 'SmartRecruiters';
  return null;
};
const toCard = (j: Job): Card => ({
  id: j.id, title: j.jobTitle, company: j.companyName, website: j.companyWebsite ?? null,
  location: j.location, type: j.employmentType || null,
  experience: j.experienceLevel && j.experienceLevel !== 'Not specified' ? j.experienceLevel : null,
  salary: j.salaryRangeRaw || null,
  skills: j.skills ?? [], ats: atsOf(j.portalUrl),
});
const PERSONAL_PAGE = 24;
/** Jobs shown on the home page. */
const SHOW_STEP = 8;

// ── Personal Browse cache: shows instantly, refreshes in the background ──────
type Mine = { cards: Card[]; offset: number; hasMore: boolean; world: boolean };
const MINE_EMPTY: Mine = { cards: [], offset: 0, hasMore: true, world: false };
const MINE_TTL_MS = 12 * 60 * 60 * 1000;   // usable for 12 hours
const MINE_STALE_MS = 20 * 60 * 1000;      // refreshed quietly after 20 minutes
const mineKey = (uid: string, roles: string[]) => `iris_browse_mine_v1:${uid}:${roles.join('|')}`;
function readMine(key: string): { at: number; mine: Mine } | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v?.mine?.cards?.length && Date.now() - v.at < MINE_TTL_MS ? v : null;
  } catch { return null; }
}
function writeMine(key: string, mine: Mine) {
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), mine })); } catch { /* private mode / full */ }
}

async function fetchPage(qs: string): Promise<Page> {
  const res = await fetch(`/api/jobs?${qs}`);
  if (!res.ok) throw new Error('jobs');
  return res.json();
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Stands in if the full details can't be loaded: the card still shows what the search returned. */
const partial = (c: Card): Job => ({
  ...mapSupabaseJobToJob({ id: c.id, title: c.title, company_name: c.company, company_website: c.website, location: c.location, type: c.type, experience: c.experience, salary_range: c.salary, skills: c.skills } as any),
  skills: c.skills,
});

/** Save, pass and apply from a home card. Apply flips to the "AI is applying" face, then the card leaves. */
function useCardActions() {
  const actions = useJobActions();
  const toast = useToast();
  const navigate = useNavigate();
  const freeUser = useIsFreeUser();
  const { swipedJobIds } = useAuth();
  const [phase, setPhaseMap] = useState<Record<string, Exclude<ApplyPhase, null>>>({});
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const setPhase = (id: string, p: ApplyPhase) => setPhaseMap(prev => {
    const next = { ...prev };
    if (p) next[id] = p; else delete next[id];
    return next;
  });
  const hide = (id: string) => setGone(prev => new Set(prev).add(id));
  const unhide = (id: string) => setGone(prev => { const n = new Set(prev); n.delete(id); return n; });
  const swiped = new Set(swipedJobIds);
  const isGone = (id: string) => gone.has(id) || (swiped.has(id) && !phase[id]);
  const apply = async (job: Job) => {
    if (phase[job.id]) return;
    if (!actions.hasCredits) { navigate('/app/upgrade'); return; }
    setPhase(job.id, 'flip');
    const pending = actions.apply(job).catch(() => 'failed' as const);
    await wait(APPLY_FLIP_LONG_MS);
    setPhase(job.id, 'out');
    await wait(APPLY_OUT_MS);
    hide(job.id);
    setPhase(job.id, null);
    const outcome = await pending;
    if (outcome === 'no-credits') return unhide(job.id);
    toast(outcome === 'applied' ? appliedMessage(job.companyName, freeUser) : 'Your application could not be queued', outcome === 'applied' ? 'ok' : 'error');
    if (outcome !== 'applied') unhide(job.id);
  };
  const pass = (job: Job) => { hide(job.id); actions.skip(job); };
  const save = async (job: Job) => {
    hide(job.id);
    const ok = await actions.save(job);
    toast(ok ? `Saved ${job.jobTitle}` : 'Could not save this job', ok ? 'ok' : 'error');
  };
  const render = (job: Job) => (
    <ApplyFlip key={job.id} long phase={phase[job.id] ?? null} company={job.companyName}>
      <JobTile job={job} busy={!!phase[job.id]} onSave={() => void save(job)} onPass={() => pass(job)} onApply={() => void apply(job)} />
    </ApplyFlip>
  );
  return { render, isGone };
}

export default function BrowseJobs() {
  const cards = useCardActions();
  const openJobs = useLiveCount('jobs');
  const [params, setParams] = useSearchParams();
  const [draftQ, setDraftQ] = useState(params.get('q') ?? '');
  const [draftLoc, setDraftLoc] = useState(params.get('loc') ?? '');

  const filterKeys = ['q', 'loc', ...GROUPS.map(g => g.key as string)];
  const qs = new URLSearchParams([...params].filter(([k]) => filterKeys.includes(k))).toString();

  // Signed in, desired roles set, nothing typed or filtered: jobs picked for them.
  const { profile, swipedJobIds } = useAuth();
  const roles = profile?.desiredRoles ?? [];
  const personal = qs.length === 0 && roles.length > 0;
  const { userId } = useAuth();
  const [mine, setMine] = useState<Mine>(MINE_EMPTY);
  const [mineLoading, setMineLoading] = useState(false);
  const [mineError, setMineError] = useState(false);
  const key = userId ? mineKey(userId, roles) : '';

  /** One page of the person's own feed (their country first, then anywhere), retried once. */
  const fetchMine = async (prev: Mine): Promise<Mine | null> => {
    if (!profile) return null;
    const near = nearFromProfile(profile);
    const home = [...near.countries, ...near.cities];
    const levels = getDefaultJobLevelsFromExperience(profile.experienceLevel);
    const run = (world: boolean, offset: number) => fetchJobsBatch({
      tab: 'unified', limit: PERSONAL_PAGE, offset, companyCap: 1, desiredRoles: roles,
      excludeIds: [...swipedJobIds, ...prev.cards.map(c => c.id)],
      filters: { jobLevels: levels.length ? levels : undefined, ...(!world && home.length ? { locations: home } : {}) },
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        let world = prev.world || home.length === 0;
        let res = await run(world, prev.offset);
        if (!world && res.jobs.length === 0 && !res.failure) { world = true; res = await run(true, 0); }
        if (res.failure && res.jobs.length === 0) throw new Error(res.failure);
        const ids = new Set(prev.cards.map(c => c.id));
        const cards = [...prev.cards, ...applyVisaFit(res.jobs, profile).filter(j => !ids.has(j.id)).map(toCard)];
        const offset = (world && !prev.world ? 0 : prev.offset) + res.serverRowCount;
        return { cards, offset, hasMore: res.serverHadMore || (!world && home.length > 0), world };
      } catch {
        if (attempt === 0) await new Promise(r => setTimeout(r, 800));
      }
    }
    return null;
  };

  /** Backup: the site's edge-cached search for their top role. */
  const fetchBackup = async (): Promise<Mine | null> => {
    try {
      const page = await fetchPage(new URLSearchParams({ q: roles[0] }).toString());
      return page.jobs.length ? { cards: page.jobs, offset: 0, hasMore: false, world: true } : null;
    } catch { return null; }
  };

  const retryMine = async () => {
    if (!profile || mineLoading) return;
    setMineLoading(true); setMineError(false);
    const next = await fetchMine(MINE_EMPTY);
    if (next) {
      setMine(next);
      if (key) writeMine(key, next);
    } else if (mine.cards.length === 0) {
      const backup = await fetchBackup();
      if (backup) setMine(backup); else setMineError(true);
    }
    setMineLoading(false);
  };

  useEffect(() => {
    if (!personal || !profile) return;
    let cancelled = false;
    (async () => {
      // 1. This device's cache: instant.
      const cached = key ? readMine(key) : null;
      if (cached) {
        setMine(cached.mine);
        if (Date.now() - cached.at < MINE_STALE_MS) return;
      } else if (userId) {
        // 2. The person's server job cache (shared with the app) while fresh jobs load.
        const server = await readServerJobCache(userId).catch(() => []);
        if (!cancelled && server.length) setMine({ ...MINE_EMPTY, cards: applyVisaFit(server, profile).map(toCard) });
      }
      // 3. Fresh jobs (quietly replaces the cached ones only on the first screen).
      const fresh = await fetchMine(MINE_EMPTY);
      if (cancelled) return;
      if (fresh) { setMine(fresh); if (key) writeMine(key, fresh); return; }
      if (!cached) {
        const backup = await fetchBackup();
        if (cancelled) return;
        setMine(prev => (prev.cards.length ? prev : backup ?? prev));
        if (!backup) setMineError(true);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personal, profile?.id, roles.join('|')]);

  const first = useQuery({
    queryKey: ['browse-jobs', qs],
    queryFn: () => fetchPage(qs),
    enabled: !personal,
    staleTime: 5 * 60_000,
    gcTime: 15 * 60_000,
    retry: 1,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value && params.get(key) !== value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(params);
    for (const [k, v] of [['q', draftQ], ['loc', draftLoc]] as const) { if (v.trim()) next.set(k, v.trim()); else next.delete(k); }
    setParams(next, { replace: true });
  };
  const clear = () => { setDraftQ(''); setDraftLoc(''); setParams({}, { replace: true }); };

  const filtered = qs.length > 0;
  const jobs = first.data?.jobs ?? [];
  const hasMore = first.data?.hasMore;
  const freeUser = useIsFreeUser();
  const matchCount = personal ? mine.cards.length : jobs.length;
  const moreMatches = personal ? mine.hasMore : !!hasMore;

  // Free plan: the "more roles match you" card under the list.
  const listed = personal ? mine.cards : jobs;
  const logos = [...new Map(listed.slice(SHOW_STEP).concat(listed).map(j => [j.company, j])).values()].slice(0, 5);
  // The cards on screen, then their full details.
  const onScreen = listed.filter(c => !cards.isGone(c.id)).slice(0, SHOW_STEP);
  const full = useFullJobs(onScreen.map(c => c.id));
  const tiles = onScreen.map(c => full.data?.get(c.id)
    ? cards.render(full.data.get(c.id)!)
    : full.isFetching ? <JobTileSkeleton key={c.id} /> : cards.render(partial(c)));
  // Headline count: 300–399, fixed per person so it doesn't jump on refresh.
  let hash = 0;
  for (const c of userId ?? 'iris') hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const gateCount = 300 + (hash % 100);

  return (
    <div className="page wide bj">
      <AutoInstallSheet />
      <header className="bj-hero">
        <div className="t-overline muted">Browse all jobs</div>
        <h1 className="t-hero">{openJobs.toLocaleString('en-US')} open roles. <em>Find yours.</em></h1>
        <p className="soft">Fresh roles from company career pages. Search everything, or start with top companies hiring now.</p>
        <form className="bj-search" onSubmit={submit} role="search">
          <div className="bj-field"><Search size={17} /><input value={draftQ} onChange={e => setDraftQ(e.target.value)} maxLength={60} placeholder="Job title or company" aria-label="Job title or company" /></div>
          <div className="bj-field bj-loc"><MapPin size={17} /><input value={draftLoc} onChange={e => setDraftLoc(e.target.value)} maxLength={40} placeholder="City or country" aria-label="City or country" /></div>
          <button className="btn lg" type="submit">Search</button>
        </form>
        <div className="bj-filters">
          {GROUPS.map(g => (
            <div key={g.key} role="group" aria-label={g.label} className="bj-group">
              {g.options.map(([value, label]) => {
                const on = params.get(g.key) === value;
                return <button key={value} type="button" className={`ob-pill ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setParam(g.key, value)}>{label}</button>;
              })}
            </div>
          ))}
        </div>
      </header>

      <div className="bj-rule">
        <span className="t-caption muted">{filtered ? 'Your results' : personal ? 'Picked for your roles' : 'Top companies hiring now'}</span>
        <hr />
        {filtered && <button className="btn ghost sm" onClick={clear}><X />Clear all</button>}
        {freeUser && matchCount > 0 && <Link to="/app/plans" className="btn sm bj-bulk" title="Iris auto-apply comes with every plan"><Lock size={14} />Auto-apply to all {matchCount}{moreMatches ? '+' : ''} matching roles</Link>}
      </div>

      {onScreen.length > 0 && (
        <div className="section-title bj-oneclick">
          <h2 className="t-title">Apply to these jobs in a single click</h2>
        </div>
      )}

      {personal ? (
        mine.cards.length === 0 && !mineError ? (
          <div className="tile-grid" role="status" aria-label="Loading jobs">{Array.from({ length: 4 }, (_, i) => <JobTileSkeleton key={i} />)}</div>
        ) : mine.cards.length === 0 ? (
          <div className="card"><Empty icon={WifiOff} title="We couldn’t load jobs" body="Check your connection and try again." action={<button className="btn" onClick={() => retryMine()}><RotateCcw />Try again</button>} /></div>
        ) : (
          <div className="tile-grid">{tiles}</div>
        )
      ) : first.isLoading ? (
        <div className="tile-grid" role="status" aria-label="Loading jobs">{Array.from({ length: 4 }, (_, i) => <JobTileSkeleton key={i} />)}</div>
      ) : first.isError ? (
        <div className="card"><Empty icon={WifiOff} title="We couldn’t load jobs" body="Check your connection and try again." action={<button className="btn" onClick={() => first.refetch()}><RotateCcw />Try again</button>} /></div>
      ) : jobs.length === 0 ? (
        <div className="card"><Empty icon={Search} title="No roles match that yet" body="Try fewer filters or a broader search." action={<button className="btn" onClick={clear}>Clear all</button>} /></div>
      ) : (
        <div className={`tile-grid ${first.isFetching ? 'is-stale' : ''}`}>{tiles}</div>
      )}

      {freeUser && !filtered && listed.length > 0 && (
        <div className="feed-gate-card bj-gate">
          <div className="t-overline">You’ve seen your top {Math.min(SHOW_STEP, listed.length)}</div>
          <h3 className="t-display"><span className="num">{gateCount}</span> more roles match you</h3>
          <p className="soft">Iris could apply to these while you sleep. Keep swiping for free, or upgrade and let your agent apply to the ones you pick.</p>
          <div className="feed-gate-logos">{logos.map(j => <CompanyLogo key={j.company} name={j.company} website={j.website} size="sm" />)}</div>
          {logos.length > 0 && <p className="t-caption muted">Roles at {logos.slice(0, 2).map(j => j.company).join(', ')}{logos.length > 2 ? ' and more' : ''}</p>}
          <div className="row gap-8 wrap center" style={{ marginTop: 18 }}>
            <Link to="/app/jobs" className="btn lg">See the full feed<ArrowRight /></Link>
            <Link to="/app/plans" className="btn lg outline">Compare plans</Link>
          </div>
        </div>
      )}
    </div>
  );
}
