/**
 * Downtime impact reporting (web). Same events and table as the app's
 * lib/health.ts: failed logins, loading screens that never finished, a jobs
 * feed that never came. Queued in localStorage while Supabase is unreachable,
 * sent once a send succeeds. Never throws, never blocks the UI.
 */
import { supabase } from '@/lib/supabase';

export type HealthKind = 'login_failed' | 'loading_stuck' | 'loading_ended' | 'feed_failed' | 'profile_failed';
export type HealthCause = 'outage' | 'network' | 'timeout' | 'rate_limited' | 'user_error' | 'unknown';
export type HealthService = 'auth' | 'postgrest' | 'storage' | 'functions' | 'unknown';

export interface HealthEventInput {
  kind: HealthKind;
  surface: string;
  cause?: HealthCause;
  service?: HealthService;
  statusCode?: number | null;
  detail?: string | null;
  durationMs?: number | null;
}

interface QueuedEvent {
  occurred_at: string;
  user_id: string | null;
  device_id: string;
  platform: 'web';
  app_version: string | null;
  kind: HealthKind;
  surface: string;
  cause: HealthCause;
  service: HealthService;
  status_code: number | null;
  detail: string | null;
  duration_ms: number | null;
  device_online: boolean;
}

const QUEUE_KEY = 'iris_health_events_v1';
const DEVICE_KEY = 'iris_health_device_id';
const MAX_QUEUE = 200;
const MAX_AGE_MS = 7 * 24 * 3600_000;
const BATCH = 50;

let lastUserId: string | null = null;
let flushing = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;

const online = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false);

function readQueue(): QueuedEvent[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedEvent[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(q: QueuedEvent[]) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-MAX_QUEUE))); } catch {}
}

function deviceId(): string {
  try {
    const stored = localStorage.getItem(DEVICE_KEY);
    if (stored) return stored;
    const fresh = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(DEVICE_KEY, fresh);
    return fresh;
  } catch {
    return 'no-storage';
  }
}

export function setHealthUser(userId: string | null) {
  if (userId) lastUserId = userId;
}

export function classifyError(message?: string | null, status?: number | null): HealthCause {
  const s = status ?? 0;
  const m = (message || '').toLowerCase();
  if (s === 429 || /rate limit|too many/.test(m)) return 'rate_limited';
  if (/timed out|timeout|time out/.test(m) || s === 504 || s === 524) return 'timeout';
  if (s >= 500 || /on our end|internal server|service unavailable|bad gateway|upstream|database error|unexpected_failure/.test(m)) return 'outage';
  if (/network|failed to fetch|connection issue|load failed|offline/.test(m)) return online() ? 'outage' : 'network';
  if (/incorrect email|invalid login|invalid credentials|verify your email|email not confirmed|no account|already exists|already registered|password must|password should|invalid email/.test(m)) return 'user_error';
  if (s >= 400 && s < 500) return 'user_error';
  return 'unknown';
}

export function reportHealth(input: HealthEventInput): void {
  try {
    const event: QueuedEvent = {
      occurred_at: new Date().toISOString(),
      user_id: lastUserId,
      device_id: deviceId(),
      platform: 'web',
      app_version: (import.meta.env.VITE_APP_VERSION as string | undefined) ?? null,
      kind: input.kind,
      surface: input.surface.slice(0, 48),
      cause: input.cause ?? 'unknown',
      service: input.service ?? 'unknown',
      status_code: typeof input.statusCode === 'number' && input.statusCode >= 0 && input.statusCode <= 999 ? input.statusCode : null,
      detail: input.detail ? String(input.detail).slice(0, 300) : null,
      duration_ms: typeof input.durationMs === 'number' ? Math.max(0, Math.round(input.durationMs)) : null,
      device_online: online(),
    };
    writeQueue([...readQueue(), event]);
    scheduleFlush(1500);
  } catch {}
}

function scheduleFlush(delayMs: number) {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushHealthEvents();
  }, delayMs);
}

export async function flushHealthEvents(): Promise<void> {
  if (flushing || !online()) return;
  flushing = true;
  try {
    for (;;) {
      const cutoff = Date.now() - MAX_AGE_MS;
      const queue = readQueue().filter(e => Date.parse(e.occurred_at) >= cutoff);
      writeQueue(queue);
      const batch = queue.slice(0, BATCH);
      if (batch.length === 0) return;
      const { error } = await supabase.from('client_health_events').insert(batch);
      const code = String((error as { code?: string } | null)?.code || '');
      // Keep the batch through downtime; drop it only if the rows themselves are rejected.
      if (error && !(code.startsWith('23') || code === '42501')) return;
      const sent = new Set(batch.map(e => `${e.occurred_at}|${e.kind}|${e.surface}`));
      writeQueue(readQueue().filter(e => !sent.has(`${e.occurred_at}|${e.kind}|${e.surface}`)));
    }
  } catch {
    // Stay queued.
  } finally {
    flushing = false;
  }
}

/** See the app's createLoadingWatchdog: `loading_stuck` past the threshold, `loading_ended` when it clears. */
export function createLoadingWatchdog(surface: string, thresholdMs = 10_000) {
  let startedAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let reported = false;
  let reason: string | null = null;
  return {
    update(showing: boolean, why?: string | null) {
      if (why !== undefined) reason = why;
      if (showing && startedAt === null) {
        startedAt = Date.now();
        reported = false;
        timer = setTimeout(() => {
          reported = true;
          reportHealth({ kind: 'loading_stuck', surface, cause: online() ? 'unknown' : 'network', detail: reason, durationMs: thresholdMs });
        }, thresholdMs);
      } else if (!showing && startedAt !== null) {
        if (timer) clearTimeout(timer);
        if (reported) reportHealth({ kind: 'loading_ended', surface, durationMs: Date.now() - startedAt, detail: reason });
        startedAt = null;
        timer = null;
        reported = false;
      }
    },
    dispose() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => scheduleFlush(2000));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleFlush(2000); });
  scheduleFlush(5000);
}
