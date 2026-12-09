/**
 * Website funnel events for the nextquark-dashboard (Marketing → Funnels), sent to
 * POST /api/event. Same visitor id as /media/exit-offer.js, so a visitor is one person
 * across the landing page, the job lists page and the app. Never throws.
 */
export type FunnelEvent = 'upgrade_view' | 'upgrade_cta_click' | 'plans_view' | 'checkout_start' | 'earn_nav_click' | 'earn_view' | 'earn_share' | 'earn_intro_shown';

export function trackFunnel(event: FunnelEvent, source: string | null, userId?: string | null, refCode?: string | null) {
  try {
    let vid = localStorage.getItem('iris_vid');
    if (!vid) { vid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('iris_vid', vid); }
    void fetch('/api/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        event, source, visitor_id: vid, user_id: userId || undefined, ref_code: refCode || undefined, path: location.pathname,
        device_type: /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
      }),
    }).catch(() => {});
  } catch { /* private mode */ }
}
