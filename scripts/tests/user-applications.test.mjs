// Website applications fetch: page past PostgREST's 1000-row cap, then enrich logos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLICATION_PAGE_SIZE,
  collectPages,
  chunkList,
  enrichApplications,
} from '../../src/lib/applicationList.ts';

test('collectPages keeps going past the 1000-row API cap', async () => {
  const pages = [];
  const rows = await collectPages(async (from, to) => {
    pages.push([from, to]);
    const size = to - from + 1;
    if (from >= 2045) return [];
    const n = Math.min(size, 2045 - from);
    return Array.from({ length: n }, (_, i) => ({ id: from + i }));
  });
  assert.equal(rows.length, 2045);
  assert.equal(rows[0].id, 0);
  assert.equal(rows[2044].id, 2044);
  assert.ok(pages.length >= 3);
  assert.ok(APPLICATION_PAGE_SIZE < 1000);
});

test('collectPages stops on a short final page', async () => {
  const rows = await collectPages(async (from, to) => {
    if (from === 0) return Array.from({ length: to - from + 1 }, (_, i) => ({ id: i }));
    return [{ id: 200 }, { id: 201 }];
  });
  assert.equal(rows.length, APPLICATION_PAGE_SIZE + 2);
});

test('chunkList splits company names so lookups stay under the row cap', () => {
  const names = Array.from({ length: 1250 }, (_, i) => `co-${i}`);
  const chunks = chunkList(names, 200);
  assert.equal(chunks.length, 7);
  assert.equal(chunks[0].length, 200);
  assert.equal(chunks[6].length, 50);
  assert.deepEqual(chunks.flat(), names);
});

test('enrichApplications matches logos case-insensitively and falls back to a favicon', () => {
  const rows = enrichApplications(
    [
      { company_name: 'Stripe' },
      { company_name: 'Unknown Co' },
    ],
    [{ name: 'stripe', logo_url: 'https://cdn.example/stripe.png', website: 'https://stripe.com' }],
  );
  assert.equal(rows[0].company_logo_url, 'https://cdn.example/stripe.png');
  assert.match(rows[1].company_logo_url, /unknownco\.com/);
});
