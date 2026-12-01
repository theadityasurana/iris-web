/* "Get notified about the latest jobs": a corner popup after 8 seconds on the
   site. Allow opens the browser's permission prompt and subscribes this
   browser (Messaging → Web notifications in the dashboard sends to it).
   Same rules as the app's NotifyPopup: never once allowed/blocked, and not
   again for 7 days after "Not now" (shared localStorage key). */
(function () {
  var KEY = 'iris-notify-popup';
  var SNOOZE_MS = 7 * 24 * 3600 * 1000;
  var DELAY_MS = 8000;
  var VAPID = 'BFsUm9ZPVfKvKj9S39ETs6RJycFcxrnPcl6UyJpO9xoK9R_3mkoZ5LN0ca1XXomVoyE0C2r-PYTI9MSWogFaHuE';
  var SUPABASE_URL = 'https://widujxpahzlpegzjjpqp.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpZHVqeHBhaHpscGVnempqcHFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NTI2NjIsImV4cCI6MjA4NzMyODY2Mn0.OyjX0Qg4UlDPfTmCwhdK3JuE30698f6A-a01LunhDtM';

  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  if (Notification.permission !== 'default') return;
  try { if (Date.now() - Number(localStorage.getItem(KEY) || 0) < SNOOZE_MS) return; } catch (e) { return; }

  function snooze() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  function key(b64) {
    var pad = '='.repeat((4 - (b64.length % 4)) % 4);
    var raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function activeWorker(reg) {
    if (reg.active) return Promise.resolve(reg);
    var sw = reg.installing || reg.waiting;
    return new Promise(function (resolve) {
      if (!sw) return resolve(reg);
      sw.addEventListener('statechange', function () { if (sw.state === 'activated') resolve(reg); });
    });
  }
  function subscribe() {
    return navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' })
      .then(activeWorker)
      .then(function (reg) {
        return reg.pushManager.getSubscription().then(function (s) {
          return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(VAPID) });
        });
      })
      .then(function (sub) {
        var j = sub.toJSON();
        return fetch(SUPABASE_URL + '/rest/v1/rpc/save_web_push_subscription', {
          method: 'POST',
          headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_endpoint: sub.endpoint, p_p256dh: (j.keys || {}).p256dh || '', p_auth: (j.keys || {}).auth || '', p_user_agent: navigator.userAgent.slice(0, 300) }),
        });
      });
  }

  function show() {
    if (Notification.permission !== 'default' || document.getElementById('iris-notify')) return;
    var css = document.createElement('style');
    css.textContent =
      '#iris-notify{position:fixed;right:20px;bottom:20px;z-index:2147483000;width:340px;max-width:calc(100vw - 24px);box-sizing:border-box;' +
      'background:#fffdf9;color:#23201b;border:1px solid rgba(35,32,27,.1);border-radius:18px;padding:16px 16px 14px;' +
      'box-shadow:0 18px 50px rgba(35,32,27,.18),0 2px 8px rgba(35,32,27,.08);font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;' +
      'transform:translateY(16px);opacity:0;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .35s}' +
      '#iris-notify.on{transform:none;opacity:1}' +
      '#iris-notify .t{font-weight:650;font-size:15px;margin:0 28px 4px 0}#iris-notify .b{margin:0 0 12px;color:#6b665c}' +
      '#iris-notify .r{display:flex;gap:8px}#iris-notify button{font:inherit;border-radius:999px;padding:8px 16px;cursor:pointer;border:0}' +
      '#iris-notify .y{background:#23201b;color:#fffdf9;font-weight:600}#iris-notify .n{background:transparent;color:#6b665c}' +
      '#iris-notify .x{position:absolute;top:10px;right:10px;width:28px;height:28px;padding:0;background:transparent;color:#9a948a;font-size:18px;line-height:28px}' +
      '@media (max-width:520px){#iris-notify{left:12px;right:12px;bottom:12px;width:auto}}' +
      '@media (prefers-color-scheme:dark){#iris-notify{background:#1f1c18;color:#f5f1e9;border-color:rgba(255,255,255,.1)}#iris-notify .b,#iris-notify .n{color:#b5ae9f}#iris-notify .y{background:#f5f1e9;color:#1f1c18}}' +
      '@media (prefers-reduced-motion:reduce){#iris-notify{transition:none}}';
    document.head.appendChild(css);
    var el = document.createElement('div');
    el.id = 'iris-notify';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Job notifications');
    el.innerHTML = '<button class="x" aria-label="Close">×</button><p class="t">🔔 Get notified about the latest jobs</p>' +
      '<p class="b">New roles that match you, the moment they\'re posted. No spam, turn off anytime.</p>' +
      '<div class="r"><button class="y">Allow</button><button class="n">Not now</button></div>';
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
    function close() { el.classList.remove('on'); setTimeout(function () { el.remove(); }, 350); }
    el.querySelector('.x').onclick = el.querySelector('.n').onclick = function () { snooze(); close(); };
    el.querySelector('.y').onclick = function () {
      Notification.requestPermission().then(function (p) {
        if (p !== 'granted') { snooze(); close(); return; }
        el.querySelector('.t').textContent = '✓ You\'re all set';
        el.querySelector('.b').textContent = 'We\'ll let you know when new matching jobs land.';
        el.querySelector('.r').remove();
        subscribe().catch(function () {}).then(function () { setTimeout(close, 2500); });
      });
    };
  }

  setTimeout(show, DELAY_MS);
})();
