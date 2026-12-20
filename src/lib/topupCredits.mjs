/**
 * Free users normally spend daily_swipes_remaining. A website top-up adds to
 * applications_remaining and leaves the account free, so those buyers spend
 * the wallet instead of the empty free-cycle counter.
 */
export function freeSpendableCredits({ dailyRemaining, walletRemaining, hasTopup }) {
  const daily = Math.max(0, Number(dailyRemaining) || 0);
  if (!hasTopup) return daily;
  return Math.max(daily, Math.max(0, Number(walletRemaining) || 0));
}

export function canSpendFreeCredit(input) {
  return freeSpendableCredits(input) > 0;
}
