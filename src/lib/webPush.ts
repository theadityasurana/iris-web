/**
 * Website push notifications. People opt in from the jobs page or Settings;
 * the subscription is saved through save_web_push_subscription and the
 * dashboard (Messaging → Web notifications) sends to it.
 *
 * iPhone: Safari only allows push for Iris added to the home screen (iOS 16.4+).
 */
import { supabase } from '@/lib/supabase';
import { isIOS, isStandalone } from '@web/lib/pwa';

/** Public key of the VAPID pair the dashboard signs with (safe to ship). */
export const VAPID_PUBLIC_KEY = 'BFsUm9ZPVfKvKj9S39ETs6RJycFcxrnPcl6UyJpO9xoK9R_3mkoZ5LN0ca1XXomVoyE0C2r-PYTI9MSWogFaHuE';

export type PushState = 'unsupported' | 'needs-install' | 'default' | 'granted' | 'denied';

export function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

export function pushState(): PushState {
  if (typeof window === 'undefined') return 'unsupported';
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!supported) return isIOS && !isStandalone() ? 'needs-install' : 'unsupported';
  return Notification.permission as PushState;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  try {
    const existing = await navigator.serviceWorker.getRegistration('/app/');
    return existing ?? (await navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }));
  } catch {
    return null;
  }
}

async function save(sub: PushSubscription): Promise<boolean> {
  const json = sub.toJSON();
  const { error } = await supabase.rpc('save_web_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? '',
    p_auth: json.keys?.auth ?? '',
    p_user_agent: navigator.userAgent.slice(0, 300),
  });
  return !error;
}

/** Asks for permission (call from a tap) and subscribes. Resolves to the final state. */
export async function enablePush(): Promise<PushState> {
  if (pushState() === 'unsupported' || pushState() === 'needs-install') return pushState();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission as PushState;
  const reg = await registration();
  if (!reg) return 'unsupported';
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource }));
  await save(sub);
  return 'granted';
}

export async function disablePush(): Promise<void> {
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.rpc('remove_web_push_subscription', { p_endpoint: sub.endpoint });
  await sub.unsubscribe().catch(() => {});
}

/** On each signed-in visit: keep the saved subscription current (owner, last seen). */
export async function syncPush(): Promise<void> {
  if (pushState() !== 'granted') return;
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await save(sub).catch(() => {});
}

const DISMISS_KEY = 'iris-push-card-dismissed';
const DISMISS_MS = 7 * 24 * 3600_000;
export function cardDismissedRecently(): boolean {
  try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_MS; } catch { return false; }
}
export function dismissCard() {
  try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* private mode */ }
}
