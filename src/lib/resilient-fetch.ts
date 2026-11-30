/**
 * fetch for the Supabase client that rides out short outages.
 *
 * When Supabase's gateway hiccups (502/503/504, Cloudflare 520–524) or the
 * request never gets an answer, a person used to see an error screen. Safe
 * requests are now retried twice with backoff, so a blip of a second or two
 * is invisible:
 *   · reads (GET / HEAD),
 *   · read-only RPCs (search_jobs),
 *   · Auth token calls (sign-in and session refresh are safe to repeat).
 *
 * Never retried: writes, other RPCs (they spend credits or swipes), and any
 * 500 from Postgres itself, e.g. a statement timeout — repeating a query the
 * database just gave up on only adds load.
 *
 * Every attempt gets its own timeout, so a hung connection fails over to the
 * next attempt instead of spinning forever.
 */

const RETRY_STATUS = new Set([502, 503, 504, 520, 521, 522, 523, 524]);
const READ_ONLY_RPC = /\/rest\/v1\/rpc\/(search_jobs)(\?|$)/;
const AUTH_TOKEN = /\/auth\/v1\/token(\?|$)/;

export interface ResilientFetchOptions {
  /** Retries after the first attempt. */
  retries?: number;
  /** Per-attempt timeout in ms. */
  timeoutMs?: number;
  /** Backoff base in ms: base, 3×base, … plus jitter. */
  backoffMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return (input as Request).url;
}

function methodOf(input: RequestInfo | URL, init?: RequestInit): string {
  return (init?.method || (typeof input === 'object' && 'method' in input ? (input as Request).method : '') || 'GET').toUpperCase();
}

export function isRetryable(input: RequestInfo | URL, init?: RequestInit): boolean {
  const method = methodOf(input, init);
  if (method === 'GET' || method === 'HEAD') return true;
  if (method !== 'POST') return false;
  const url = urlOf(input);
  return READ_ONLY_RPC.test(url) || AUTH_TOKEN.test(url);
}

export function createResilientFetch(opts: ResilientFetchOptions = {}): typeof fetch {
  const retries = opts.retries ?? 2;
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const backoffMs = opts.backoffMs ?? 500;
  const base = opts.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));

  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    // Writes and uploads pass straight through: no retry, no timeout (a
    // resume upload on a slow connection may legitimately take a while).
    if (!isRetryable(input, init)) return base(input, init);
    const attempts = retries + 1;
    const callerSignal = init?.signal ?? undefined;

    for (let i = 0; ; i++) {
      const last = i === attempts - 1;
      const controller = new AbortController();
      const onAbort = () => controller.abort();
      callerSignal?.addEventListener?.('abort', onAbort);
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await base(input, { ...init, signal: controller.signal });
        if (last || !RETRY_STATUS.has(res.status)) return res;
      } catch (err) {
        // The caller cancelled: stop, don't retry.
        if (callerSignal?.aborted || last) throw err;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener?.('abort', onAbort);
      }
      await sleep(backoffMs * 3 ** i + Math.floor(Math.random() * backoffMs));
    }
  }) as typeof fetch;
}
