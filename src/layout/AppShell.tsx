import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { isPhone, isStandalone, promptInstall, trackStandaloneOpen, useInstall } from '@web/lib/pwa';
import { useLiveCount } from '@web/lib/liveStats';
import { useEffect, useState, type ComponentType } from 'react';
import {
  Home, BriefcaseBusiness, Mail, Sparkles, User, Bookmark, CreditCard, Gift,
  PanelLeft, ClipboardList, Menu, X, LogOut, Plug, FileText, Sheet,
} from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useUnreadMail } from '@web/lib/queries';
import { useCredits } from '@web/lib/webBilling';
import { FreePlanCard } from '@web/ui/QueueUpsell';
import { Avatar, Logo } from '@web/ui/bits';
import { StoreBadges } from '@web/ui/StoreBadges';
import { FirstApplyShow } from '@web/pages/jobs/FirstApplyShow';
import { EarnIntro } from '@web/ui/EarnIntro';
import { AutoInstallSheet } from '@web/ui/InstallSheet';
import { trackFunnel } from '@web/lib/funnel';

type NavEntry = { to: string; label: string; icon: ComponentType<{ size?: number }>; badge?: 'mail'; end?: boolean; page?: boolean };

const WORK: NavEntry[] = [
  { to: '/app/home', label: 'Home', icon: Home },
  { to: '/app/jobs', label: 'Jobs', icon: BriefcaseBusiness },
  { to: '/app/applications', label: 'Applications', icon: ClipboardList },
  { to: '/app/inbox', label: 'Inbox', icon: Mail, badge: 'mail' },
  { to: '/app/iris', label: 'Iris auto-apply', icon: Sparkles },
  { to: '/app/plans', label: 'Plans', icon: CreditCard },
];
const YOU: NavEntry[] = [
  { to: '/app/profile', label: 'Profile', icon: User },
  { to: '/app/resumes', label: 'Resume manager', icon: FileText },
  { to: '/app/saved', label: 'Saved jobs', icon: Bookmark },
  { to: '/app/integrations', label: 'Integrations', icon: Plug },
  // A static page outside the app: opens in a new tab.
  { to: '/job-lists/', label: 'Free resources', icon: Sheet, page: true },
];
const ACCOUNT: NavEntry[] = [
  { to: '/app/free-credits', label: 'Free credits', icon: Gift },
];
const TABS: NavEntry[] = [
  { to: '/app/home', label: 'Home', icon: Home },
  { to: '/app/jobs', label: 'Jobs', icon: BriefcaseBusiness },
  { to: '/app/applications', label: 'Applied', icon: ClipboardList },
  { to: '/app/inbox', label: 'Inbox', icon: Mail, badge: 'mail' },
];

const TITLES: [RegExp, string][] = [
  [/^\/app\/home/, 'Home'],
  [/^\/app\/integrations/, 'Integrations'],
  [/^\/app\/jobs\/search/, 'Search'],
  [/^\/app\/jobs/, 'Jobs'],
  [/^\/app\/applications/, 'Applications'],
  [/^\/app\/inbox/, 'Inbox'],
  [/^\/app\/iris/, 'Iris auto-apply'],
  [/^\/app\/resumes/, 'Resume manager'],
  [/^\/app\/profile/, 'Profile'],
  [/^\/app\/saved/, 'Saved jobs'],
  [/^\/app\/settings/, 'Settings'],
  [/^\/app\/plans/, 'Plans'],
  [/^\/app\/free-credits/, 'Free credits'],
  [/^\/app\/earn/, 'Earn money'],
  [/^\/app\/companies/, 'Company'],
];

const COLLAPSE_KEY = 'iris-sidebar-collapsed';
const readCollapsed = () => { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } };

function LiveInterviews() {
  const n = useLiveCount('interviews');
  return (
    <div className="live-card nav-text" aria-label={`${n.toLocaleString('en-US')} interviews landed on Iris`}>
      <div className="live-top"><span className="live-dot" />Live</div>
      <b key={n}>{n.toLocaleString('en-US')}</b>
      <span>interviews landed on Iris</span>
    </div>
  );
}

function InstallDesktop() {
  const mode = useInstall();
  const [help, setHelp] = useState(false);
  const ua = navigator.userAgent;
  const macSafari = /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua);
  if (isPhone || isStandalone()) return null;
  if (mode !== 'prompt' && !macSafari) return null;
  const onClick = () => { if (mode === 'prompt') void promptInstall(); else setHelp(h => !h); };
  return (
    <div className="install-desk">
      <button type="button" className="install-desk-btn" onClick={onClick} title="Install Iris on this computer">
        <img src="/pwa/icon-192.png" alt="" width={22} height={22} />
        <span className="nav-text"><b>Install Iris</b><small>{macSafari ? 'Add it to your Dock' : 'Open it like an app'}</small></span>
      </button>
      {help && <p className="install-desk-help nav-text">In Safari's menu bar choose <b>File → Add to Dock</b>. Iris then opens in its own window.</p>}
    </div>
  );
}

function GetTheApp() {
  return (
    <div className="get-app">
      <div className="get-app-label nav-text">Get the mobile app</div>
      <div className="get-app-btns"><StoreBadges /></div>
    </div>
  );
}

function SignOut({ onSignOut, busy }: { onSignOut: () => void; busy: boolean }) {
  return (
    <>
      <button className="nav-item" onClick={onSignOut} disabled={busy} title="Sign out">
        <LogOut size={17} />
        <span className="nav-text">{busy ? 'Signing out…' : 'Sign out'}</span>
      </button>
    </>
  );
}

