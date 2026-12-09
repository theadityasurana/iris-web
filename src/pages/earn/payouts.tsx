import { useMemo } from 'react';
import { PLAN_CONFIGS } from '@/lib/billing';

/** Shared by the Earn page and the intro popup (src/ui/EarnIntro.tsx): money formatting, flags, the payouts strip. */
export type FeedItem = { who: string; country: string | null; currency: string; earned: number; at: string };

export const fmt = (minor: number, currency: string, round = false) => {
  const whole = round && currency === 'INR' ? Math.round(minor / 100) * 100 : minor;
  try { return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, minimumFractionDigits: whole % 100 ? 2 : 0, maximumFractionDigits: whole % 100 ? 2 : 0 }).format(whole / 100); }
  catch { return `${(minor / 100).toFixed(2)} ${currency}`; }
};

export function Flag({ country }: { country: string | null }) {
  const cc = (country || '').toLowerCase();
  return (
    <span className="earn-flag" aria-label={country || 'Unknown country'}>
      {/^[a-z]{2}$/.test(cc) ? <img src={`https://flagcdn.com/w80/${cc}.png`} alt="" width={28} height={28} loading="lazy" /> : <span>🌍</span>}
    </span>
  );
}

/** 20% of a real website price, in minor units. */
export const cut = (price: number, pct: number) => Math.round(price * 100 * pct / 100);
export const planPrice = (id: string, region: 'IN' | 'INTL', period: 'monthly' | 'quarterly') => PLAN_CONFIGS.find(p => p.id === id)!.pricing[region][period];

/**
 * Example payouts: illustrative people in India, the US and Europe, each earning 20% of a real Iris
 * price. Labelled "Examples" on the page. Real payouts replace them once there are enough.
 */
export function examplePayouts(pct: number) {
  const IN = (who: string, plan: string, price: number) => ({ who, country: 'IN', plan, minor: cut(price, pct), currency: 'INR' });
  const US = (who: string, country: string, plan: string, price: number) => ({ who, country, plan, minor: cut(price, pct), currency: 'USD' });
  return [
    IN('Priya N.', 'Lifetime', 15000),
    US('Emily C.', 'US', 'Lifetime', 299),
    IN('Aarav S.', 'Ultra quarterly', planPrice('ultra', 'IN', 'quarterly')),
    US('Lukas B.', 'DE', 'Ultra quarterly', planPrice('ultra', 'INTL', 'quarterly')),
    IN('Rohan M.', 'Pro quarterly', planPrice('pro', 'IN', 'quarterly')),
    US('Sophie M.', 'FR', 'Pro quarterly', planPrice('pro', 'INTL', 'quarterly')),
    US('Jake M.', 'US', 'Ultra monthly', planPrice('ultra', 'INTL', 'monthly')),
    IN('Ananya I.', 'Ultra monthly', planPrice('ultra', 'IN', 'monthly')),
    US('Matteo R.', 'IT', 'Lifetime', 299),
    IN('Karan G.', 'Pro monthly', planPrice('pro', 'IN', 'monthly')),
    US('Oliver S.', 'GB', 'Pro monthly', planPrice('pro', 'INTL', 'monthly')),
    IN('Sneha R.', 'Lifetime', 15000),
    US('Marcus L.', 'US', 'Pro quarterly', planPrice('pro', 'INTL', 'quarterly')),
    US('Emma V.', 'NL', 'Ultra monthly', planPrice('ultra', 'INTL', 'monthly')),
    IN('Vikram P.', 'Starter quarterly', planPrice('starter', 'IN', 'quarterly')),
    US('Lucía G.', 'ES', 'Pro monthly', planPrice('pro', 'INTL', 'monthly')),
  ];
}

export function EarnStrip({ feed, pct, className = '' }: { feed: FeedItem[]; pct: number; className?: string }) {
  const real = feed.length >= 6;
  const items = useMemo(() => real
    ? feed.map((f, i) => ({ key: `r${i}`, country: f.country, who: f.who, amount: fmt(f.earned, f.currency, true), sub: 'A friend paid for Iris' }))
    : examplePayouts(pct).map((e, i) => ({ key: `e${i}`, country: e.country, who: e.who, amount: fmt(e.minor, e.currency, true), sub: `A friend bought ${e.plan}` })),
  [real, feed, pct]);
  return (
    <aside className={`earn-strip ${className}`} aria-label="Payouts">
      <header>
        <span className="earn-live"><i />Recent payouts</span>
        {!real && <span className="earn-tag">Examples</span>}
      </header>
      <div className="earn-strip-window">
        <ul className="earn-strip-track" style={{ animationDuration: `${items.length * 3}s` }}>
          {[...items, ...items].map((it, i) => (
            <li key={it.key + '-' + i} aria-hidden={i >= items.length}>
              <Flag country={it.country} />
              <span className="grow"><b>{it.who}</b><small>{it.sub}</small></span>
              <em>+{it.amount}</em>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
