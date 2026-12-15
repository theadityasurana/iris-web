/**
 * The free public job sheets, for the Earn page's "share a job list" messages.
 * Keys match functions/_lib/sheets.js: irisjobs.live/j/<key>/<CODE> counts the click for
 * the sharer and opens the Google Sheet.
 */
export type SheetKey = 'usa' | 'bengaluru' | 'delhi' | 'mumbai-pune' | 'hyderabad' | 'europe' | 'remote';
export const SHARE_SHEETS: { key: SheetKey; place: string; country: 'US' | 'IN' | 'EU' | 'WORLD'; blurb: string; title?: string; what?: string }[] = [
  { key: 'usa', place: 'the USA', country: 'US', blurb: '12 US cities, one tab each' },
  { key: 'bengaluru', place: 'Bengaluru', country: 'IN', blurb: 'Bengaluru roles' },
  { key: 'delhi', place: 'Gurgaon & Delhi', country: 'IN', blurb: 'Gurgaon, Delhi and Noida' },
  { key: 'mumbai-pune', place: 'Mumbai & Pune', country: 'IN', blurb: 'Mumbai and Pune' },
  { key: 'hyderabad', place: 'Hyderabad', country: 'IN', blurb: 'Hyderabad roles' },
  { key: 'europe', place: 'Europe', country: 'EU', blurb: '38,000+ roles across 42 countries, one tab each' },
  { key: 'remote', place: 'remote', country: 'WORLD', blurb: '55,000+ work-from-anywhere roles, by country', title: 'Remote jobs', what: 'open remote jobs' },
];
export const sheetLink = (key: SheetKey, code: string | null) => `https://irisjobs.live/j/${key}${code ? `/${code}` : ''}`;
