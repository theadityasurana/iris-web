import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, SquarePlus, Eye, EyeOff, LogOut, Mail, Moon, Smartphone, Sun, Trash2 } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useFreeSwipes, useEntitlements, useSubscription, useTransactions } from '@web/lib/queries';
import { useCredits, useWebPlan, webPeriodName, webPlanName, webPlanUsable } from '@web/lib/webBilling';
import { ConfirmModal } from '@web/ui/Modal';
import { InstallSheet } from '@web/ui/InstallSheet';
import { useInstall } from '@web/lib/pwa';
import { useToast } from '@web/ui/Toast';
import { formatDate } from '@web/ui/bits';
import { getPlanDisplayName } from '@/lib/subscription';
import { PushSettings } from '@web/ui/PushSettings';

const STYLES = [
  { value: 'off', label: 'Off', note: 'Sends your resume exactly as uploaded.' },
  { value: 'honest', label: 'Honest', note: 'Reorders and emphasises the experience relevant to each job.' },
  { value: 'aggressive', label: 'Aggressive', note: 'Stretches to match the job requirements as closely as possible.' },
] as const;
const THEME_KEY = 'iris-theme-v2';

function useTheme() {
  // Light unless the user picked Dark here; the device setting is ignored.
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { if (localStorage.getItem(THEME_KEY) === 'dark') return 'dark'; } catch { /* private mode */ }
    return 'light';
  });
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode */ }
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);
  return [theme, setTheme] as const;
}

/** Appearance, notifications, the app, and leaving: the last block of the Profile page. */
export function AccountPrefs() {
  const { logout, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [theme, setTheme] = useTheme();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const installMode = useInstall();
  const [installOpen, setInstallOpen] = useState(false);
  const remove = async () => {
    setDeleting(true);
    const { success, error } = await deleteAccount();
    if (!success) { toast(error ?? 'Deletion failed', 'error'); setDeleting(false); setConfirm(false); return; }
    navigate('/app/sign-in', { replace: true });
  };
  return (
    <>
      <section className="p-card">
        <h3 className="p-card-title">Appearance</h3>
        <div className="segmented" role="group" aria-label="Theme" style={{ marginTop: 12 }}>
          <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}><Sun size={14} />Light</button>
          <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}><Moon size={14} />Dark</button>
        </div>
      </section>
      <PushSettings />
      <section className="p-card" style={{ marginTop: 16 }}>
        <h3 className="p-card-title">Get the mobile app</h3>
        <p className="t-callout muted">Same account, same applications.</p>
        <div className="row gap-8 wrap" style={{ marginTop: 12 }}>
          {installMode !== 'none' && <button className="btn sm" onClick={() => setInstallOpen(true)}><SquarePlus />Add to home screen</button>}
          <a className="btn outline sm" href="https://apps.apple.com/in/app/nextquark/id6761863089" target="_blank" rel="noopener"><Smartphone />App Store</a>
          <a className="btn outline sm" href="https://play.google.com/store/apps/details?id=app.rork.hireswipe_v3_clone_ceuofke" target="_blank" rel="noopener"><Smartphone />Google Play</a>
        </div>
      </section>
      <section className="p-card" style={{ marginTop: 16 }}>
      <p className="t-caption muted">
        <a className="link" href="/privacy/" target="_blank" rel="noopener">Privacy</a> · <a className="link" href="/terms/" target="_blank" rel="noopener">Terms</a> · <a className="link" href="mailto:Aditya@nextquark.in">Aditya@nextquark.in</a>
      </p>
      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} busy={deleting} danger title="Delete your account?" confirmLabel="Delete everything" body="This permanently deletes your Iris account and data on the web and in the app. It can't be undone." />
      <InstallSheet open={installOpen} onClose={() => setInstallOpen(false)} />
      <AccountActions onDelete={() => setConfirm(true)} logout={logout} />
      </section>
    </>
  );
}

function AccountActions({ onDelete, logout }: { onDelete: () => void; logout: () => Promise<void> }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  return (
    <div className="account-actions">
      <button className="nav-item" disabled={busy} onClick={async () => { setBusy(true); await logout(); navigate('/app/sign-in', { replace: true }); }}><LogOut size={17} />{busy ? 'Signing out…' : 'Sign out'}</button>
      <button className="nav-item danger-text" onClick={onDelete}><Trash2 size={17} />Delete account</button>
    </div>
  );
}

export function ApplySettings() {
  const { profileRow, userId, saveProfile, refetchProfile } = useAuth();
  const toast = useToast();
  const [level, setLevel] = useState<string>(profileRow?.resume_optimization_level ?? 'honest');
  const [show, setShow] = useState(false);
  const pick = async (value: typeof STYLES[number]['value']) => {
    const before = level;
    setLevel(value);
    if (!await saveProfile({ resumeOptimizationLevel: value } as any)) { setLevel(before); toast('Could not save. Please try again.', 'error'); } else if (userId) void refetchProfile();
  };
  const email = profileRow?.proxy_email ?? profileRow?.email;
  const password: string = profileRow?.application_password ?? '';
  return (
    <>
      <section className="p-card">
      <div className="t-overline muted">Apply style</div>
      <div className="style-switch" role="group" aria-label="Apply style">
        {STYLES.map(s => <button key={s.value} className={level === s.value ? 'on' : ''} aria-pressed={level === s.value} onClick={() => pick(s.value)}>{s.label}</button>)}
      </div>
      <p className="t-callout soft" style={{ marginTop: 8 }}>{STYLES.find(s => s.value === level)?.note}</p>
      </section>
      <section className="p-card" style={{ marginTop: 16 }}>
        <div className="t-overline muted">Apply email</div>
        <p className="mono-accent">{email}</p>
        <p className="t-callout muted">Applications go out from this address, and replies land in your Inbox.</p>
        <Link to="/app/settings/inbox" className="btn outline sm" style={{ marginTop: 12 }}><Mail />Inbox and forwarding</Link>
        {password && (
          <>
            <div className="t-overline muted" style={{ marginTop: 20 }}>Job board password</div>
            <div className="row gap-8" style={{ marginTop: 8 }}>
              <code className="pw-field grow ellipsis">{show ? password : '•'.repeat(12)}</code>
              <button className="icon-btn" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff /> : <Eye />}</button>
            </div>
            <p className="t-caption muted" style={{ marginTop: 6 }}>One password, used to sign in to gated job boards like Workday.</p>
          </>
        )}
      </section>
    </>
  );
}

