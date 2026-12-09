/**
 * The referral code from an invite link (irisjobs.live/invite/CODE). The landing page saves it
 * in localStorage (iris_ref_code) so web onboarding can fill in the "Got a referral code?" step.
 */
const KEY = 'iris_ref_code';
const TTL_MS = 60 * 24 * 60 * 60 * 1000;

export function getRefCode(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    const code = String(v?.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,16}$/.test(code) || Date.now() - (v.at || 0) > TTL_MS) return null;
    return code;
  } catch { return null; }
}
