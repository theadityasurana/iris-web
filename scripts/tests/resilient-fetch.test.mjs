// Retry rules for the website's Supabase fetch (src/lib/resilient-fetch.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createResilientFetch, isRetryable } from '../../src/lib/resilient-fetch.ts';

const BASE = 'https://x.supabase.co';
const noSleep = async () => {};
function scripted(responses) {
  const calls = [];
  const impl = async (input, init) => {
    calls.push(String(input));
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    if (next === 'network') throw new TypeError('Failed to fetch');
    if (next === 'hang') return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))));
    return new Response('{}', { status: next });
  };
  return { impl, calls };
}

test('only safe requests are retryable', () => {
  assert.equal(isRetryable(`${BASE}/rest/v1/jobs`), true);
  assert.equal(isRetryable(`${BASE}/rest/v1/rpc/search_jobs`, { method: 'POST' }), true);
  assert.equal(isRetryable(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST' }), true);
  assert.equal(isRetryable(`${BASE}/rest/v1/live_application_queue`, { method: 'POST' }), false);
  assert.equal(isRetryable(`${BASE}/rest/v1/rpc/consume_free_swipe`, { method: 'POST' }), false);
});

test('gateway blip on a read is retried', async () => {
  const { impl, calls } = scripted([520, 200]);
  const res = await createResilientFetch({ fetchImpl: impl, sleep: noSleep })(`${BASE}/rest/v1/jobs`);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
});

test('network failure on sign-in is retried', async () => {
  const { impl, calls } = scripted(['network', 200]);
  const res = await createResilientFetch({ fetchImpl: impl, sleep: noSleep })(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST' });
  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
});

test('Postgres 500 and writes are sent once', async () => {
  let s = scripted([500, 200]);
  assert.equal((await createResilientFetch({ fetchImpl: s.impl, sleep: noSleep })(`${BASE}/rest/v1/rpc/search_jobs`, { method: 'POST' })).status, 500);
  assert.equal(s.calls.length, 1);
  s = scripted([502, 200]);
  assert.equal((await createResilientFetch({ fetchImpl: s.impl, sleep: noSleep })(`${BASE}/rest/v1/profiles`, { method: 'PATCH' })).status, 502);
  assert.equal(s.calls.length, 1);
});

test('a hung read times out into a retry', async () => {
  const { impl, calls } = scripted(['hang', 200]);
  const res = await createResilientFetch({ fetchImpl: impl, sleep: noSleep, timeoutMs: 20 })(`${BASE}/rest/v1/jobs`);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
});
