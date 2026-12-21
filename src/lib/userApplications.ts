/**
 * Website applications listing. The shared fetchUserApplications helper asks
 * for every row in one request, and PostgREST returns at most 1000, so a heavy
 * queue showed a capped count. This pages the full queue.
 */
import { isNetworkError } from '@/lib/offline';
import { supabase } from '@/lib/supabase';
import {
  chunkList,
  collectPages,
  enrichApplications,
} from '@web/lib/applicationList';

const COMPANY_CHUNK = 200;

const LIST_COLS = [
  'id', 'user_id', 'created_at', 'applied_at', 'status', 'applied_by',
  'job_id', 'job_title', 'job_url', 'company_name', 'location',
  'verification_otp', 'otp_received_at', 'resume_url', 'progress_timestamps',
].join(', ');

async function fetchCompanyRows(names: string[]) {
  const companies: { name?: string | null; logo_url?: string | null; website?: string | null }[] = [];
  for (const chunk of chunkList(names, COMPANY_CHUNK)) {
    const { data, error } = await supabase
      .from('companies')
      .select('name, logo_url, website')
      .in('name', chunk);
    if (error) {
      if (isNetworkError(error)) throw error;
      continue;
    }
    companies.push(...(data ?? []));
  }
  return companies;
}

/** Every application for this user, newest first, with company logos attached. */
export async function fetchAllUserApplications(userId: string): Promise<any[]> {
  const applications = await collectPages<Record<string, any>>(async (from, to) => {
    const { data, error } = await supabase
      .from('live_application_queue')
      .select(LIST_COLS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to);
    if (error) throw error;
    return data ?? [];
  });
  if (applications.length === 0) return [];
  const companyNames = [...new Set(applications.map((app) => app.company_name).filter(Boolean))] as string[];
  const companies = await fetchCompanyRows(companyNames);
  return enrichApplications(applications, companies);
}
