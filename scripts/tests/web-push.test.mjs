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
