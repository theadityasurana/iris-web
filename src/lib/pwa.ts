import { useEffect, useState } from 'react';

/**
 * "Add Iris to your home screen" support.
 *
 * Chrome/Android fires `beforeinstallprompt` once, early, so this module is imported
 * from main.tsx to catch it before any component mounts. iOS has no install API, so
 * there we show Share → "Add to Home Screen" steps instead.
 */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());

const STORE_KEY = 'iris-pwa-prompt';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SHOWS = 3;

type PromptState = { shows: number; last: number; installed?: boolean };
function readState(): PromptState {
  try { return { shows: 0, last: 0, ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') }; } catch { return { shows: 0, last: 0 }; }
}
function writeState(s: PromptState) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); // we show our own sheet instead of Chrome's mini-infobar
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    writeState({ ...readState(), installed: true });
    notify();
  });
}

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const isIOS = /iPhone|iPad|iPod/i.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/i.test(ua);
export const isPhone = isIOS || isAndroid;
/** Instagram, Facebook, LinkedIn, etc. open links in their own browser, which can't add to the home screen. */
export const inAppBrowser = /Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|Line\/|Snapchat|Twitter|musical_ly|TikTok|; wv\)/i.test(ua);

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

/** Which instructions to show. */
export type InstallMode = 'prompt' | 'ios' | 'android-menu' | 'in-app' | 'none';

export function installMode(): InstallMode {
  if (isStandalone()) return 'none';
  if (inAppBrowser && isPhone) return 'in-app';
  if (isIOS) return 'ios'; // iOS never offers an install API
  if (deferred) return 'prompt';
  if (isAndroid) return 'android-menu';
  return 'none'; // desktop without Chrome's install support
}

/** Re-renders when the install prompt becomes available or the app gets installed. */
export function useInstall() {
  const [mode, setMode] = useState<InstallMode>(installMode);
  useEffect(() => {
    const fn = () => setMode(installMode());
    listeners.add(fn);
    fn();
    return () => { listeners.delete(fn); };
  }, []);
  return mode;
}

/** Opens Chrome's native install dialog. Resolves true if the user accepted. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null; // the event can only be used once
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === 'accepted') writeState({ ...readState(), installed: true });
  notify();
  return outcome === 'accepted';
}

/** Whether the Home sheet should open now: phones only, at most 3 times, a week apart. */
export function shouldAutoShow(): boolean {
  if (!isPhone || installMode() === 'none') return false;
  const s = readState();
  if (s.installed || s.shows >= MAX_SHOWS) return false;
  return Date.now() - s.last > SNOOZE_MS;
}

export function markShown() {
  const s = readState();
  writeState({ ...s, shows: s.shows + 1, last: Date.now() });
}

// ─── Moments ─────────────────────────────────────────────────────────────────
//
// Two one-time nudges on phones, separate from the Home sheet's weekly count:
//   pre-auth    — on the sign-in / sign-up page, before the account exists.
//                 On iPhone this is the best moment: signing up inside the
//                 home-screen app means they never have to sign in twice.
//   post-signup — the first time they see their jobs.
export type InstallMoment = 'pre-auth' | 'post-signup';
const MOMENT_KEY = (m: InstallMoment) => `iris-pwa-moment:${m}`;

export function shouldShowMoment(m: InstallMoment): boolean {
  if (!isPhone || installMode() === 'none' || readState().installed) return false;
  try { return !localStorage.getItem(MOMENT_KEY(m)); } catch { return false; }
}

export function markMomentShown(m: InstallMoment) {
  try { localStorage.setItem(MOMENT_KEY(m), String(Date.now())); } catch { /* private mode */ }
}

/**
 * A link that leaves Instagram / LinkedIn / Facebook's built-in browser for
 * the real one, where "Add to Home Screen" exists. Android: a Chrome intent
 * (falls back to the plain page). iPhone: Safari's scheme (iOS 17+); older
 * iPhones use the Copy link button.
 */
export function openInBrowserHref(): string | null {
  if (typeof window === 'undefined') return null;
  const { host, pathname, search, href } = window.location;
  if (isAndroid) return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
  if (isIOS) return `x-safari-https://${host}${pathname}${search}`;
  return null;
}
