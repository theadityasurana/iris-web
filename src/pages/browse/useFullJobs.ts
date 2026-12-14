/** Full details for the handful of jobs on screen: the home cards show as much as the job feed does. */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { mapSupabaseJobToJob } from '@/lib/jobs';
import type { Job } from '@/types';

async function fetchFull(ids: string[]): Promise<Map<string, Job>> {
  const { data, error } = await supabase.from('jobs').select('*').in('id', ids);
  if (error) throw error;
  const rows = (data ?? []) as any[];
  const names = [...new Set(rows.map(r => r.company_name).filter(Boolean))];
  const { data: companies } = names.length
    ? await supabase.from('companies').select('name, industry, size, company_type, description, website').in('name', names)
    : { data: [] };
  const byName = new Map((companies ?? []).map((c: any) => [String(c.name).toLowerCase(), c]));
  return new Map(rows.map(row => {
    const job = mapSupabaseJobToJob(row);
    const c: any = byName.get(String(row.company_name ?? '').toLowerCase());
    if (c) {
      if (c.industry) job.industry = c.industry;
      if (c.size) job.companySize = c.size;
      if (c.company_type) job.companyType = c.company_type;
      if (c.description) job.companyDescription = c.description;
      if (c.website) job.companyWebsite = c.website;
    }
    return [job.id, job];
  }));
}

export function useFullJobs(ids: string[]) {
  return useQuery({
    queryKey: ['home-jobs-full', ids.join(',')],
    queryFn: () => fetchFull(ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    retry: 1,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
}
