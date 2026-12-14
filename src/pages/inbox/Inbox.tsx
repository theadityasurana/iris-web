import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox as InboxIcon, Star, Send, Archive, PenSquare, Copy, Search, ArrowLeft, Reply, Forward, Trash2, MailOpen, Settings2, ShieldCheck, Lock } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useToast } from '@web/ui/Toast';
import { Modal, ConfirmModal } from '@web/ui/Modal';
import { Empty, SkeletonList, SkeletonRows, Avatar, timeAgo } from '@web/ui/bits';
import { isValidEmail } from '@web/lib/validate';
import { ReplyRateUpsell, useIsFreeUser } from '@web/ui/QueueUpsell';
import { useSubscription } from '@web/lib/queries';
import { useWebPlan } from '@web/lib/webBilling';
import {
  getOrCreateProxyEmail, fetchInboundEmails, fetchSentEmails, fetchStarredEmails, fetchThreadMessages,
  computeThreadId, markInboundRead, toggleStarInbound, toggleStarSent, archiveInbound, archiveSent,
  deleteInboundEmail, deleteSentEmail, sendEmailViaResend, forwardEmail, type InboundEmail, type SentEmail,
} from '@/lib/resend';
import { classifyEmail, type CategoryTab, type MailItem } from '@/lib/mail-classify';

/** Dashboard switches (Settings → Switches), set on the page by functions/_middleware.js. Missing = on. */
const pageSwitch = (key: 'web_inbox_reply' | 'web_inbox_compose' | 'web_inbox_forward') =>
  (window as unknown as { IRIS_SWITCHES?: Record<string, boolean> }).IRIS_SWITCHES?.[key] !== false;

type Folder = 'inbox' | 'starred' | 'sent' | 'archived';
const FOLDERS: { key: Folder; label: string; icon: typeof InboxIcon }[] = [
  { key: 'inbox', label: 'Inbox', icon: InboxIcon },
  { key: 'starred', label: 'Starred', icon: Star },
  { key: 'sent', label: 'Sent', icon: Send },
  { key: 'archived', label: 'Archived', icon: Archive },
];

/** Where each application stands, going by the mail it drew. */
type Stage = 'conversation' | 'interview' | 'task' | 'offer' | 'rejected' | 'codes' | 'other';
const STAGES: { key: Stage; label: string; always?: boolean }[] = [
  { key: 'conversation', label: 'In conversation', always: true }, { key: 'interview', label: 'Interview', always: true },
  { key: 'task', label: 'Task', always: true }, { key: 'offer', label: 'Offer', always: true },
  { key: 'rejected', label: 'Rejected', always: true }, { key: 'codes', label: 'OTP codes' }, { key: 'other', label: 'Other' },
];
const STAGE_OF: Partial<Record<CategoryTab, Stage>> = {
  Primary: 'conversation', Updates: 'conversation', Reminder: 'conversation', Onboarding: 'conversation',
  Assessment: 'task', Interview: 'interview', 'Job Offers': 'offer', Rejection: 'rejected', OTP: 'codes',
};
const stageOf = (m: MailItem): Stage => STAGE_OF[classifyEmail(m)] ?? 'other';

interface Thread { id: string; latest: MailItem; count: number; unread: boolean; starred: boolean }

const dateOf = (m: MailItem) => (m.kind === 'inbound' ? m.data.received_at : m.data.sent_at);
const threadKey = (m: MailItem) => m.data.thread_id || computeThreadId(m.data.subject);
const who = (m: MailItem) => (m.kind === 'inbound' ? (m.data.from_name || m.data.from_email) : `To: ${m.data.to_email}`);
const snippet = (t?: string | null) => (t || '').replace(/\s+/g, ' ').trim().slice(0, 140);

function SenderAvatar({ name, email }: { name: string; email?: string }) {
  const domain = email?.split('@')[1];
  const [imgFailed, setImgFailed] = useState(false);
  const logoSrc = domain && !imgFailed
    ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
    : null;
  if (logoSrc) {
    return (
      <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#fff', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
        <img src={logoSrc} alt="" width={22} height={22} style={{ objectFit: 'contain' }} onError={() => setImgFailed(true)} />
      </div>
    );
  }
  return <Avatar name={name} />;
}

