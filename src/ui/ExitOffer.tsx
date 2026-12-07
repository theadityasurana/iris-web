import { useEffect } from 'react';

/**
 * Exit offer for the upgrade and plans pages: when someone is about to leave
 * (back button, cursor to the tab bar, or returning to the tab on a phone),
 * one popup offers the free job sheets at /job-lists/ instead. The behaviour
 * lives in /media/exit-offer.js, shared with the landing page.
 */
type Win = Window & { IrisExitOffer?: { arm: (o: Record<string, unknown>) => () => void } };

let loading: Promise<void> | null = null;
function load(): Promise<void> {
  if ((window as Win).IrisExitOffer) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/media/exit-offer.js?v=4';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('exit-offer failed to load')); };
    document.head.appendChild(s);
  });
  return loading;
}

export function ExitOffer({ source, userId, enabled = true }: { source: string; userId?: string | null; enabled?: boolean }) {
  useEffect(() => {
    if (!enabled) return;
    let disarm: (() => void) | null = null;
    let gone = false;
    load().then(() => {
      if (gone) return;
      disarm = (window as Win).IrisExitOffer!.arm({
        source,
        userId,
        tag: 'Not ready to upgrade?',
        title: 'Take our <em>free job lists</em> before you go.',
        body: '84,000+ fresh openings at 5,000+ companies in Google Sheets, sorted by city and domain, with a direct apply link on every row. Free, no catch.',
        cta: 'Get the free job lists →',
        no: 'No thanks',
      });
    }).catch(() => { /* offline or blocked: no popup */ });
    return () => { gone = true; disarm?.(); };
  }, [source, userId, enabled]);
  return null;
}
