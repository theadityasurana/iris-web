/**
 * Daily application limit. The numbers live in the NextQuark dashboard
 * (site_switches.swipe_cap); the database counts and decides. This file only asks.
 * If the database cannot be reached, the limit is treated as off, so a hiccup never blocks anyone.
 */
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@web/auth/AuthProvider';

export interface SwipeCap { enabled: boolean; locked: boolean; title: string; body: string }

const OPEN: SwipeCap = { enabled: false, locked: false, title: '', body: '' };
export const swipeCapKey = (userId: string | null | undefined) => ['swipe-cap', userId ?? 'anon'];

async function fetchStatus(): Promise<SwipeCap> {
  const { data, error } = await supabase.rpc('swipe_cap_status');
  return error || !data ? OPEN : (data as SwipeCap);
}

/** Is this person on a break right now? Re-checked while locked so the page reopens by itself. */
export function useSwipeCap(): SwipeCap {
  const { userId } = useAuth();
  const q = useQuery({
    queryKey: swipeCapKey(userId),
    enabled: !!userId,
    queryFn: fetchStatus,
    staleTime: 60_000,
    refetchInterval: (query) => (query.state.data?.locked ? 120_000 : false),
  });
  return q.data ?? OPEN;
}

/** Count one action. Returns the new status, and stores it so every screen updates at once. */
export async function recordSwipe(qc: QueryClient, userId: string | null | undefined, kind: 'apply' | 'skip' | 'save'): Promise<SwipeCap> {
  try {
    const { data, error } = await supabase.rpc('record_swipe', { p_kind: kind });
    if (error || !data) return OPEN;
    qc.setQueryData(swipeCapKey(userId), data as SwipeCap);
    return data as SwipeCap;
  } catch {
    return OPEN;
  }
}
