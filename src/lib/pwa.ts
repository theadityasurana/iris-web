import { useEffect, useState } from 'react';
import { trackFunnel } from './funnel';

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

type PromptState = { installed?: boolean };
function readState(): PromptState {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; }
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
    trackFunnel('pwa_installed', platform());
    notify();
  });
}

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const isIOS = /iPhone|iPad|iPod/i.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/i.test(ua);
export const isPhone = isIOS || isAndroid;
const platform = () => (isIOS ? 'ios' : isAndroid ? 'android' : 'desktop');

/**
 * Counts people who have Iris on their home screen: opened from there, once a day per person.
 * iPhones report no install event, so this is how they are counted (and anyone who installed
 * before tracking began, the next time they open it).
 */
export function trackStandaloneOpen(userId?: string | null) {
  if (!isStandalone()) return;
  try {
    const key = `iris-pwa-open:${userId ?? 'anon'}`;
    const today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
  } catch { /* private mode: log it anyway */ }
  trackFunnel('pwa_open', platform(), userId);
}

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

// Once per visit (each time the site is loaded), not on every page change.
let askedThisVisit = false;

/** Phones, every visit, until Iris is on the home screen. */
export function shouldAutoShow(): boolean {
  if (askedThisVisit || !isPhone || installMode() === 'none') return false;
  // Chrome offering to install again means an earlier install was removed.
  return !readState().installed || !!deferred;
}

export function markShown() {
  askedThisVisit = true;
}

/** Changes the wording of the sheet. */
export type InstallMoment = 'pre-auth';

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
