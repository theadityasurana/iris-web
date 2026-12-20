import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSpendableCredits, canSpendFreeCredit } from '../../src/lib/topupCredits.mjs';

test('a free user without a top-up still spends the free-cycle counter', () => {
  assert.equal(freeSpendableCredits({ dailyRemaining: 3, walletRemaining: 10, hasTopup: false }), 3);
  assert.equal(canSpendFreeCredit({ dailyRemaining: 3, walletRemaining: 10, hasTopup: false }), true);
});

test('a free user who used every free application cannot spend leftover app credits', () => {
  assert.equal(freeSpendableCredits({ dailyRemaining: 0, walletRemaining: 10, hasTopup: false }), 0);
  assert.equal(canSpendFreeCredit({ dailyRemaining: 0, walletRemaining: 10, hasTopup: false }), false);
});

test('a free user who bought a top-up can see and spend the wallet', () => {
  assert.equal(freeSpendableCredits({ dailyRemaining: 0, walletRemaining: 20, hasTopup: true }), 20);
  assert.equal(canSpendFreeCredit({ dailyRemaining: 0, walletRemaining: 20, hasTopup: true }), true);
});

test('a top-up buyer with free swipes still left sees the larger balance', () => {
  assert.equal(freeSpendableCredits({ dailyRemaining: 2, walletRemaining: 22, hasTopup: true }), 22);
});

test('a top-up buyer with an empty wallet cannot apply', () => {
  assert.equal(freeSpendableCredits({ dailyRemaining: 0, walletRemaining: 0, hasTopup: true }), 0);
  assert.equal(canSpendFreeCredit({ dailyRemaining: 0, walletRemaining: 0, hasTopup: true }), false);
});
