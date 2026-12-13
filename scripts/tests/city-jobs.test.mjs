import test from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, jobsUrl, pageNumber, renderPage } from '../../functions/_lib/city-jobs.js';

const row = (over = {}) => ({
  id: 'R-software-engineer-1abc', title: 'Software Engineer', company_name: 'Rubrik', location: 'Bengaluru',
  type: 'Full-time', experience: 'Entry Level', salary_range: 'Competitive', created_at: '2026-12-13T20:00:00Z', ...over,
});

test('the six pages and their database filters', () => {
  assert.deepEqual(Object.keys(CITIES), ['bangalore', 'hyderabad', 'delhi-ncr', 'mumbai', 'pune', 'usa']);
  assert.equal(new URL(jobsUrl('delhi-ncr', 1)).searchParams.get('loc_cities'), 'cs.{delhi}');
  assert.equal(new URL(jobsUrl('usa', 1)).searchParams.get('loc_countries'), 'cs.{"United States"}');
});

test('newest open jobs first, one extra row to know if there is a next page', () => {
  const q = new URL(jobsUrl('pune', 3)).searchParams;
  assert.equal(q.get('order'), 'created_at.desc');
  assert.equal(q.get('or'), '(status.is.null,status.neq.closed)');
  assert.equal(q.get('limit'), '51');
  assert.equal(q.get('offset'), '100');
});

test('page numbers are clamped', () => {
  const n = v => pageNumber(`https://irisjobs.live/pune/${v}`);
  assert.equal(n(''), 1);
  assert.equal(n('?page=abc'), 1);
  assert.equal(n('?page=-4'), 1);
  assert.equal(n('?page=3'), 3);
  assert.equal(n('?page=9999'), 20);
});

test('each job links to its Iris job page and text is escaped', () => {
  const html = renderPage('bangalore', [row({ id: 'a b/c', title: '<script>x</script>' })], 1);
  assert.ok(html.includes('href="/job/a%20b%2Fc"'));
  assert.ok(!html.includes('<script>x'));
  assert.ok(html.includes('&lt;script&gt;x'));
  assert.ok(html.includes('<link rel="canonical" href="https://irisjobs.live/bangalore/">'));
  assert.ok(html.includes('14 Dec'), 'dates are shown in IST');
  assert.ok(!html.includes('Competitive'));
});

test('paging links appear only when there is somewhere to go', () => {
  const full = Array.from({ length: 51 }, (_, i) => row({ id: `j${i}` }));
  const first = renderPage('usa', full, 1);
  assert.ok(first.includes('href="/usa/?page=2"'));
  assert.ok(!first.includes('/job/j50"'), 'the extra row is not shown');
  const second = renderPage('usa', [row()], 2);
  assert.ok(second.includes('href="/usa/"'));
  assert.ok(!second.includes('page=3'));
});

test('an empty city says so', () => {
  assert.ok(renderPage('pune', [], 1).includes('No open jobs'));
});
