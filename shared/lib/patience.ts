/**
 * What to tell someone who is waiting.
 *
 * A bare spinner that keeps spinning reads as "broken", and people leave.
 * After a few seconds every loading state says what is happening, then, as
 * the wait grows, that it is still happening and that it will arrive, so
 * people stay instead of closing the app or refreshing.
 *
 * Nothing shows for the first 3 seconds: a fast load stays clean.
 *
 * The same file lives in the website (iris-web/shared/lib/patience.ts);
 * keep them identical.
 */
import { useEffect, useState } from 'react';

export type PatienceContext =
  | 'page'     // any screen or list loading
  | 'feed'     // the jobs deck
  | 'auth'     // signing in / up, finishing a Google/Apple sign-in
  | 'launch'   // opening the app, restoring the session
  | 'save'     // saving a profile, onboarding step, settings
  | 'upload';  // resume / photo upload

/** Seconds at which the next, more reassuring line takes over. */
export const PATIENCE_STAGES_MS = [3_000, 8_000, 15_000, 30_000] as const;

const COPY: Record<PatienceContext, readonly [string, string, string, string]> = {
  page: [
    'Loading…',
    'Still loading — this is taking a little longer than usual.',
    'Almost there. Thanks for waiting, it’s on its way.',
    'We’re busier than usual right now. Hang tight — it’s still loading, no need to refresh.',
  ],
  feed: [
    'Finding jobs that match you…',
    'Still searching — we’re going through thousands of new jobs for you.',
    'Almost there. Your jobs will show up in a moment.',
    'We’re busier than usual right now. Hang tight — your jobs are still on their way, no need to refresh.',
  ],
  auth: [
    'Signing you in…',
    'Still signing you in — this can take a few extra seconds.',
    'Almost there. Please keep Iris open.',
    'We’re busier than usual right now. You’re still being signed in — no need to try again.',
  ],
  launch: [
    'Getting things ready…',
    'Still getting your account ready — just a moment.',
    'Almost there. Thanks for your patience.',
    'We’re busier than usual right now. Hang tight, Iris is still loading.',
  ],
  save: [
    'Saving…',
    'Still saving — please keep Iris open.',
    'Almost done. Your changes are on their way.',
    'This is taking longer than usual, but we’re still saving. Please don’t close Iris.',
  ],
  upload: [
    'Uploading…',
    'Still uploading — bigger files take a little longer.',
    'Almost done. Please keep Iris open.',
    'Your connection or our servers are slow right now, but the upload is still going. Please don’t close Iris.',
  ],
};

/** The line to show after `elapsedMs` of waiting, or null while it is still quick. */
export function patienceMessage(context: PatienceContext, elapsedMs: number): string | null {
  let stage = -1;
  for (let i = 0; i < PATIENCE_STAGES_MS.length; i++) if (elapsedMs >= PATIENCE_STAGES_MS[i]) stage = i;
  return stage < 0 ? null : COPY[context][stage];
}

/**
 * The current line for a wait that is `active`. Starts counting when it
 * becomes active, resets when it stops.
 */
export function usePatience(active: boolean, context: PatienceContext = 'page'): string | null {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active) {
      setElapsed(0);
      return;
    }
    const start = Date.now();
    setElapsed(0);
    const t = setInterval(() => setElapsed(Date.now() - start), 1_000);
    return () => clearInterval(t);
  }, [active]);
  return active ? patienceMessage(context, elapsed) : null;
}
