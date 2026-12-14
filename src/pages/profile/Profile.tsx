import { useRef, useState, type ChangeEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Camera, ExternalLink, Eye, FileText, Pencil } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useToast } from '@web/ui/Toast';
import { Avatar, formatDate } from '@web/ui/bits';
import { AccountPanels, ApplyPanel, PlanPanels } from './AccountPanels';
import { Panel, Row, Tags } from './parts';
import '@web/styles/profile.css';

/** The tab is in the address (#plan etc.), so links and the back button land in the right place. */
const TABS = [
  { id: 'chasing', label: 'Preferences' },
  { id: 'gave', label: 'Background' },
  { id: 'answers', label: 'Applying' },
  { id: 'billing', label: 'Plan' },
  { id: 'account', label: 'Account' },
];

const span = (start?: string | null, end?: string | null, current?: boolean | null) => (start || end) ? `${start ?? ''} – ${current ? 'present' : end ?? ''}` : '';

export default function Profile() {
  const { profile, profileRow, email, uploadAvatar } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const tab = TABS.find(t => `#${t.id}` === hash)?.id ?? TABS[0].id;

  if (!profile) return null;
  const onAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    const ok = await uploadAvatar(f);
    setUploading(false);
    toast(ok ? 'Photo updated' : 'Upload failed', ok ? 'ok' : 'error');
  };
  const completion = profile.profileCompletion ?? 0;
  const joined = formatDate(profileRow?.created_at, { month: 'long', year: 'numeric' });
  const edit = (section: string) => `/app/profile/edit/${section}`;

  return (
    <div className="page wide">
      <div className="pf">
        <section className="pf-head">
          <div className="p-avatar">
            <Avatar src={profile.avatar} name={profile.name} size="lg" />
            <button className="avatar-edit-btn" onClick={() => file.current?.click()} disabled={uploading} aria-label="Change photo">{uploading ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <Camera size={13} />}</button>
            <input ref={file} type="file" accept="image/*" hidden onChange={onAvatar} />
          </div>
          <div className="grow">
            <h1>{profile.name}</h1>
            <p>{[email, profile.phone].filter(Boolean).join(' · ')}</p>
            <div className="pf-meter"><i><b style={{ width: `${completion}%` }} /></i>{completion}% complete{joined && ` · Joined ${joined}`}</div>
          </div>
          <div className="pf-actions">
            <Link to={edit('basic-info')} className="btn sm"><Pencil />Edit</Link>
            <Link to="/app/profile/preview" className="btn outline sm"><Eye />Preview</Link>
          </div>
        </section>

        <div className="pf-tabs" role="tablist" aria-label="Profile sections">
          {TABS.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => navigate({ hash: t.id }, { replace: true })}>{t.label}</button>)}
        </div>

        {tab === 'chasing' && (
          <>
            <Panel title="What you’re looking for" sub="This is what jobs are matched against.">
              <Row label="Titles" edit={edit('desiredroles')}><Tags items={profile.desiredRoles} /></Row>
              <Row label="Locations" edit={edit('preferredcities')}><Tags items={[...new Set([profile.location, ...(profile.preferredCities ?? [])])]} /></Row>
              <Row label="Work mode" edit={edit('workmodeprefs')}><Tags items={profile.workModePreferences} /></Row>
              <Row label="Job type" edit={edit('jobtypeprefs')}><Tags items={profile.jobPreferences} /></Row>
            </Panel>
            <Panel title="How we match" sub="97%+ best match · 93–96% top pick · 91–92% strong fit · below 91% worth applying">
              <div className="pf-body">
                <div className="pf-match">
                  <div><b>Title</b><span>How close the role is to your targets</span></div>
                  <div><b>Skills</b><span>How many the role asks for</span></div>
                  <div><b>Location</b><span>Whether it’s where you want to work</span></div>
                  <div><b>Experience</b><span>Whether your years fit the band</span></div>
                </div>
              </div>
            </Panel>
          </>
        )}

        {tab === 'gave' && (
          <>
            <Panel title="Resume and summary" action={<Link to="/app/resumes" className="pf-edit"><FileText size={13} />Manage resumes</Link>}>
              <Row label="Default resume">
                {profile.resumeUrl
                  ? <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="row gap-8 link">View your resume<ExternalLink size={13} /></a>
                  : <em>No resume yet</em>}
              </Row>
              <Row label="Summary" edit={edit('bio')}>{profile.bio || <em>A short blurb about you</em>}</Row>
            </Panel>

            <Panel title="Work experience" edit={edit('experience')}>
              {!profile.experience?.length && <p className="pf-entry pf-empty">No experience added yet.</p>}
              {profile.experience?.map((e, i) => (
                <article key={e.id ?? i} className="pf-entry">
                  <h3>{e.title} <span>· {e.company}</span></h3>
                  <p className="meta">{[e.employmentType, e.jobLocation, span(e.startDate, e.endDate, e.isCurrent)].filter(Boolean).join(' · ')}</p>
                  {e.description && <p className="prose">{e.description}</p>}
                </article>
              ))}
            </Panel>

            <Panel title="Education" edit={edit('education')}>
              {!profile.education?.length && <p className="pf-entry pf-empty">No education added yet.</p>}
              {profile.education?.map((e, i) => (
                <article key={e.id ?? i} className="pf-entry">
                  <h3>{e.degree}{e.field && <span>, {e.field}</span>}</h3>
                  <p>{e.institution}</p>
                  {(e.startDate || e.endDate) && <p className="meta">{span(e.startDate, e.endDate)}</p>}
                </article>
              ))}
            </Panel>

            <Panel title="Projects" edit={edit('projects')}>
              {!profile.projects?.length && <p className="pf-entry pf-empty">No projects added yet.</p>}
              {profile.projects?.map((p, i) => (
                <article key={p.id ?? i} className="pf-entry">
                  <h3>{p.title}</h3>
                  {p.organization && <p className="meta">{p.organization}{p.date ? ` · ${p.date}` : ''}</p>}
                  {p.bullets?.length > 0 && <ul>{p.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>}
                </article>
              ))}
            </Panel>

            <Panel title="Skills" sub="Highlighted skills are the ones recruiters see first." edit={edit('topskills')}>
              <div className="pf-body"><Tags items={profile.skills} top={profile.topSkills} /></div>
            </Panel>

            <div className="pf-pair">
              <Panel title="Certifications" edit={edit('certifications')}>
                {!profile.certifications?.length && <p className="pf-entry pf-empty">None added yet.</p>}
                {profile.certifications?.map((c, i) => <article key={c.id ?? i} className="pf-entry"><h3>{c.name}{c.issuingOrganization && <span> · {c.issuingOrganization}</span>}</h3></article>)}
              </Panel>
              <Panel title="Achievements" edit={edit('achievements')}>
                {!profile.achievements?.length && <p className="pf-entry pf-empty">None added yet.</p>}
                {profile.achievements?.map((a, i) => <article key={a.id ?? i} className="pf-entry"><h3>{a.title}{a.issuer && <span> · {a.issuer}</span>}</h3></article>)}
              </Panel>
            </div>

            <Panel title="Links" edit={edit('contact')}>
              <Row label="LinkedIn">{profile.linkedinUrl || <em>Not set</em>}</Row>
              <Row label="GitHub">{profile.githubUrl || <em>Not set</em>}</Row>
            </Panel>
          </>
        )}

        {tab === 'answers' && <ApplyPanel />}
        {tab === 'billing' && <PlanPanels />}
        {tab === 'account' && <AccountPanels />}
      </div>
    </div>
  );
}
