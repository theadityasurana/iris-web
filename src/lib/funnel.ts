/**
 * Website funnel events for the nextquark-dashboard (Marketing → Funnels), sent to
 * POST /api/event. Same visitor id as /media/exit-offer.js, so a visitor is one person
 * across the landing page, the job lists page and the app. Never throws.
 */
export type FunnelEvent = 'upgrade_view' | 'upgrade_cta_click' | 'plans_view' | 'promo_banner_view' | 'promo_code_copy' | 'promo_banner_cta_click' | 'checkout_start' | 'checkout_abandon_reason' | 'earn_nav_click' | 'earn_view' | 'earn_share' | 'earn_intro_shown'
  // Installed web app: the add-to-home-screen sheet, Chrome's install, and opens from the home screen.
  | 'pwa_prompt_shown' | 'pwa_installed' | 'pwa_open';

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
