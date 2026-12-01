/* Iris web app service worker. Exists so Chrome/Edge treat /app as an installable desktop app.
   It only touches page navigations: always the network first, and the cached shell if offline.
   Everything else (API calls, assets) goes straight to the network untouched. */
const SHELL = '/app/';
const CACHE = 'iris-shell-v1';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.add(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(SHELL)));
});

/* ─── Push notifications (sent from the NextQuark dashboard) ──────────────────
   Payload: { title, body, url, campaignId, tag }. "shown" and "clicked" are
   counted on the campaign through a public RPC (web_push_event). */
const SUPABASE_URL = 'https://widujxpahzlpegzjjpqp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpZHVqeHBhaHpscGVnempqcHFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NTI2NjIsImV4cCI6MjA4NzMyODY2Mn0.OyjX0Qg4UlDPfTmCwhdK3JuE30698f6A-a01LunhDtM';

function track(campaignId, event) {
  if (!campaignId) return Promise.resolve();
  return fetch(SUPABASE_URL + '/rest/v1/rpc/web_push_event', {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_campaign: campaignId, p_event: event }),
  }).catch(() => {});
}

self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data ? event.data.text() : '' }; }
  const title = d.title || 'Iris';
  const options = {
    body: d.body || '',
    icon: '/pwa/icon-192.png',
    badge: '/pwa/icon-192.png',
    tag: d.tag || d.campaignId || 'iris',
    data: { url: d.url || '/app/jobs', campaignId: d.campaignId || null },
  };
  event.waitUntil(Promise.all([self.registration.showNotification(title, options), track(d.campaignId, 'shown')]));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data || {};
  const target = new URL(data.url || '/app/jobs', self.location.origin).href;
  event.waitUntil(Promise.all([
    track(data.campaignId, 'clicked'),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin + '/app') && 'focus' in c) {
          if ('navigate' in c) c.navigate(target).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  ]));
});
