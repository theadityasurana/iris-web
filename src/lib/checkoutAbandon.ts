/** Unpaid-checkout survey: session flags and the three reasons stored as funnel events. */
export const ABANDON_REASONS = [
  { id: 'too_expensive', label: 'Too expensive' },
  { id: 'not_sure', label: 'Not sure yet' },
  { id: 'just_looking', label: 'Just looking' },
] as const;

export type AbandonReason = (typeof ABANDON_REASONS)[number]['id'];

const DODO_PENDING = 'iris_dodo_checkout_pending';
const SURVEY_DONE = 'iris_checkout_abandon_done';

export function markDodoCheckoutPending() {
  try { sessionStorage.setItem(DODO_PENDING, '1'); } catch { /* private mode */ }
}

export function dodoCheckoutPending(): boolean {
  try { return sessionStorage.getItem(DODO_PENDING) === '1'; } catch { return false; }
}

export function clearDodoCheckoutPending() {
  try { sessionStorage.removeItem(DODO_PENDING); } catch { /* private mode */ }
}

export function abandonSurveyDone(): boolean {
  try { return sessionStorage.getItem(SURVEY_DONE) === '1'; } catch { return false; }
}

export function markAbandonSurveyDone() {
  try { sessionStorage.setItem(SURVEY_DONE, '1'); } catch { /* private mode */ }
}

export function resetAbandonSurvey() {
  try { sessionStorage.removeItem(SURVEY_DONE); } catch { /* private mode */ }
}
