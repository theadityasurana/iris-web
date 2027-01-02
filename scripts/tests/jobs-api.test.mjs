import { HERO_VERSION } from '../../functions/_lib/share-image.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { atsOf, bestRole, isFixed, normalize, rpcParams, TOP_COMPANIES, toCard, topCompanyFor, trimRows } from '../../functions/api/jobs.js';

const f = qs => normalize(`https://x/api/jobs?${qs}`);

test('no filters means the fixed list', () => {
  assert.equal(isFixed(f('')), true);
  assert.equal(isFixed(f('offset=0&level=nope')), true);
  assert.equal(isFixed(f('q=pm')), false);
  assert.equal(isFixed(f('offset=10')), false);
});

test('unknown values, odd characters and big offsets are dropped', () => {
  assert.equal(f('mode=<script>').mode, '');
  assert.equal(f('level=constructor').level, '');
  assert.equal(f('days=9999').days, '');
  assert.equal(f('offset=100000').offset, 40);
  assert.equal(f('offset=-5').offset, 0);
  assert.equal(f('offset=13').offset, 10);
  assert.equal(f('q=' + 'a'.repeat(500)).q.length, 60);
  assert.equal(f('q=' + encodeURIComponent("c++ dev; drop table")).q, 'c++ dev drop table');
});

test('same search, same cache entry', () => {
  assert.deepEqual(f('q=Product%20Manager&mode=remote'), f('mode=remote&q=product   manager'));
});

test('rpc always caps rows and sends company cap (avoids PGRST203)', () => {
  const p = rpcParams(f('q=pm&loc=delhi&level=intern&mode=remote&type=full&days=7'), Date.UTC(2026, 10, 5, 15));
  assert.equal(p.p_limit, 25);
  assert.equal(p.p_company_cap, 3);
  assert.deepEqual(p.p_search_tags, ['pm']);
  assert.deepEqual(p.p_work_modes, ['remote']);
  assert.equal(p.p_posted_after, '2026-10-29T00:00:00.000Z');
  assert.deepEqual(p.p_exp_exact, ['Internship']);
  assert.equal(rpcParams(f('')).p_company_cap, 1);
  assert.equal(rpcParams(f('')).p_limit, 10);
});

test('filters with no search text always get a date window (full-table scans time out)', () => {
  const now = Date.UTC(2026, 10, 5);
  for (const qs of ['mode=remote', 'type=full', 'level=experienced', 'mode=onsite']) assert.equal(rpcParams(f(qs), now).p_posted_after, '2026-10-29T00:00:00.000Z', qs);
  assert.ok(rpcParams(f('level=intern'), now).p_search_tags.includes('intern'));
  assert.equal(rpcParams(f('level=intern'), now).p_posted_after, undefined);
  assert.equal(rpcParams(f('q=pm&mode=remote'), now).p_posted_after, undefined);
  assert.equal(rpcParams(f('mode=remote&days=1'), now).p_posted_after, '2026-11-04T00:00:00.000Z');
});

test('pages of trimmed filters do not overlap', () => {
  assert.equal(rpcParams(f('level=intern&offset=10')).p_offset, 25);
  assert.equal(rpcParams(f('mode=remote&offset=10')).p_offset, 10);
});

test('trim drops jobs that only matched because their level was blank', () => {
  const rows = [{ title: 'Account Executive', experience: null }, { title: 'Design Intern', experience: null }, { title: 'Analyst', experience: 'Internship' }];
  assert.deepEqual(trimRows(rows, f('level=intern')).map(r => r.title), ['Design Intern', 'Analyst']);
  const places = [{ title: 'A', location: 'Remote - USA' }, { title: 'B', location: 'Hybrid' }, { title: 'C', location: 'Pune' }];
  assert.deepEqual(trimRows(places, f('mode=onsite')).map(r => r.title), ['C']);
});

test('cards', () => {
  assert.equal(atsOf('https://job-boards.greenhouse.io/x'), 'Greenhouse');
  assert.equal(atsOf('https://example.com'), null);
  const c = toCard({ id: '1', title: ' A ', company_name: 'B', experience: 'null', salary_range: 'Competitive salary', skills: 'Go, Rust' });
  assert.equal(c.title, 'A');
  assert.equal(c.experience, null);
  assert.equal(c.salary, null);
  assert.deepEqual(c.skills, ['Go', 'Rust']);
});

test('top companies: exact searches skip the slow text search', () => {
  assert.ok(TOP_COMPANIES.length >= 10);
  assert.equal(topCompanyFor(f('q=OpenAI')), 'OpenAI');
  assert.equal(topCompanyFor(f('q=spacex')), 'Spacex');
  assert.equal(topCompanyFor(f('q=OpenAI&mode=remote')), null);
  assert.equal(topCompanyFor(f('q=open')), null);
});

