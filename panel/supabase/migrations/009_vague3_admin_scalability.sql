-- ============================================================================
-- Migration 009 : Vague 3 — Scalabilité KPI Super-Admin & Index Support
-- ============================================================================

-- 1. Index sur support_tickets(mac_address) pour accélérer les recherches /vip et Admin
create index if not exists idx_support_tickets_mac
  on public.support_tickets (mac_address);

-- 2. RPC d'agrégats exacts Super-Admin (ne plafonne jamais à 300 appareils ou 200 paiements)
create or replace function public.rpc_admin_overview_kpis()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_total integer := 0;
  v_trial integer := 0;
  v_1y integer := 0;
  v_lifetime integer := 0;
  v_expired integer := 0;
  v_banned integer := 0;
  v_by_platform jsonb := '{}'::jsonb;
  v_b2c_cents bigint := 0;
  v_b2b_cents bigint := 0;
begin
  with classified as (
    select
      case
        when status = 'banned' then 'banned'
        when status = 'active_lifetime' then 'active_lifetime'
        when status = 'active_1y' and license_expires_at is not null and license_expires_at > v_now then 'active_1y'
        when status = 'trial' and trial_ends_at > v_now then 'trial'
        else 'expired'
      end as eff_status,
      case
        when coalesce(app_version, '') ~* 'vega' then 'vega_os'
        else coalesce(platform, 'unknown')
      end as plat_key
    from public.devices
  )
  select
    count(*)::integer,
    count(*) filter (where eff_status = 'trial')::integer,
    count(*) filter (where eff_status = 'active_1y')::integer,
    count(*) filter (where eff_status = 'active_lifetime')::integer,
    count(*) filter (where eff_status = 'expired')::integer,
    count(*) filter (where eff_status = 'banned')::integer
  into v_total, v_trial, v_1y, v_lifetime, v_expired, v_banned
  from classified;

  with plat_counts as (
    select
      case
        when coalesce(app_version, '') ~* 'vega' then 'vega_os'
        else coalesce(platform, 'unknown')
      end as plat_key,
      count(*)::integer as cnt
    from public.devices
    group by 1
  )
  select coalesce(jsonb_object_agg(plat_key, cnt), '{}'::jsonb)
  into v_by_platform
  from plat_counts;

  select
    coalesce(sum(amount_cents) filter (where kind <> 'b2b_credits'), 0)::bigint,
    coalesce(sum(amount_cents) filter (where kind = 'b2b_credits'), 0)::bigint
  into v_b2c_cents, v_b2b_cents
  from public.payments
  where status = 'completed';

  return jsonb_build_object(
    'total_devices', v_total,
    'trial_devices', v_trial,
    'active_1y', v_1y,
    'active_lifetime', v_lifetime,
    'expired_devices', v_expired,
    'banned_devices', v_banned,
    'by_platform', v_by_platform,
    'b2c_revenue_cents', v_b2c_cents,
    'b2b_revenue_cents', v_b2b_cents,
    'total_revenue_cents', v_b2c_cents + v_b2b_cents
  );
end;
$$;

revoke all on function public.rpc_admin_overview_kpis() from public, anon, authenticated;