export function HowWeMatch() {
  return (
    <section className="p-card">
      <div className="t-overline muted">How we match</div>
      <dl className="match-list">
        <div><dt>Title</dt><dd>how close the role is to your targets</dd></div>
        <div><dt>Skills</dt><dd>how many the role asks for</dd></div>
        <div><dt>Location</dt><dd>whether it's where you want to work</dd></div>
        <div><dt>Experience</dt><dd>whether your years fit the band</dd></div>
      </dl>
      <div className="t-overline muted" style={{ marginTop: 18 }}>Score bands</div>
      <div className="bands">
        <div><span>97%+</span><b>Best match</b></div><div><span>93–96%</span><b>Top pick</b></div>
        <div><span>91–92%</span><b>Strong fit</b></div><div><span>Below 91%</span><b>Worth applying</b></div>
      </div>
    </section>
  );
}

export function Billing() {
  const { data: sub } = useSubscription();
  const ent = useEntitlements();
  const { data: free } = useFreeSwipes();
  const { data: web } = useWebPlan();
  const { data: tx = [], isLoading } = useTransactions();
  const active = webPlanUsable(web) ? web : null;
  const planName = active ? webPlanName(active.plan) : ent.paid ? getPlanDisplayName(ent.plan) : 'Free';
  // One wallet: app and website credits are the same balance.
  const { left } = useCredits();
  const appLeft = ent.usesCredits ? ent.creditsRemaining : free?.remaining;
  return (
    <>
      <section className="plan-hero">
        <div className="t-overline muted">Your plan{active ? ` · ${webPeriodName(active.period)}` : ''}</div>
        <div className="plan-hero-name">{planName}</div>
        <p className="t-callout soft">{active || ent.paid ? 'Thanks for backing Iris.' : 'Upgrade to let your agent apply to more jobs.'}</p>
        {active?.current_period_end && <p className="t-callout soft">{active.status === 'cancelled' ? 'Ends' : 'Renews'} {formatDate(active.current_period_end)}</p>}
        {!active && sub?.subscription_end_date && ent.paid && <p className="t-callout soft">Managed in the mobile app. Renews {formatDate(sub.subscription_end_date)}</p>}
        <Link to="/app/plans" className="btn" style={{ marginTop: 16 }}>{active || ent.paid ? 'View plans' : 'Upgrade'}</Link>
      </section>
      <section className="p-card" style={{ marginTop: 16 }}>
        <div className="t-callout soft" style={{ marginBottom: 10 }}>What’s included</div>
        <ul className="plan-list included">
          <li><Check size={15} />Job feed, search and swipe</li>
          <li><Check size={15} />Applications submitted for you</li>
          <li><Check size={15} />Your own application inbox</li>
          <li><Check size={15} />Application tracking and replies</li>
          {ent.iris && <li><Check size={15} />Iris auto-apply overnight</li>}
        </ul>
      </section>
      <section className="p-card" style={{ marginTop: 16 }}>
        <div className="t-callout soft">Applications this cycle</div>
        {active ? (
          <>
            <div className="usage-big num">{left.toLocaleString()} left</div>
            <p className="t-caption muted" style={{ marginTop: 6 }}>Your plan adds {active.credits_limit.toLocaleString()} each {webPeriodName(active.period)}. Unused credits carry over, and they work in the app and on the website.</p>
          </>
        ) : <div className="usage-big num">{appLeft ?? '–'} left</div>}
      </section>
      <section className="p-card" style={{ marginTop: 16 }}>
        <h3 className="t-heading">Billing history</h3>
        <p className="t-callout muted">Recent plan and credit activity from your account.</p>
        {isLoading ? <div className="sk" style={{ height: 56, marginTop: 14, borderRadius: 12 }} /> : tx.length === 0 ? <div className="dashed-empty">Nothing yet.</div> : (
          <div className="list lined" style={{ marginTop: 10 }}>
            {tx.slice(0, 12).map((t: any, i: number) => (
              <div key={t.id ?? i} className="row between gap-12" style={{ padding: '10px 0', borderTop: i ? '1px solid var(--line)' : 0 }}>
                <span className="t-callout ellipsis">{t.description ?? t.type ?? 'Activity'}</span>
                <span className="t-caption muted">{formatDate(t.created_at ?? t.date)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/** Account is part of Profile now; old links land on the matching block. */
const MOVED: Record<string, string> = { personal: 'account', 'apply-settings': 'answers', 'job-preferences': 'chasing', billing: 'billing' };

export default function Settings() {
  const [params] = useSearchParams();
  return <Navigate to={`/app/profile#${MOVED[params.get('s') ?? ''] ?? 'account'}`} replace />;
}
