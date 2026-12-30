-- 039_perf_indexes_and_timeouts.sql
-- Safe performance hardening after Nano -> Micro upgrade:
-- 1. Drop duplicate index on public.devices(last_seen_at DESC)
--    (keeps idx_devices_last_seen_at, drops identical idx_devices_last_seen_at_desc)
-- 2. Add partial index for open VIP-/BON- support tickets queried by /api/admin/overview
-- 3. Set idle_in_transaction_session_timeout = '15s' on authenticator role
--    so stalled PostgREST transactions cannot pin RAM/connections indefinitely
-- 4. Add service_role cleanup helper for vip_analytics_events (90-day retention)

DROP INDEX IF EXISTS public.idx_devices_last_seen_at_desc;

CREATE INDEX IF NOT EXISTS idx_support_tickets_vip_bon_open
  ON public.support_tickets (updated_at DESC)
  WHERE status <> 'resolved' AND (ticket_code LIKE 'VIP-%' OR ticket_code LIKE 'BON-%');

ALTER ROLE authenticator SET idle_in_transaction_session_timeout = '15s';

CREATE OR REPLACE FUNCTION public.cleanup_old_vip_analytics_events(p_retention_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := GREATEST(COALESCE(p_retention_days, 90), 30);
  v_deleted integer := 0;
BEGIN
  DELETE FROM public.vip_analytics_events
  WHERE created_at < now() - make_interval(days => v_days);
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_old_vip_analytics_events(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_old_vip_analytics_events(integer) TO service_role;
