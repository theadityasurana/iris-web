import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Trash2 } from 'lucide-react';
import { useAuth } from '@web/auth/AuthProvider';
import { useToast } from '@web/ui/Toast';
import { CompanyLogo, Empty, SkeletonRows } from '@web/ui/bits';
import { supabase } from '@/lib/supabase';
import { mapSupabaseJobToJob, unsaveJob } from '@/lib/jobs';
import { computeMatchScores } from '@/lib/match-scoring';
import { useCredits } from '@web/lib/webBilling';
import { STARTER_APPS, useIsFreeUser } from '@web/ui/QueueUpsell';

export default function SavedJobs() {
  const { userId, profile } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const freeUser = useIsFreeUser();
  const { left } = useCredits();
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ['saved-jobs', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase.from('saved_jobs').select('job_id').eq('user_id', userId!);
      const ids = (data ?? []).map(d => d.job_id);
      if (!ids.length) return [];
      const { data: rows } = await supabase.from('jobs').select('*').in('id', ids);
      return computeMatchScores(profile, (rows ?? []).map(mapSupabaseJobToJob));
    },
  });

  const remove = async (jobId: string) => {
    await unsaveJob(userId!, jobId);
    qc.invalidateQueries({ queryKey: ['saved-jobs', userId] });
    toast('Removed from saved');
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="t-title">Saved jobs</h1>
          <p className="t-body muted">Jobs you saved from the feed. Open one to apply.</p>
        </div>
      </div>
      {freeUser && jobs.length > left && (
        <div className="banner" style={{ marginBottom: 16 }}><span className="grow"><b>{jobs.length} saved jobs, {left} free {left === 1 ? 'application' : 'applications'} left.</b> {jobs.length <= STARTER_APPS ? 'Starter covers all of them.' : `Starter sends ${STARTER_APPS} a month.`}</span><Link to="/app/plans" className="btn sm">See plans</Link></div>
      )}
      {isLoading ? <SkeletonRows /> : jobs.length === 0 ? (
        <Empty icon={Bookmark} title="Nothing saved yet" body="Save a job from the feed with the bookmark button or the up arrow key." action={<Link to="/app/jobs" className="btn">Browse jobs</Link>} />
      ) : (
        <div className="list lined card">
          {jobs.map(j => (
            <div key={j.id} className="list-row">
              <Link to={`/app/jobs/${j.id}`} className="row gap-14 grow" style={{ gap: 14 }}>
                <CompanyLogo name={j.companyName} url={j.companyLogo} />
                <div className="grow">
                  <div className="t-sub ellipsis">{j.jobTitle}</div>
                  <div className="t-callout muted ellipsis">{j.companyName} · {j.location}</div>
                </div>
              </Link>
              <button className="icon-btn" onClick={() => remove(j.id)} aria-label="Remove"><Trash2 /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
