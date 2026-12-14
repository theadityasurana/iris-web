/** "Download on the App Store" / "Get it on Google Play" badges. */
const APP_STORE = 'https://apps.apple.com/in/app/nextquark/id6761863089';
const PLAY_STORE = 'https://play.google.com/store/apps/details?id=app.rork.hireswipe_v3_clone_ceuofke';

function AppleMark() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.62c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.27-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.78.74 3 .72 1.24-.02 2.02-1.12 2.78-2.23.88-1.28 1.24-2.52 1.26-2.58-.03-.01-2.4-.92-2.42-3.68zM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.28z" /></svg>;
}
function PlayMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3.6 2.2 13.4 12 3.6 21.8c-.36-.2-.6-.6-.6-1.06V3.26c0-.46.24-.86.6-1.06z" fill="#00d7fe" />
      <path d="M16.7 8.7 4.63 2.19c-.35-.19-.73-.16-1.03.01L13.4 12l3.3-3.3z" fill="#32bb76" />
      <path d="M16.7 15.3 13.4 12 3.6 21.8c.3.17.68.2 1.03.01L16.7 15.3z" fill="#f43249" />
      <path d="M20.42 10.82 16.7 8.7 13.4 12l3.3 3.3 3.72-2.12c.73-.42.73-1.47 0-1.88z" fill="#ffd400" />
    </svg>
  );
}

export function StoreBadges() {
  return (
    <>
      <a href={APP_STORE} target="_blank" rel="noopener" className="store-badge" title="Download on the App Store" aria-label="Download on the App Store">
        <AppleMark /><span className="nav-text"><small>Download on the</small><b>App Store</b></span>
      </a>
      <a href={PLAY_STORE} target="_blank" rel="noopener" className="store-badge" title="Get it on Google Play" aria-label="Get it on Google Play">
        <PlayMark /><span className="nav-text"><small>GET IT ON</small><b>Google Play</b></span>
      </a>
    </>
  );
}
