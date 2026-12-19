/**
 * Promo banner on the Plans page. Wording and the on/off switch live in the NextQuark
 * dashboard (site_switches.plans_banner); the database function only returns it while it is on.
 * Any failure means "no banner", so the Plans page never depends on it.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface PlansBanner {
  theme: 'doom' | 'violet' | 'light';
  eyebrow: string; title: string; body: string; code: string; cta_text: string; cta_url: string;
}

export function usePlansBanner(): PlansBanner | null {
  const q = useQuery({
    queryKey: ['plans-banner'],
    staleTime: 60_000,
    queryFn: async (): Promise<PlansBanner | null> => {
      const { data, error } = await supabase.rpc('plans_banner');
      if (error || !data) return null;
      const b = data as PlansBanner;
      return b.title || b.body ? b : null;
    },
  });
  return q.data ?? null;
}
