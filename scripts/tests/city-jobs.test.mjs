import test from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, jobsUrl, listRows, oneEach, pageNumber, renderHub, renderList, tally } from '../../functions/_lib/city-jobs.js';
import { FIELDS, fieldOf } from '../../functions/_lib/city-categories.js';

const row = (over = {}) => ({
  id: 'R-software-engineer-1abc', title: 'Software Engineer', company_name: 'Rubrik', location: 'Bengaluru',
  type: 'Full-time', experience: 'Entry Level', salary_range: 'Competitive', created_at: '2026-12-13T20:00:00Z', ...over,
});
const stats = { jobs: 3444, companies: 512, recent: 90, fields: { software: 1200, sales: 40 }, top: [{ name: 'Rubrik', jobs: 80 }] };

test('the six pages and their database filters', () => {
  assert.deepEqual(Object.keys(CITIES), ['bangalore', 'hyderabad', 'delhi-ncr', 'mumbai', 'pune', 'usa']);
  assert.equal(new URL(jobsUrl('delhi-ncr')).searchParams.get('loc_cities'), 'cs.{delhi}');
  assert.equal(new URL(jobsUrl('usa')).searchParams.get('loc_countries'), 'cs.{"United States"}');
});

test('newest open jobs first, one extra row to know if there is a next page', () => {
  const q = new URL(jobsUrl('pune', 100)).searchParams;
  assert.equal(q.get('order'), 'created_at.desc');
  assert.equal(q.get('or'), '(status.is.null,status.neq.closed)');
  assert.equal(q.get('limit'), '51');
  assert.equal(q.get('offset'), '100');
});

test('titles land in one field each', () => {
  const cases = {
    'Senior Software Engineer': 'software', 'Data Scientist II': 'software', 'DevOps Lead': 'software',
    'Mechanical Design Engineer': 'core', 'Product Designer': 'marketing', 'Product Marketing Manager': 'marketing',
    'Sales Engineer': 'sales', 'Business Development Associate': 'sales', 'Financial Analyst': 'finance',
    'Talent Acquisition Partner': 'people', 'Supply Chain Planner': 'operations', 'Product Manager': 'product',
    'Chef de Partie': 'other',
  };
  for (const [title, field] of Object.entries(cases)) assert.equal(fieldOf(title), field, title);
});

test('a field page keeps only its field and reads further back until the page is full', async () => {
  const chunk = (n, title) => Array.from({ length: n }, (_, i) => row({ id: `${title}${i}`, title }));
  const calls = [];
  const load = async url => {
    calls.push(new URL(url).searchParams.get('offset'));
    return calls.length === 1 ? [...chunk(970, 'Software Engineer'), ...chunk(30, 'Sales Manager')] : chunk(40, 'Sales Manager');
  };
  const rows = await listRows('usa', 'sales', 1, load);
  assert.deepEqual(calls, ['0', '1000']);
  assert.equal(rows.length, 51);
  assert.ok(rows.every(r => r.title === 'Sales Manager'));
});

test('a later chunk failing still shows what was found', async () => {
  let n = 0;
  const load = async () => { if (n++) throw new Error('timeout'); return Array.from({ length: 1000 }, (_, i) => row({ title: i ? 'Software Engineer' : 'Sales Manager' })); };
  assert.equal((await listRows('usa', 'sales', 1, load)).length, 1);
  await assert.rejects(listRows('usa', 'sales', 1, async () => { throw new Error('down'); }));
});

test('totals: fields add up, companies and recent jobs are counted', () => {
  const now = Date.parse('2026-12-14T00:00:00Z');
  const t = tally([row(), row({ title: 'Sales Manager', company_name: 'Acme', created_at: '2026-01-01T00:00:00Z' }), row()], now);
  assert.equal(t.jobs, 3);
  assert.equal(t.companies, 2);
  assert.equal(t.recent, 2);
  assert.deepEqual(t.fields, { software: 2, sales: 1 });
  assert.deepEqual(t.top[0], { name: 'Rubrik', jobs: 2 });
});

test('the hub shows totals, every field, browse-all and city links only in the footer, no dates', () => {
  const html = renderHub('bangalore', stats, [row()]);
  assert.ok(html.includes('3,444 open jobs'));
  assert.ok(html.includes('Browse all 3,444 jobs in Bangalore'));
  for (const key of Object.keys(FIELDS)) assert.ok(html.includes(`href="/bangalore/${key}/"`), key);
  assert.ok(html.includes('Get an AI to apply for you'));
  assert.ok(html.includes('<svg class="art"'));
  assert.ok(!html.split('<footer>')[0].includes('href="/hyderabad/"'));
  assert.ok(html.split('<footer>')[1].includes('href="/hyderabad/"'));
  assert.ok(!html.includes('Added '));
});

test('the hub still works without totals, and the USA shows an estimate', () => {
  assert.ok(renderHub('pune', null, []).includes('Browse all jobs in Pune'));
  assert.ok(renderHub('usa', { approx: 163000 }, []).includes('Over 163,000 open jobs'));
});

test('each job links to its Iris job page and text is escaped', () => {
  const html = renderList('bangalore', 'all', [row({ id: 'a b/c', title: '<script>x</script>' })], 1);
  assert.ok(html.includes('href="/job/a%20b%2Fc"'));
  assert.ok(!html.includes('<script>x'));
  assert.ok(html.includes('<link rel="canonical" href="https://irisjobs.live/bangalore/all/">'));
  assert.ok(!html.includes('Competitive'));
});

test('paging links appear only when there is somewhere to go', () => {
  const full = Array.from({ length: 51 }, (_, i) => row({ id: `j${i}` }));
  const first = renderList('usa', 'all', full, 1);
  assert.ok(first.includes('href="/usa/all/?page=2"'));
  assert.ok(!first.includes('/job/j50"'), 'the extra row is not shown');
  const second = renderList('usa', 'all', [row()], 2);
  assert.ok(second.includes('href="/usa/all/"'));
  assert.ok(!second.includes('page=3'));
});

test('page numbers are clamped, and one company cannot fill the hub', () => {
  const n = v => pageNumber(`https://irisjobs.live/pune/all/${v}`);
  assert.equal(n(''), 1);
  assert.equal(n('?page=-4'), 1);
  assert.equal(n('?page=9999'), 100);
  assert.equal(oneEach([row(), row(), row({ company_name: 'Acme' })], 9).length, 2);
});

test('city hubs and field listings use the shared hero for social previews', () => {
  for (const html of [renderHub('mumbai', null, []), renderList('pune', 'all', [], 1)]) {
    for (const tag of ['og:image', 'twitter:image']) {
      assert.ok(html.includes(`"${tag}" content="https://irisjobs.live/media/iris-hero.jpg?iv=`));
    }
  }
});