function CreditsPill() {
  const { left, noun } = useCredits();
  return (
    <Link to="/app/plans" className="credits-pill" aria-label={`${left} ${noun} left. View plans`}>
      <span className="credits-num num">{left}</span>
      <span className="credits-label">{noun} left</span>
    </Link>
  );
}

function NavItems({ items, unread, onNavigate }: { items: NavEntry[]; unread: number; onNavigate?: () => void }) {
  return (
    <nav className="nav-group">
      {items.map(({ to, label, icon: Icon, badge, page }) => page ? (
        <a key={to} href={to} target="_blank" rel="noopener" title={label} onClick={onNavigate} className="nav-item">
          <Icon size={17} />
          <span className="nav-text">{label}</span>
        </a>
      ) : (
        <NavLink key={to} to={to} title={label} onClick={onNavigate} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Icon size={17} />
          <span className="nav-text">{label}</span>
          {badge === 'mail' && unread > 0 && <span className="count">{unread > 99 ? '99+' : unread}</span>}
        </NavLink>
      ))}
    </nav>
  );
}

/** "Earn money while applying": a nav item with its own colour and a coin, so it stands out without shouting. */
function EarnNav({ source, onNavigate }: { source: 'sidebar' | 'more-sheet'; onNavigate?: () => void }) {
  const { userId } = useAuth();
  return (
    <NavLink to="/app/earn" title="Earn money while applying to jobs" className={({ isActive }) => `earn-nav ${isActive ? 'active' : ''}`}
      onClick={() => { trackFunnel('earn_nav_click', source, userId); onNavigate?.(); }}>
      <span className="earn-coin" aria-hidden="true">$</span>
      <span className="earn-nav-label nav-text">Earn money</span>
      <span className="earn-nav-new nav-text">New</span>
    </NavLink>
  );
}

function EarnChip() {
  const { userId } = useAuth();
  return (
    <Link to="/app/earn" className="earn-chip" aria-label="Earn money while applying to jobs" onClick={() => trackFunnel('earn_nav_click', 'topbar', userId)}>
      <span className="earn-coin" aria-hidden="true">$</span>Earn
    </Link>
  );
}

export function AppShell() {
  const { profile, logout, userId } = useAuth();
  useEffect(() => { if (userId) trackStandaloneOpen(userId); }, [userId]);
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const signOut = async () => {
    setSigningOut(true);
    try { await logout(); navigate('/app/sign-in', { replace: true }); }
    finally { setSigningOut(false); }
  };
  const unread = useUnreadMail();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [moreOpen, setMoreOpen] = useState(false);
  const title = TITLES.find(([re]) => re.test(pathname))?.[1] ?? 'Iris';

  useEffect(() => { window.scrollTo(0, 0); setMoreOpen(false); }, [pathname]);
  useEffect(() => { document.title = `${title} | Iris`; }, [title]);

  const toggleCollapsed = () => setCollapsed(c => {
    try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* private mode */ }
    return !c;
  });

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="sidebar" aria-label="Main">
        <Link to="/app/home" className="brand"><Logo /><span className="nav-text">Iris</span></Link>
        <EarnNav source="sidebar" />
        <NavItems items={WORK} unread={unread} />
        <hr className="nav-rule" />
        <NavItems items={YOU} unread={unread} />
        <div className="sidebar-foot">
          <FreePlanCard />
          <LiveInterviews />
          <InstallDesktop />
          <GetTheApp />
          <hr className="nav-rule" />
          <NavItems items={ACCOUNT} unread={unread} />
          <SignOut onSignOut={signOut} busy={signingOut} />
          <Link to="/app/profile" className="me" title={profile?.name || 'Your profile'}>
            <Avatar src={profile?.avatar} name={profile?.name} />
            <span className="nav-text ellipsis">{profile?.name || 'Your profile'}</span>
          </Link>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <button className="icon-btn boxed desktop-only" onClick={toggleCollapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <PanelLeft size={17} />
          </button>
          <Link to="/app/home" className="brand mobile-only" aria-label="Iris home"><Logo /></Link>
          <span className="topbar-title">{title}</span>
          {!pathname.startsWith('/app/earn') && <EarnChip />}
          <CreditsPill />
        </header>
        <main className="main"><Outlet /></main>
      </div>

      <nav className="tabbar" aria-label="Primary">
        {TABS.map(({ to, label, icon: Icon, badge }) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon size={21} />{label}
            {badge === 'mail' && unread > 0 && <span className="dot" />}
          </NavLink>
        ))}
        <button className={moreOpen ? 'active' : ''} onClick={() => setMoreOpen(o => !o)} aria-expanded={moreOpen}>
          {moreOpen ? <X size={21} /> : <Menu size={21} />}More
        </button>
      </nav>

      {moreOpen && (
        <div className="more-sheet-wrap" onClick={() => setMoreOpen(false)}>
          <div className="more-sheet" onClick={e => e.stopPropagation()}>
            <EarnNav source="more-sheet" onNavigate={() => setMoreOpen(false)} />
            <NavItems items={[...WORK.filter(w => !TABS.some(t => t.to === w.to)), ...YOU, ...ACCOUNT]} unread={unread} onNavigate={() => setMoreOpen(false)} />
            <hr className="nav-rule" />
            <SignOut onSignOut={signOut} busy={signingOut} />
            <GetTheApp />
          </div>
        </div>
      )}
      <AutoInstallSheet />
      <FirstApplyShow />
      <EarnIntro />
    </div>
  );
}