function groupThreads(items: MailItem[]): Thread[] {
  const map = new Map<string, Thread>();
  for (const m of items) {
    const id = threadKey(m);
    const t = map.get(id);
    const unread = m.kind === 'inbound' && !m.data.is_read;
    const starred = !!m.data.is_starred;
    if (!t) map.set(id, { id, latest: m, count: 1, unread, starred });
    else {
      t.count++;
      t.unread ||= unread;
      t.starred ||= starred;
      if (new Date(dateOf(m)) > new Date(dateOf(t.latest))) t.latest = m;
    }
  }
  return [...map.values()].sort((a, b) => new Date(dateOf(b.latest)).getTime() - new Date(dateOf(a.latest)).getTime());
}

function MailBody({ html, text }: { html?: string | null; text?: string | null }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [h, setH] = useState(200);
  if (!html) return <div className="prose mail-text">{text || '(no content)'}</div>;
  // Sandboxed: no scripts, no same-origin access. Links open in a new tab.
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font:15px/1.55 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1c1c1b;word-break:break-word}img{max-width:100%;height:auto}table{max-width:100%}</style></head><body>${html}</body></html>`;
  return (
    <iframe ref={ref} className="mail-frame" sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin" srcDoc={doc} style={{ height: h }} title="Email"
      onLoad={() => { try { const b = ref.current?.contentDocument?.body; if (b) setH(Math.min(4000, b.scrollHeight + 24)); } catch { /* cross-origin */ } }} />
  );
}

function ComposeModal({ open, onClose, from, defaults }: { open: boolean; onClose: () => void; from: string | null; defaults?: { to?: string; subject?: string; forwardId?: string } }) {
  const { userId, profile } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setTo(defaults?.to ?? ''); setSubject(defaults?.subject ?? ''); setBody(''); } }, [open, defaults]);

  const send = async () => {
    if (!from || !userId) return;
    if (!isValidEmail(to)) return toast('Enter a valid recipient', 'error');
    setBusy(true);
    const ok = defaults?.forwardId
      ? await forwardEmail(defaults.forwardId, userId, to.trim(), profile?.name)
      : await sendEmailViaResend(from, to.trim(), subject.trim() || '(no subject)', body, userId, false, undefined, profile?.name);
    setBusy(false);
    if (!ok) return toast('Your message could not be sent', 'error');
    toast(defaults?.forwardId ? 'Forwarded' : 'Sent');
    qc.invalidateQueries({ queryKey: ['mail'] });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={defaults?.forwardId ? 'Forward' : 'New message'} subtitle={from ? `From ${from}` : undefined} wide
      footer={<><button className="btn secondary" onClick={onClose}>Discard</button><button className="btn" onClick={send} disabled={busy || !from}>{busy ? <span className="spinner" /> : <Send />}Send</button></>}>
      <div className="stack gap-12">
        <input className="input" placeholder="To" value={to} onChange={e => setTo(e.target.value)} autoFocus />
        {!defaults?.forwardId && <input className="input" placeholder="Subject" value={subject} onChange={e => setSubject(e.target.value)} />}
        {!defaults?.forwardId && <textarea className="textarea" rows={10} placeholder="Write your message" value={body} onChange={e => setBody(e.target.value)} />}
      </div>
    </Modal>
  );
}

export function ThreadView({ threadId, proxy, onBack }: { threadId: string; proxy: string | null; onBack: () => void }) {
  const { userId, profile } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [forwardOf, setForwardOf] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: msgs = [], isLoading } = useQuery({
    queryKey: ['mail', 'thread', userId, threadId],
    enabled: !!userId,
    queryFn: () => fetchThreadMessages(userId!, threadId),
  });

  // Opening a thread marks its mail read.
  useEffect(() => {
    const unread = msgs.filter(m => m._kind === 'inbound' && !(m as InboundEmail).is_read);
    if (!unread.length) return;
    Promise.all(unread.map(m => markInboundRead(m.id, true))).then(() => {
      qc.invalidateQueries({ queryKey: ['unread-mail'] });
      qc.invalidateQueries({ queryKey: ['mail', 'list'] });
    });
  }, [msgs, qc]);

  const lastInbound = [...msgs].reverse().find(m => m._kind === 'inbound') as (InboundEmail & { _kind: 'inbound' }) | undefined;
  const subject = msgs[0]?.subject || '(no subject)';
  const starred = msgs.some(m => m.is_starred);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['mail'] }); };

  const toggleStar = async () => {
    await Promise.all(msgs.map(m => (m._kind === 'inbound' ? toggleStarInbound(m.id, !starred) : toggleStarSent(m.id, !starred))));
    refresh();
  };
  const archive = async () => {
    const archived = msgs.every(m => m.is_archived);
    await Promise.all(msgs.map(m => (m._kind === 'inbound' ? archiveInbound(m.id, !archived) : archiveSent(m.id, !archived))));
    toast(archived ? 'Moved to inbox' : 'Archived');
    refresh();
    if (!archived) onBack();
  };
  const remove = async () => {
    await Promise.all(msgs.map(m => (m._kind === 'inbound' ? deleteInboundEmail(m.id) : deleteSentEmail(m.id))));
    setConfirmDelete(false);
    toast('Deleted');
    refresh();
    onBack();
  };
  const sendReply = async () => {
    if (!reply.trim() || !proxy || !lastInbound || !userId) return;
    setSending(true);
    const ok = await sendEmailViaResend(proxy, lastInbound.from_email, `Re: ${subject.replace(/^(Re:\s*)+/i, '')}`, reply.trim(), userId, false, lastInbound.message_id || undefined, profile?.name);
    setSending(false);
    if (!ok) return toast('Your reply could not be sent', 'error');
    setReply('');
    toast('Reply sent');
    refresh();
  };

  return (
    <div className="reader">
      <div className="reader-bar">
        <button className="icon-btn mobile-only" onClick={onBack} aria-label="Back"><ArrowLeft /></button>
        <div className="grow" />
        <button className="icon-btn" onClick={toggleStar} aria-label={starred ? 'Unstar' : 'Star'}><Star fill={starred ? 'currentColor' : 'none'} /></button>
        <button className="icon-btn" onClick={archive} aria-label="Archive"><Archive /></button>
        <button className="icon-btn" onClick={() => setConfirmDelete(true)} aria-label="Delete"><Trash2 /></button>
      </div>
      <h2 className="t-heading reader-subject">{subject}</h2>
      {isLoading ? <SkeletonRows n={2} h={120} /> : (
        <div className="stack gap-12">
          {msgs.map(m => {
            const inbound = m._kind === 'inbound';
            const from = inbound ? ((m as InboundEmail).from_name || (m as InboundEmail).from_email) : 'You';
            return (
              <article key={m.id} className="mail-msg">
                <header className="row gap-12">
                  <Avatar name={from} />
                  <div className="grow">
                    <div className="t-callout" style={{ fontWeight: 600 }}>{from}</div>
                    <div className="t-caption muted ellipsis">{inbound ? (m as InboundEmail).from_email : `to ${(m as SentEmail).to_email}`}</div>
                  </div>
                  <time className="t-caption muted">{timeAgo(inbound ? (m as InboundEmail).received_at : (m as SentEmail).sent_at)}</time>
                  {inbound && pageSwitch('web_inbox_forward') && <button className="icon-btn" onClick={() => setForwardOf(m.id)} aria-label="Forward"><Forward /></button>}
                </header>
                <div style={{ marginTop: 14 }}>
                  <MailBody html={inbound ? (m as InboundEmail).body_html : null} text={m.body_text} />
                </div>
              </article>
            );
          })}
        </div>
      )}
      {lastInbound && pageSwitch('web_inbox_reply') && (
        <div className="reply-box">
          <textarea className="textarea" rows={4} placeholder={`Reply to ${lastInbound.from_name || lastInbound.from_email}`} value={reply} onChange={e => setReply(e.target.value)} />
          <div className="row between" style={{ marginTop: 10 }}>
            <span className="t-caption muted">Sent from {proxy}</span>
            <button className="btn" onClick={sendReply} disabled={sending || !reply.trim()}>{sending ? <span className="spinner" /> : <Reply />}Send reply</button>
          </div>
        </div>
      )}
      <ComposeModal open={!!forwardOf} onClose={() => setForwardOf(null)} from={proxy} defaults={forwardOf ? { forwardId: forwardOf } : undefined} />
      <ConfirmModal open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={remove} title="Delete this conversation?" body="It will be removed from your Iris inbox. This can’t be undone." confirmLabel="Delete" danger />
    </div>
  );
}

/** What a locked, still-empty mailbox shows behind the blur. */
const PLACEHOLDERS: Thread[] = [0, 1, 2, 3, 4].map(i => ({
  id: `locked-${i}`, count: 1, unread: false, starred: false,
  latest: { kind: 'inbound', data: { id: `locked-${i}`, from_name: 'Recruiting team', from_email: '', subject: 'About your application', body_text: 'Thanks for applying. We would like to talk about next steps.', received_at: '' } as InboundEmail },
}));

export default function Inbox() {
  const { userId, profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { threadId } = useParams();
  const [params] = useSearchParams();
  // ?thread= is how old Tracker links arrive.
  const linked = threadId ? decodeURIComponent(threadId) : params.get('thread');
  // Wait for the plan before showing mail, so paid users never flash the lock
  // and free users never flash the mail. A failed plan lookup leaves it open.
  const sub = useSubscription();
  const web = useWebPlan();
  const freeUser = useIsFreeUser();
  const planKnown = !sub.isLoading && !web.isLoading;
  const locked = planKnown && !!sub.data && freeUser;
  const openThread = planKnown && !locked ? linked : null;
  const [folder, setFolder] = useState<Folder>('inbox');
  const [stage, setStage] = useState<Stage | 'All'>('All');
  const [q, setQ] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);

  const { data: proxy = null } = useQuery({
    queryKey: ['proxy-email', userId],
    enabled: !!userId,
    staleTime: Infinity,
    queryFn: () => getOrCreateProxyEmail(userId!, profile?.name),
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['mail', 'list', userId, folder],
    enabled: !!userId,
    queryFn: async (): Promise<MailItem[]> => {
      if (folder === 'sent') return (await fetchSentEmails(userId!)).filter(m => !m.is_archived).map(d => ({ kind: 'sent', data: d }));
      if (folder === 'starred') {
        const s = await fetchStarredEmails(userId!);
        return [...s.inbound.map(d => ({ kind: 'inbound' as const, data: d })), ...s.sent.map(d => ({ kind: 'sent' as const, data: d }))];
      }
      const inbound = await fetchInboundEmails(userId!);
      return inbound.filter(m => (folder === 'archived' ? m.is_archived : !m.is_archived)).map(d => ({ kind: 'inbound', data: d }));
    },
  });

  const stages = useMemo(() => {
    const counts = new Map<Stage, number>();
    if (folder === 'inbox') for (const m of items) counts.set(stageOf(m), (counts.get(stageOf(m)) ?? 0) + 1);
    return STAGES.filter(t => t.always || counts.has(t.key)).map(t => ({ ...t, n: counts.get(t.key) ?? 0 }));
  }, [items, folder]);

  const threads = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const filtered = items.filter(m => {
      if (folder === 'inbox' && stage !== 'All' && stageOf(m) !== stage) return false;
      if (!ql) return true;
      const d = m.data as InboundEmail & SentEmail;
      return [d.subject, d.from_email, d.from_name, d.to_email, d.body_text].some(v => (v || '').toLowerCase().includes(ql));
    });
    return groupThreads(filtered);
  }, [items, folder, stage, q]);

  const copy = async () => { if (proxy) { await navigator.clipboard.writeText(proxy).catch(() => {}); toast('Address copied'); } };
  const go = (id: string | null) => navigate(id ? `/app/inbox/${encodeURIComponent(id)}` : '/app/inbox');

  // Locked mail stays on screen, blurred, and can't be focused or clicked.
  const shut = (el: HTMLElement | null) => { el?.toggleAttribute('inert', locked); };
  const loading = isLoading || !planKnown;
  const rows: Thread[] = locked && !threads.length ? PLACEHOLDERS : threads;

  return (
    <div className={`mail ${openThread ? 'has-thread' : ''} ${locked ? 'locked' : ''}`}>
      <h1 className="sr-only">Inbox</h1>
      <aside className="mail-folders">
        {pageSwitch('web_inbox_compose') && <button className="btn block" onClick={() => setComposeOpen(true)} disabled={!proxy || locked}><PenSquare />Compose</button>}
        <nav className="nav-group" style={pageSwitch('web_inbox_compose') ? { marginTop: 14 } : undefined}>
          {FOLDERS.map(({ key, label, icon: Icon }) => (
            <button key={key} className={`nav-item ${folder === key ? 'active' : ''}`} onClick={() => { setFolder(key); setStage('All'); go(null); }}><Icon />{label}</button>
          ))}
        </nav>
        <div className="proxy-card">
          <div className="t-overline muted">Your Iris address</div>
          <button className="proxy-addr" onClick={copy} title="Copy">{proxy ?? '…'}<Copy size={14} /></button>
          <p className="t-caption muted">Iris applies with this address, so recruiter replies land here.</p>
          <Link to="/app/settings/inbox" className="t-caption link" style={{ display: 'inline-flex', gap: 4, alignItems: 'center', marginTop: 6 }}><Settings2 size={13} />Forwarding</Link>
        </div>
        <ReplyRateUpsell className="inbox-reply-upsell" />
      </aside>

      <section className="mail-list" ref={shut}>
        <div className="mail-list-head">
          <div className="mobile-folders segmented">
            {FOLDERS.map(f => <button key={f.key} className={folder === f.key ? 'on' : ''} onClick={() => { setFolder(f.key); setStage('All'); }}>{f.label}</button>)}
          </div>
          <div className="input-wrap"><Search /><input className="input" placeholder="Search mail" value={q} onChange={e => setQ(e.target.value)} style={{ height: 38 }} /></div>
          {folder === 'inbox' && (
            <div className="cat-tabs" role="group" aria-label="Filter by stage">
              <button className={`chip ${stage === 'All' ? 'on' : ''}`} aria-pressed={stage === 'All'} onClick={() => setStage('All')}>All</button>
              {stages.map(t => <button key={t.key} className={`chip ${stage === t.key ? 'on' : ''}`} aria-pressed={stage === t.key} onClick={() => setStage(t.key)}>{t.label}<span className="num" style={{ opacity: 0.6 }}>{t.n}</span></button>)}
            </div>
          )}
          {stage === 'codes' && (
            <div className="otp-disclaimer">
              <ShieldCheck size={15} />
              <span>Iris automatically handles OTPs during applications — you don't need to do anything.</span>
            </div>
          )}
        </div>
        {loading ? <div style={{ padding: 12 }}><SkeletonList n={7} /></div> : rows.length === 0 ? (
          <Empty icon={MailOpen} title={q ? 'No matches' : folder === 'inbox' ? 'No mail yet' : `Nothing ${folder === 'sent' ? 'sent' : folder}`}
            body={folder === 'inbox' && !q ? 'Replies from companies you apply to arrive here.' : undefined} />
        ) : (
          <div className="threads">
            {rows.map(t => {
              const d = t.latest.data as InboundEmail & SentEmail;
              const senderName = who(t.latest);
              return (
                <button key={t.id} className={`thread ${t.unread ? 'unread' : ''} ${openThread === t.id ? 'active' : ''}`} onClick={() => go(t.id)}>
                  <div className="row gap-10">
                    <SenderAvatar name={senderName} email={(t.latest.data as InboundEmail).from_email} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        {t.unread && <span className="unread-dot" style={{ flexShrink: 0 }} />}
                        <span className="grow ellipsis t-callout who">{senderName}{t.count > 1 && <span className="muted"> · {t.count}</span>}</span>
                        {t.starred && <Star size={13} fill="currentColor" className="star" style={{ flexShrink: 0 }} />}
                        <time className="t-caption muted" style={{ flexShrink: 0 }}>{timeAgo(dateOf(t.latest))}</time>
                      </div>
                      <div className="t-callout ellipsis subj">{d.subject || '(no subject)'}</div>
                      <div className="t-caption muted ellipsis">{snippet(d.body_text)}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="mail-reader" ref={shut}>
        {locked ? (
          <div className="locked-preview" aria-hidden="true">
            <h2 className="t-heading">{(rows[0].latest.data as InboundEmail).subject}</h2>
            {[92, 78, 86, 60, 88, 72, 40, 81, 66].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}
          </div>
        ) : openThread ? <ThreadView key={openThread} threadId={openThread} proxy={proxy} onBack={() => go(null)} />
          : <div className="reader-empty"><Empty icon={InboxIcon} title="Select a conversation" body="Pick a message on the left to read it here." /></div>}
      </section>

      {locked && (
        <div className="mail-lock">
          <section className="mail-lock-card">
            <Lock aria-hidden="true" />
            <h2 className="t-heading">Upgrade to unlock recruiter emails</h2>
            <p className="t-callout soft">Interview invites, tasks and offers from recruiters land here. Upgrade to read them.</p>
            <Link to="/app/plans" className="btn">Upgrade</Link>
          </section>
        </div>
      )}

      <ComposeModal open={composeOpen} onClose={() => setComposeOpen(false)} from={proxy} />
    </div>
  );
}
