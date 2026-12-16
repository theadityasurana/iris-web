import { Link } from 'react-router-dom';
import { Moon } from 'lucide-react';
import type { SwipeCap } from '@web/lib/swipeCap';

/** Shown in place of the job deck once the daily limit is reached. */
export function LimitReached({ cap }: { cap: SwipeCap }) {
  return (
    <div className="limit-card" role="status">
      <div className="limit-orb"><Moon /></div>
      <h2 className="limit-title">{cap.title}</h2>
      <p className="limit-body">{cap.body}</p>
      <div className="limit-btns">
        <Link to="/app/applications" className="btn">See your applications</Link>
        <Link to="/app/saved" className="btn secondary">Saved jobs</Link>
      </div>
    </div>
  );
}

/** A slim version for the Home page, above the (dimmed) job tiles. */
export function LimitBanner({ cap }: { cap: SwipeCap }) {
  return (
    <div className="limit-banner" role="status">
      <div className="limit-banner-ic"><Moon /></div>
      <div className="limit-banner-tx"><b>{cap.title}</b><span>{cap.body}</span></div>
      <Link to="/app/applications" className="btn sm">See your applications</Link>
    </div>
  );
}
