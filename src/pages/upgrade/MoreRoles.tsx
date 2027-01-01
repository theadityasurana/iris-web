import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { JobSummary, personalSearch, TINTS, toCard } from '../browse/jobCards';
import { applyVisaFit } from '../jobs/visaFit';

export function MoreRoles({ onUpgrade }: { onUpgrade: () => void }) {
  const { profile, userId, swipedJobIds } = useAuth();
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const { data: cards } = useQuery({
    queryKey: ['upgrade-roles', userId, profile?.desiredRoles, profile?.experienceLevel, swipedJobIds],
    enabled: !!userId && !!profile?.desiredRoles?.length,
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      if (!profile) return [];
      const { home, run } = personalSearch(profile, swipedJobIds);
      const seen = new Set(swipedJobIds);
      const read = async (world: boolean) => {
        const batch = await run(world, 0);
        if (batch.failure || batch.degraded) throw new Error('Matches unavailable');
        return applyVisaFit(batch.jobs, profile).filter(job => {
          if (seen.has(job.id)) return false;
          seen.add(job.id);
          return true;
        }).slice(0, 8).map(toCard);
      };
      const local = await read(!home.length);
      return local.length || !home.length ? local : read(true);
    },
  });

  useEffect(() => {
    const row = track.current;
    if (!row) return;
    const update = () => {
      const start = row.scrollLeft < 1;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
      setEdges(old => old.start === start && old.end === end ? old : { start, end });
    };
    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', update);
    };
  }, [cards]);

  if (!cards?.length) return null;
  function move(direction: number) {
    const row = track.current;
    if (!row || row.children.length < 2) return;
    row.scrollBy({ left: direction * (row.children[1].getBoundingClientRect().left - row.children[0].getBoundingClientRect().left) });
  }
  return (
    <section className="oc-roles" aria-labelledby="oc-roles-title">
      <div className="oc-roles-head">
        <div>
          <h2 id="oc-roles-title">More jobs for <em>you</em></h2>
          <p>Upgrade to keep applying to roles that match your preferences.</p>
        </div>
        {!(edges.start && edges.end) && cards.length > 1 && <div className="oc-controls">
          <button type="button" aria-label="Previous job" disabled={edges.start} onClick={() => move(-1)}><ArrowLeft size={19} /></button>
          <button type="button" aria-label="Next job" disabled={edges.end} onClick={() => move(1)}><ArrowRight size={19} /></button>
        </div>}
      </div>
      <div className="oc-track" ref={track}>
        {cards.map((job, i) => (
          <article className={`bj-card ${TINTS[i % TINTS.length]}`} key={job.id}>
            <Link to={`/app/jobs/${encodeURIComponent(job.id)}`}><JobSummary job={job} /></Link>
            <div className="bj-foot">
              <button type="button" className="btn sm bj-apply" onClick={onUpgrade}><Lock size={14} />Upgrade to apply</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
