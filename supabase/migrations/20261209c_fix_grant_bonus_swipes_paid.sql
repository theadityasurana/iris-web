-- Bonus credits (referrals, social follows) wiped paid users' balances: grant_bonus_swipes
-- rebuilt applications_remaining from the free-swipe counter (daily_swipes_remaining + bonus),
-- which is unused (~0) on paid plans, so a Trial user's 30 credits became 5.
-- Paid users now get the bonus added to their real balance; free users are unchanged.
CREATE OR REPLACE FUNCTION public.grant_bonus_swipes(p_user uuid, p_count integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c_limit integer := rc_int('limits', 'free_swipes_per_cycle', 10);
  v_base integer;
  v_reset timestamptz;
  v_type text;
  v_new integer;
BEGIN
  SELECT COALESCE(daily_swipes_remaining, applications_remaining, c_limit), daily_swipes_reset_at, subscription_type
    INTO v_base, v_reset, v_type
    FROM profiles WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF v_type = 'premium' THEN
    UPDATE profiles
       SET applications_remaining = COALESCE(applications_remaining, 0) + p_count,
           updated_at = now()
     WHERE id = p_user
     RETURNING applications_remaining INTO v_new;
    RETURN v_new;
  END IF;

  IF v_reset IS NOT NULL AND v_reset <= now() THEN
    v_base := c_limit;
    v_reset := NULL;
  END IF;
  UPDATE profiles
     SET daily_swipes_remaining = v_base + p_count,
         applications_remaining = v_base + p_count,
         daily_swipes_reset_at = v_reset,
         updated_at = now()
   WHERE id = p_user;
  RETURN v_base + p_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.grant_bonus_swipes(uuid, integer) FROM PUBLIC, anon, authenticated;
