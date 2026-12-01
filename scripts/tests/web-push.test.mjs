// Website push helpers (src/lib/webPush.ts): key decoding.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the VAPID public key decodes to a 65-byte uncompressed P-256 point', () => {
  const src = readFileSync(new URL('../../src/lib/webPush.ts', import.meta.url), 'utf8');
  const key = src.match(/VAPID_PUBLIC_KEY = '([^']+)'/)[1];
  const padding = '='.repeat((4 - (key.length % 4)) % 4);
  const bytes = Buffer.from((key + padding).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 0x04);
});

test('the service worker handles push and clicks, and reports both', () => {
  const sw = readFileSync(new URL('../../public/app/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /addEventListener\('push'/);
  assert.match(sw, /addEventListener\('notificationclick'/);
  assert.match(sw, /track\(d\.campaignId, 'shown'\)/);
  assert.match(sw, /track\(data\.campaignId, 'clicked'\)/);
});

test('corner popup: 8s delay, one shared "Not now" memory for landing pages and the app', () => {
  const stat = readFileSync(new URL('../../public/media/notify.js', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../../src/ui/NotifyPopup.tsx', import.meta.url), 'utf8');
  for (const src of [stat, app]) {
    assert.match(src, /iris-notify-popup/);
    assert.match(src, /DELAY_MS = 8000/);
    assert.match(src, /7 \* 24 \* 3600/);
  }
  // Landing pages sit outside the worker's /app/ scope, so they must wait for activation themselves.
  assert.match(stat, /register\('\/app\/sw\.js', \{ scope: '\/app\/' \}\)/);
  assert.match(stat, /statechange/);
  assert.match(stat, /save_web_push_subscription/);
});

test('every static page loads the popup', async () => {
  const { readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const root = new URL('../../public/', import.meta.url).pathname;
  const pages = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') && pages.push(p); } };
  walk(root);
  const withSite = pages.filter(p => readFileSync(p, 'utf8').includes('/media/site.js'));
  assert.ok(withSite.length > 30);
  for (const p of withSite) assert.ok(readFileSync(p, 'utf8').includes('/media/notify.js'), p);
});