test('top companies: prefers a core role and tidies the name', () => {
  assert.equal(bestRole([{ title: 'Accountant' }, { title: 'Software Engineer' }]).title, 'Software Engineer');
  assert.equal(bestRole([{ title: 'Accounting Analytics Engineer' }, { title: 'Hardware Engineer' }]).title, 'Hardware Engineer');
  assert.equal(bestRole([{ title: 'Accountant' }]).title, 'Accountant');
  assert.equal(bestRole([]), null);
  assert.equal(toCard({ id: '1', title: 'A', company_name: 'Spacex' }).company, 'SpaceX');
});

test('job link previews use the job, and strip markup', async () => {
  const { previewFor } = await import('../../functions/job/[id].js');
  const p = previewFor({ title: 'Engineer', company_name: 'Stripe', location: 'Pune', type: 'Full-time', description: '<p>Build <b>things</b>.</p>' });
  assert.equal(p.title, 'Engineer at Stripe');
  assert.equal(p.description, 'Pune · Full-time. Build things .');
  assert.match(p.image, /^https:\/\/irisjobs\.live\/media\/iris-hero\.jpg\?iv=\d+$/);
});

test('job image: handles long titles, accents, odd characters and missing logos', async () => {
  const { jobSvg } = await import('../../functions/_lib/og-svg.js');
  const long = jobSvg({ title: 'Sr. Application Software Engineer, Manufacturing Systems & Automation Platforms (Remote) — Team Lead, Région Île-de-France', company_name: 'Crédit <b>Agricole</b>', location: 'Paris', type: 'Full-time' }, null);
  assert.ok(long.startsWith('<svg'));
  assert.ok(!long.includes('<b>'));
  assert.ok(jobSvg({ title: '', company_name: '' }, null).includes('</svg>'));
  assert.ok(jobSvg({ title: 'नमस्ते 你好', company_name: 'Zepto' }, 'data:image/png;base64,AA').includes('data:image/png;base64,AA'));
});

test('job images are crawlable: same domain, a .jpg path, only a version query, outside /api/', async () => {
  const { readFileSync } = await import('node:fs');
  const { previewFor } = await import('../../functions/job/[id].js');
  const image = new URL(previewFor({ title: 'A', company_name: 'B' }).image);
  assert.equal(image.host, 'irisjobs.live');
  assert.match(image.search, /^(\?iv=\d+)?$/);
  assert.ok(image.pathname.endsWith('.jpg'));
  const blocked = [...readFileSync('public/robots.txt', 'utf8').matchAll(/^Disallow:\s*(\S+)/gm)].map(m => m[1]);
  assert.ok(blocked.length > 0);
  for (const rule of blocked) assert.ok(!image.pathname.startsWith(rule), rule);
});

test('every page shares one preview image, including on X', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { applyShareImage, HERO_URL } = await import('../../functions/_lib/share-image.js');
  const pages = ['pricing/index.html', 'app/index.html',
    ...readdirSync('public', { recursive: true }).filter(file => file.endsWith('.html')).map(file => 'public/' + file)];
  for (const f of pages) {
    const h = applyShareImage(readFileSync(f, 'utf8'));
    for (const re of [/property="og:image" content="([^"]+)"/, /name="twitter:image" content="([^"]+)"/]) {
      const m = h.match(re);
      assert.ok(m, `${f} is missing ${re}`);
      assert.equal(m[1], HERO_URL, f);
      assert.equal(h.match(new RegExp(re, 'g')).length, 1, f);
    }
    assert.match(h, /name="twitter:card" content="summary_large_image"/, f);
  }
});

test('referral previews: one per code, first name only, and safe with odd input', async () => {
  const { invitePreview } = await import('../../functions/invite/[code].js');
  const { firstName, normalizeCode } = await import('../../functions/_lib/referrer.js');
  const { inviteSvg } = await import('../../functions/_lib/og-svg.js');
  assert.equal(normalizeCode('adit1234'), 'ADIT1234');
  for (const bad of ['', 'a', 'x;drop', '../../etc', 'A'.repeat(40), 'AB%20CD']) assert.equal(normalizeCode(bad), null, bad);
  assert.equal(firstName({ full_name: 'Aditya Surana' }), 'Aditya');
  assert.equal(firstName({ first_name: 'Asha', full_name: 'Asha Rao' }), 'Asha');
  assert.equal(firstName(null), '');
  const p = invitePreview('Asha', 'ASHA1234');
  assert.equal(p.title, 'Asha invited you to Iris');
  assert.match(p.description, /ASHA1234/);
  const u = new URL(p.image);
  assert.equal(u.pathname, '/media/iris-hero.jpg');
  assert.ok(u.searchParams.has('iv'));
  assert.equal(invitePreview('', 'ASHA1234').title, 'A friend invited you to Iris');
  for (const name of ['Asha', '', 'आदित्य', '<b>x</b>', 'A very very very very very very long name indeed']) assert.ok(inviteSvg(name, 'ASHA1234').endsWith('</svg>'), name);
  assert.ok(!inviteSvg('<b>x</b>', 'ASHA1234').includes('<b>'));
});

