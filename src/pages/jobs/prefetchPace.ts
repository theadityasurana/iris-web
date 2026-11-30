// ─── Background prefetch pacing ──────────────────────────────────────────────
//
// The deck prefetches while cards are still on screen. Before this, a failed
// or fruitless background load moved straight on to the next walk step, and
// any card left on screen reset the walk's recycle counter — so an idle tab
// during a database slowdown sent search_jobs in an endless loop (one person
// made 883 calls in a day). Now:
//   · a failed background load keeps its place and waits 5s, 10s, 20s, 40s,
//     then every 60s;
//   · after MAX_EMPTY_LOADS loads in a row that add nothing new, prefetching
//     waits for the person to swipe, then tries once more.

export const MAX_EMPTY_LOADS = 6;

export interface PrefetchPace {
  /** Background loads in a row that failed. */
  failStreak: number;
  /** Background loads in a row that added no new card. */
  emptyStreak: number;
}

/** How long to wait before the next background load: 0 now, Infinity until the next swipe. */
export function prefetchDelay(p: PrefetchPace): number {
  if (p.failStreak > 0) return Math.min(60_000, 5_000 * 2 ** (p.failStreak - 1));
  if (p.emptyStreak >= MAX_EMPTY_LOADS) return Infinity;
  return 0;
}
