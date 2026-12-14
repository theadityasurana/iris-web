import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, FileText, LogOut, Mail, Moon, Shield, Smartphone, SquarePlus, Sun, Trash2 } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useEntitlements, useSubscription, useTransactions } from '@web/lib/queries';
import { useCredits, useWebPlan, webPeriodName, webPlanName, webPlanUsable } from '@web/lib/webBilling';
import { ConfirmModal } from '@web/ui/Modal';
import { InstallSheet } from '@web/ui/InstallSheet';
import { useInstall } from '@web/lib/pwa';
import { useToast } from '@web/ui/Toast';
import { formatDate } from '@web/ui/bits';
import { getPlanDisplayName } from '@/lib/subscription';
import { PushSettings } from '@web/ui/PushSettings';
import { Panel, Row } from './parts';

const SUPPORT = 'Aditya@nextquark.in';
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

export function ApplyPanel() {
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
    <Panel title="How Iris applies" sub="Used for every application sent on your behalf.">
      <Row label="Resume tailoring">
        <div className="pf-seg" role="group" aria-label="Resume tailoring">
          {STYLES.map(s => <button key={s.value} className={level === s.value ? 'on' : ''} aria-pressed={level === s.value} onClick={() => pick(s.value)}>{s.label}</button>)}
        </div>
        <span className="pf-note">{STYLES.find(s => s.value === level)?.note}</span>
      </Row>
      <Row label="Apply email" action={<Link to="/app/settings/inbox" className="pf-edit"><Mail size={13} />Forwarding</Link>}>
        <span className="pf-mono">{email}</span>
        <span className="pf-note">Applications go out from this address, and replies land in your Inbox.</span>
      </Row>
      {password && (
        <Row label="Job board password" action={<button className="pf-edit" onClick={() => setShow(s => !s)}>{show ? <EyeOff size={13} /> : <Eye size={13} />}{show ? 'Hide' : 'Show'}</button>}>
          <span className="pf-mono">{show ? password : '•'.repeat(12)}</span>
          <span className="pf-note">Used to sign in to job boards like Workday.</span>
        </Row>
      )}
      <Row label="Work authorization">{profileRow?.work_authorization_status || <em>Not set</em>}</Row>
    </Panel>
  );
}

export function PlanPanels() {
  const { data: sub } = useSubscription();
  const ent = useEntitlements();
  const { data: web } = useWebPlan();
  const { data: tx = [], isLoading } = useTransactions();
  const active = webPlanUsable(web) ? web : null;
  const planName = active ? webPlanName(active.plan) : ent.paid ? getPlanDisplayName(ent.plan) : 'Free';
  // The same number the top bar shows. One wallet across app and website.
  const { left, noun } = useCredits();
  const note = active?.current_period_end
    ? `${active.status === 'cancelled' ? 'Ends' : 'Renews'} ${formatDate(active.current_period_end)}`
    : !active && sub?.subscription_end_date && ent.paid ? `Managed in the mobile app. Renews ${formatDate(sub.subscription_end_date)}`
    : ent.paid || active ? 'Thanks for backing Iris.' : 'Upgrade to let your agent apply to more jobs.';
  return (
    <>
      <Panel>
        <div className="pf-plan">
          <div>
            <span className="pf-label">Your plan{active ? ` · ${webPeriodName(active.period)}` : ''}</span>
            <div className="pf-plan-name">{planName}</div>
            <p className="pf-note">{note}</p>
            <Link to="/app/plans" className="btn sm" style={{ marginTop: 14 }}>{active || ent.paid ? 'View plans' : 'Upgrade'}</Link>
          </div>
          <div className="pf-count"><b>{left.toLocaleString()}</b><span>{noun} left</span></div>
        </div>
        {active && <p className="pf-entry">Your plan adds {active.credits_limit.toLocaleString()} each {webPeriodName(active.period)}. Unused credits carry over, and work in the app and on the website.</p>}
      </Panel>
      <Panel title="What’s included">
        <div className="pf-body">
          <ul className="pf-checks">
            <li><Check size={15} />Job feed, search and swipe</li>
            <li><Check size={15} />Applications submitted for you</li>
            <li><Check size={15} />Your own application inbox</li>
            <li><Check size={15} />Application tracking and replies</li>
            {ent.iris && <li><Check size={15} />Iris auto-apply overnight</li>}
          </ul>
        </div>
      </Panel>
      <Panel title="Billing history" sub="Recent plan and credit activity.">
        {isLoading ? <div className="pf-body"><div className="sk" style={{ height: 56, borderRadius: 12 }} /></div>
          : tx.length === 0 ? <p className="pf-entry pf-empty">Nothing yet.</p>
          : tx.slice(0, 12).map((t: any, i: number) => (
            <div key={t.id ?? i} className="pf-entry row between gap-12">
              <span className="t-callout ellipsis">{t.description ?? t.type ?? 'Activity'}</span>
              <span className="t-caption muted">{formatDate(t.created_at ?? t.date)}</span>
            </div>
          ))}
      </Panel>
    </>
  );
}

export function AccountPanels() {
  const { logout, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [theme, setTheme] = useTheme();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const installMode = useInstall();
  const [installOpen, setInstallOpen] = useState(false);
  const remove = async () => {
    setDeleting(true);
    const { success, error } = await deleteAccount();
    if (!success) { toast(error ?? 'Deletion failed', 'error'); setDeleting(false); setConfirm(false); return; }
    navigate('/app/sign-in', { replace: true });
  };
  const signOut = async () => { setSigningOut(true); await logout(); navigate('/app/sign-in', { replace: true }); };
  return (
    <>
      <Panel title="Preferences">
        <Row label="Appearance">
          <div className="pf-seg" role="group" aria-label="Theme">
            <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}><Sun size={14} />Light</button>
            <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}><Moon size={14} />Dark</button>
          </div>
        </Row>
        <PushSettings />
        <Row label="Mobile app">
          <div className="row gap-8 wrap">
            {installMode !== 'none' && <button className="btn sm" onClick={() => setInstallOpen(true)}><SquarePlus />Add to home screen</button>}
            <a className="btn outline sm" href="https://apps.apple.com/in/app/nextquark/id6761863089" target="_blank" rel="noopener"><Smartphone />App Store</a>
            <a className="btn outline sm" href="https://play.google.com/store/apps/details?id=app.rork.hireswipe_v3_clone_ceuofke" target="_blank" rel="noopener"><Smartphone />Google Play</a>
          </div>
        </Row>
      </Panel>
      <Panel>
        <a className="pf-link" href={`mailto:${SUPPORT}`}><Mail size={17} />Email support · {SUPPORT}</a>
        <a className="pf-link" href="/privacy/" target="_blank" rel="noopener"><Shield size={17} />Privacy policy</a>
        <a className="pf-link" href="/terms/" target="_blank" rel="noopener"><FileText size={17} />Terms of service</a>
      </Panel>
      <Panel>
        <button className="pf-link" disabled={signingOut} onClick={signOut}><LogOut size={17} />{signingOut ? 'Signing out…' : 'Sign out'}</button>
        <button className="pf-link danger" onClick={() => setConfirm(true)}><Trash2 size={17} />Delete account</button>
      </Panel>
      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} busy={deleting} danger title="Delete your account?" confirmLabel="Delete everything" body="This permanently deletes your Iris account and data on the web and in the app. It can't be undone." />
      <InstallSheet open={installOpen} onClose={() => setInstallOpen(false)} />
    </>
  );
}
