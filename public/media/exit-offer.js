/* Exit offer: when someone is about to leave (cursor heads for the tab bar, the back button,
   or they come back to the tab after switching away on a phone), show one popup that sends
   them to the free job sheets at /job-lists/. Shown once per page visit, every visit.
   Used by the landing page (index.html) and the web app's upgrade and plans pages
   (src/ui/ExitOffer.tsx). window.IrisExitOffer.arm(opts) returns a disarm function. */
(function () {
  if (window.IrisExitOffer) return;
  // Funnel events for the dashboard (POST /api/event). visitor_id is a random id kept in the
  // browser so people, not page loads, can be counted.
  function track(event, source, extra) {
    try {
      var vid = localStorage.getItem('iris_vid');
      if (!vid) { vid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('iris_vid', vid); }
      var body = { event: event, source: source || null, visitor_id: vid, path: location.pathname,
        device_type: /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'mobile' : 'desktop' };
      if (extra) for (var k in extra) body[k] = extra[k];
      fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(function () {});
    } catch (_) {}
  }
  var css = '' +
    '.xo-bg{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(28,24,18,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .25s}' +
    '.xo-bg.on{opacity:1}' +
    '.xo{position:relative;width:100%;max-width:460px;padding:30px 26px 24px;border-radius:28px;background:#fffdf9;color:#23201b;font-family:"DM Sans",-apple-system,"Segoe UI",sans-serif;text-align:center;box-shadow:0 40px 90px rgba(20,14,6,.35);transform:translateY(18px) scale(.97);transition:transform .32s cubic-bezier(.2,.85,.25,1.1)}' +
    '.xo-bg.on .xo{transform:none}' +
    '.xo-x{position:absolute;top:12px;right:12px;width:36px;height:36px;border:0;border-radius:50%;background:#f1ecdf;color:#4e4a41;font-size:20px;line-height:1;cursor:pointer}' +
    '.xo-tag{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:99px;background:#fff1ee;color:#a8321f;font-size:.8rem;font-weight:600}' +
    '.xo-tag i{width:7px;height:7px;border-radius:50%;background:#e0492f}' +
    '.xo-sheets{display:flex;justify-content:center;gap:8px;margin:18px 0 4px}' +
    '.xo-sheets span{display:grid;grid-template-columns:1fr 1fr;gap:2px;width:42px;height:42px;padding:8px;border-radius:11px;background:#1e8e3e;box-shadow:0 8px 18px rgba(30,142,62,.28)}' +
    '.xo-sheets span:nth-child(2){transform:translateY(-6px)}' +
    '.xo-sheets i{background:rgba(255,255,255,.92);border-radius:1px}' +
    '.xo h2{margin:12px 0 0;font-family:"EB Garamond",Georgia,serif;font-weight:500;font-size:2rem;line-height:1.08;letter-spacing:-.01em}' +
    '.xo h2 em{font-style:italic;color:#5536c4}' +
    '.xo p{margin:12px auto 0;max-width:24em;font-size:.98rem;line-height:1.5;color:#4e4a41}' +
    '.xo-go{display:flex;align-items:center;justify-content:center;height:52px;margin-top:22px;border-radius:999px;background:#23201b;color:#fffdf9;font-weight:600;font-size:1.02rem;text-decoration:none;box-shadow:inset 0 -2px 0 #d9a441,0 12px 26px rgba(35,32,27,.22)}' +
    '.xo-no{margin-top:12px;border:0;background:none;color:#797366;font:inherit;font-size:.86rem;cursor:pointer;text-decoration:underline}' +
    '@media (max-width:560px){.xo-bg{align-items:flex-end;padding:0}.xo{max-width:none;border-radius:28px 28px 0 0;padding-bottom:calc(22px + env(safe-area-inset-bottom))}}';

  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }

  function arm(o) {
    o = o || {};
    var src = o.source || 'site', extra = o.userId ? { user_id: o.userId } : null;
    var path = location.pathname, armedAt = Date.now(), live = true, shown = false, trapped = false, hiddenAt = 0;
    var touch = window.matchMedia && window.matchMedia('(hover: none)').matches;

    function show(now) {
      if (!live || shown || (!now && Date.now() - armedAt < (o.minMs != null ? o.minMs : 1500))) return;
      shown = true;
      track('exit_popup_shown', src, extra);
      if (!document.getElementById('xo-css')) { var s = el('style'); s.id = 'xo-css'; s.textContent = css; document.head.appendChild(s); }
      var href = (o.href || '/job-lists/') + '?utm_source=exit-popup&utm_campaign=' + encodeURIComponent(src);
      var bg = el('div', 'xo-bg');
      bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-labelledby', 'xo-h');
      bg.innerHTML = '<div class="xo"><button class="xo-x" type="button" aria-label="Close">\u00d7</button>' +
        '<span class="xo-tag"><i></i>' + (o.tag || 'Wait, before you go') + '</span>' +
        '<div class="xo-sheets" aria-hidden="true"><span><i></i><i></i><i></i><i></i></span><span><i></i><i></i><i></i><i></i></span><span><i></i><i></i><i></i><i></i></span></div>' +
        '<h2 id="xo-h">' + (o.title || 'Take <em>2 million+ jobs</em> with you, free.') + '</h2>' +
        '<p>' + (o.body || 'Start with our free job sheets: 84,000+ fresh openings at 5,000+ companies, sorted by city and domain, with a direct apply link on every row. No sign-up.') + '</p>' +
        '<a class="xo-go" href="' + href + '">' + (o.cta || 'Show me the free job lists \u2192') + '</a>' +
        '<button class="xo-no" type="button">' + (o.no || 'No thanks, I\u2019ll fall behind') + '</button></div>';
      function close() { bg.classList.remove('on'); setTimeout(function () { bg.remove(); }, 260); document.removeEventListener('keydown', esc); }
      function esc(e) { if (e.key === 'Escape') close(); }
      bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
      bg.querySelector('.xo-x').addEventListener('click', close);
      bg.querySelector('.xo-no').addEventListener('click', close);
      bg.querySelector('.xo-go').addEventListener('click', function () { track('exit_popup_click', src, extra); });
      document.addEventListener('keydown', esc);
      document.body.appendChild(bg);
      requestAnimationFrame(function () { bg.classList.add("on"); });
    }

    // Back button: add one history entry with the same URL; going back to the real one shows
    // the popup instead of leaving. Chrome skips such an entry until the visitor has tapped or
    // clicked something on the page (it un-skips it once they do), so a bounce with no tap at all
    // still leaves.
    function trap() {
      if (trapped || !live) return;
      trapped = true;
      var st = history.state;
      if (st && st.irisExit) return;
      var next = {}; if (st && typeof st === 'object') for (var k in st) next[k] = st[k];
      next.irisExit = 1;
      try { history.pushState(next, '', location.href); } catch (_) {}
    }
    function onPop(e) {
      if (location.pathname !== path) return;
      if (e.state && e.state.irisExit) return;
      show();
    }
    // Desktop: the cursor leaving through the top edge, on its way to the tab bar or the
    // tab's close button. Fast flicks report their last spot a little below the edge.
    function onOut(e) { if (!e.relatedTarget && e.clientY < 40) show(); }
    function onVis() {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (touch && hiddenAt && Date.now() - hiddenAt > 2500) show();
    }
    // Phones: a fast swipe back up toward the address bar after reading down the page is
    // the usual first move before leaving.
    var lastY = window.scrollY, lastT = Date.now(), maxY = 0;
    function onScroll() {
      var y = window.scrollY, t = Date.now();
      maxY = Math.max(maxY, y);
      var v = (lastY - y) / Math.max(1, t - lastT); // px per ms, upward
      if (maxY > 600 && y < 250 && v > 2.5) show();
      lastY = y; lastT = t;
    }

    trap();
    if (touch) window.addEventListener('scroll', onScroll, { passive: true });
    if (!touch) document.addEventListener('mouseout', onOut);
    window.addEventListener('popstate', onPop);
    document.addEventListener('visibilitychange', onVis);

    return function disarm() {
      live = false;
      document.removeEventListener('mouseout', onOut);
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('scroll', onScroll);
    };
  }

  window.IrisExitOffer = { arm: arm, track: track };
})();
