/**
 * The free public job sheets, for the Earn page's "share a job list" messages.
 * Keys match functions/_lib/sheets.js: irisjobs.live/j/<key>/<CODE> counts the click for
 * the sharer and opens the Google Sheet.
 */
export type SheetKey = 'usa' | 'bengaluru' | 'delhi' | 'mumbai-pune' | 'hyderabad';
export const SHARE_SHEETS: { key: SheetKey; place: string; country: 'US' | 'IN'; blurb: string }[] = [
  { key: 'usa', place: 'the USA', country: 'US', blurb: '12 US cities, one tab each' },
  { key: 'bengaluru', place: 'Bengaluru', country: 'IN', blurb: 'Bengaluru roles' },
  { key: 'delhi', place: 'Gurgaon & Delhi', country: 'IN', blurb: 'Gurgaon, Delhi and Noida' },
  { key: 'mumbai-pune', place: 'Mumbai & Pune', country: 'IN', blurb: 'Mumbai and Pune' },
  { key: 'hyderabad', place: 'Hyderabad', country: 'IN', blurb: 'Hyderabad roles' },
];
export const sheetLink = (key: SheetKey, code: string | null) => `https://irisjobs.live/j/${key}${code ? `/${code}` : ''}`;
