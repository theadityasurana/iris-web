// Inbox list helpers: search across a message, then page the matching threads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INBOX_PAGE_SIZE,
  mailMatchesQuery,
  paginateItems,
  pageIndexForId,
  escapeIlike,
} from '../../src/pages/inbox/inboxList.ts';

const inbound = (over = {}) => ({
  kind: 'inbound',
  data: {
    id: '1',
    user_id: 'u',
    from_email: 'jobs@stripe.com',
    from_name: 'Stripe Recruiting',
    to_email: 'ada@nextquark.in',
    subject: 'Interview with Stripe',
    body_text: 'We would like to schedule a call.',
    body_html: '<p>We would like to schedule a <b>call</b>.</p>',
    received_at: '2026-12-01T00:00:00Z',
    ...over,
  },
});

test('search matches sender, subject, and plain body', () => {
  const m = inbound();
  assert.equal(mailMatchesQuery(m, 'stripe'), true);
  assert.equal(mailMatchesQuery(m, 'interview'), true);
  assert.equal(mailMatchesQuery(m, 'schedule a call'), true);
  assert.equal(mailMatchesQuery(m, 'nobody'), false);
});

test('search matches words that only exist in the HTML body', () => {
  const m = inbound({
    body_text: '',
    body_html: '<div>Please complete the <strong>HackerRank</strong> assessment.</div>',
  });
  assert.equal(mailMatchesQuery(m, 'hackerrank'), true);
  assert.equal(mailMatchesQuery(m, 'assessment'), true);
});

test('empty search matches every message', () => {
  assert.equal(mailMatchesQuery(inbound(), '  '), true);
});

test('paginateItems returns one page of threads and clamps past the end', () => {
  const items = Array.from({ length: 45 }, (_, i) => i + 1);
  const first = paginateItems(items, 0, INBOX_PAGE_SIZE);
  assert.deepEqual(first.pageItems, items.slice(0, INBOX_PAGE_SIZE));
  assert.equal(first.page, 0);
  assert.equal(first.pageCount, 3);
  assert.equal(first.from, 1);
  assert.equal(first.to, INBOX_PAGE_SIZE);
  assert.equal(first.total, 45);

  const last = paginateItems(items, 99, INBOX_PAGE_SIZE);
  assert.deepEqual(last.pageItems, items.slice(40));
  assert.equal(last.page, 2);
  assert.equal(last.from, 41);
  assert.equal(last.to, 45);
});

test('paginateItems on an empty list stays on page 0', () => {
  const empty = paginateItems([], 3, INBOX_PAGE_SIZE);
  assert.deepEqual(empty.pageItems, []);
  assert.equal(empty.page, 0);
  assert.equal(empty.pageCount, 1);
  assert.equal(empty.from, 0);
  assert.equal(empty.to, 0);
  assert.equal(empty.total, 0);
});

test('pageIndexForId finds the page that holds an open thread', () => {
  const ids = Array.from({ length: 45 }, (_, i) => `t${i}`);
  assert.equal(pageIndexForId(ids, 't0', INBOX_PAGE_SIZE), 0);
  assert.equal(pageIndexForId(ids, 't20', INBOX_PAGE_SIZE), 1);
  assert.equal(pageIndexForId(ids, 'missing', INBOX_PAGE_SIZE), 0);
});

test('escapeIlike keeps user search from breaking a PostgREST filter', () => {
  assert.equal(escapeIlike('100%_off'), '100\\%\\_off');
  assert.equal(escapeIlike('a,b'), 'a,b');
});
