import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';

// Sample roles at made-up companies, to show how an application goes.
const JOBS = [
  { role: 'Product Designer', company: 'Northwind', place: 'Bengaluru · Hybrid' },
  { role: 'Software Engineer', company: 'Lumen Labs', place: 'Remote' },
  { role: 'Marketing Analyst', company: 'Harbor & Co', place: 'Mumbai · On-site' },
];
const STEPS = ['Résumé attached', 'Contact details filled', 'Screening questions answered', 'Submitted on the company’s site'];

const at = (s: number) => ({ '--s': `${s}s` }) as CSSProperties;

/** Desktop sign-in panel: job cards that fill themselves in, then swipe right. CSS animation only. */
export function AuthShowcase() {
  return (
    <div className="au-stage">
      {JOBS.map((job, i) => (
        <div key={job.company} className="au-card" style={{ '--d': `${i * 5}s` } as CSSProperties}>
          <div className="au-head">
            <span className="au-logo">{job.company.charAt(0)}</span>
            <div><b>{job.role}</b><small>{job.company} · {job.place}</small></div>
          </div>
          <ul>
            {STEPS.map((step, n) => (
              <li key={step}><span className="au-dot"><Check className="au-tick" style={at(0.9 + n * 0.65)} /></span>{step}</li>
            ))}
          </ul>
          <div className="au-sent" style={at(3.6)}>Application sent</div>
        </div>
      ))}
    </div>
  );
}
