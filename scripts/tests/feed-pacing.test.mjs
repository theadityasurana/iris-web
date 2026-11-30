// Background prefetch pacing for the web feed (src/pages/jobs/prefetchPace.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prefetchDelay, MAX_EMPTY_LOADS } from '../../src/pages/jobs/prefetchPace.ts';

test('healthy loads are not delayed', () => {
  assert.equal(prefetchDelay({ failStreak: 0, emptyStreak: 0 }), 0);
  assert.equal(prefetchDelay({ failStreak: 0, emptyStreak: MAX_EMPTY_LOADS - 1 }), 0);
});

test('failures back off 5s, 10s, 20s, 40s, then hold at 60s', () => {
  const waits = [1, 2, 3, 4, 5, 9].map(n => prefetchDelay({ failStreak: n, emptyStreak: 0 }));
  assert.deepEqual(waits, [5_000, 10_000, 20_000, 40_000, 60_000, 60_000]);
});

test('fruitless loads stop until the next swipe', () => {
  assert.equal(prefetchDelay({ failStreak: 0, emptyStreak: MAX_EMPTY_LOADS }), Infinity);
});

test('a failure takes priority over the empty streak (it retries, later)', () => {
  assert.equal(prefetchDelay({ failStreak: 1, emptyStreak: MAX_EMPTY_LOADS }), 5_000);
});

test('the request rate during an outage is bounded', () => {
  // Over 10 minutes of continuous failure, a tab makes at most ~14 requests,
  // instead of one every few seconds.
  let t = 0, n = 0, fails = 0;
  while (t < 600_000) { n++; fails++; t += prefetchDelay({ failStreak: fails, emptyStreak: 0 }) + 8_000; }
  assert.ok(n <= 14, `made ${n} requests`);
});
