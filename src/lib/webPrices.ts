import type { WebPricingRegion } from '@/lib/billing';

/** Lifetime price: ₹15,000 in India, $299 everywhere else. Display only; Dodo holds the real price. */
export const LIFETIME_PRICE = { IN: { currency: '₹', price: 15000 }, INTL: { currency: '$', price: 299 }, AF: { currency: '$', price: 299 } } as const;
/** India-only top-up: ₹7.50 a credit, 10 to 75 in steps of 5. */
export const TOPUP = { perCredit: 7.5, min: 10, max: 75, step: 5 } as const;

export async function fetchRegion(): Promise<WebPricingRegion> {
  try {
    const res = await fetch('/api/dodo/checkout');
    if (res.ok) { const { region } = await res.json(); if (region === 'IN' || region === 'INTL' || region === 'AF') return region; }
  } catch { /* fall through to the local guess */ }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'IN';
  return tz.startsWith('Africa/') ? 'AF' : 'INTL';
}

export function quarterlySavings(price: { monthly: number; quarterly: number }) {
  const baseline = Math.round(price.monthly * 300) / 100;
  return { baseline, percent: Math.round((1 - price.quarterly / baseline) * 100) };
}
