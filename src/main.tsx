import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { persistOptions, queryClient } from '@web/lib/cache';
import { AuthProvider } from '@web/auth/AuthProvider';
import { ToastProvider } from '@web/ui/Toast';
import { App } from '@web/App';
// Registers the install-prompt listener before anything mounts (Chrome fires it once, early).
import '@web/lib/pwa';
import { capturePromoFromUrl } from '@web/lib/promo';
import '@web/styles/app.css';
import '@web/styles/onboarding.css';
import '@web/styles/pages.css';
import '@web/styles/premium.css';
import '@web/styles/sky.css';
import '@web/styles/earn.css';

// Apply the saved theme before first paint. "System" is the absence of a saved value.
// Light by default for everyone (the device's dark mode is ignored); dark only if chosen in Settings.
let savedTheme: string | null = null;
try { savedTheme = localStorage.getItem('iris-theme-v2'); } catch { /* private mode */ }
document.documentElement.setAttribute('data-theme', savedTheme === 'dark' ? 'dark' : 'light');

// Makes /app installable as a desktop app (Chrome/Edge "Install", Safari "Add to Dock").
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(() => {}); });
}

// After a deploy, a tab opened earlier asks for page files that no longer exist,
// and the next page comes up blank. Reload once to pick up the new build.
window.addEventListener('vite:preloadError', e => {
  try {
    const last = Number(sessionStorage.getItem('iris_chunk_reload') || 0);
    if (Date.now() - last < 30000) return; // already tried: let the error surface
    sessionStorage.setItem('iris_chunk_reload', String(Date.now()));
  } catch { /* private mode */ }
  e.preventDefault();
  window.location.reload();
});

// Partner links (/?code=ARJUN10) land straight in /app too: keep the code for checkout.
capturePromoFromUrl();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
);