test('job image shows the phone card, and leaves out what a job does not have', async () => {
  const { jobChips, jobSvg } = await import('../../functions/_lib/og-svg.js');
  const job = { title: 'Security Data Engineer', company_name: 'Anthropic', location: 'San Francisco, CA', type: 'Full-time', experience: 'Senior Level', salary_range: 'Competitive salary', education_level: "Bachelor's Degree", posted_at: new Date(Date.now() - 2 * 864e5).toISOString(), skills: ['SQL', 'Git'] };
  const labels = jobChips(job, { industry: 'Technology', company_type: 'Growth Stage' }).map(c => c[0]);
  assert.deepEqual(labels, ['Technology', 'Growth Stage', 'Full-time', 'On-site', 'Senior Level', 'Competitive salary', "Bachelor's Degree"]);
  assert.deepEqual(jobChips({ location: 'Remote - US', experience: 'null' }).map(c => c[0]), ['Remote']);
  for (const j of [job, { title: '', company_name: '' }, { ...job, skills: 'Go, Rust' }, { ...job, skills: null }, { ...job, title: 'x '.repeat(200), location: 'y '.repeat(200), skills: Array(60).fill('Kubernetes') }]) {
    assert.ok(jobSvg(j, null).endsWith('</svg>'));
  }
  assert.ok(jobSvg(job, 'data:image/png;base64,AA').includes('data:image/png;base64,AA'));
});

test('shared search links: filters read as words, and plain /jobs/ is left alone', async () => {
  const { searchWords, searchSvg } = await import('../../functions/_lib/og-svg.js');
  const { searchPreview, displayText, searchParams } = await import('../../functions/jobs/index.js');
  assert.equal(searchWords({ level: 'entry', mode: 'remote', type: 'full' }), 'entry-level remote full-time');
  assert.equal(searchPreview(f('')), null);
  const u = 'https://x/jobs/?level=entry&q=Software+Engineer&loc=Bengaluru';
  const p = searchPreview(normalize(u), new URL(u).searchParams);
  assert.equal(p.title, 'Entry-level Software Engineer jobs in Bengaluru');
  const img = new URL(p.image);
  assert.equal(img.host, 'irisjobs.live');
  assert.ok(img.pathname.endsWith('.jpg'));
  assert.equal(img.pathname, '/media/iris-hero.jpg');
  assert.ok(img.searchParams.has('iv'));
  assert.equal(displayText('software engineer'), 'Software Engineer');
  assert.equal(displayText('iOS'), 'iOS');
  assert.equal(searchParams(normalize('https://x/?mode=<x>&q=pm'), new URLSearchParams('q=pm')).toString(), 'q=pm');
  const top = { title: 'Engineer', company_name: 'Stripe', location: 'Pune', type: 'Full-time' };
  for (const args of [{ count: 25, more: false, query: 'Software Engineer', place: 'Bengaluru' }, { count: 50, more: true, query: '', place: '' }, { count: 1, more: false, query: 'x '.repeat(90), place: 'y '.repeat(90) }]) {
    assert.ok(searchSvg({ ...args, filters: { level: 'entry' }, top, logo: null, company: {} }).endsWith('</svg>'));
  }
});

test('previous job, invite and search image URLs return the shared hero asset directly', async () => {
  const routes = [
    await import('../../functions/og/job/[id].js'),
    await import('../../functions/og/invite/[code].js'),
    await import('../../functions/og/search/[name].js'),
  ];
  const env = { ASSETS: { fetch: request => request } };
  for (const { onRequest } of routes) {
    for (const method of ['GET', 'HEAD']) {
      const request = new Request('https://irisjobs.live/og/old.jpg?iv=3', { method });
      const asset = await onRequest({ request, env });
      assert.equal(asset.url, `https://irisjobs.live/media/iris-hero-v${HERO_VERSION}.jpg`);
      assert.equal(asset.method, method);
    }
  }
});
