-- ============================================================================
-- Migration 022 : Exclure l'offre "PS5 1 an offert" des KPIs de conversion payante
-- ============================================================================
-- Les consoles PS5 reçoivent automatiquement `status = 'active_1y'` avec
-- `license_activated_at IS NULL` au premier lancement (cf. handshake/route.ts).
-- Cette migration met à jour `rpc_admin_overview_kpis()` pour distinguer :
--   - `active_1y`    : total des licences 1 an actives (payantes + PS5 offertes)
--   - `paid_1y`      : licences 1 an réellement payées / activées manuellement
--   - `free_ps5_1y`  : consoles PS5 avec licence 1 an offerte automatiquement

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
  v_paid_1y integer := 0;
  v_free_ps5_1y integer := 0;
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
      (
        platform = 'ps5'
        and status = 'active_1y'
        and license_activated_at is null
        and license_expires_at is not null
        and license_expires_at > v_now
      ) as is_free_ps5_1y
    from public.devices
  )
  select
    count(*)::integer,
    count(*) filter (where eff_status = 'trial')::integer,
    count(*) filter (where eff_status = 'active_1y')::integer,
    count(*) filter (where eff_status = 'active_1y' and not is_free_ps5_1y)::integer,
    count(*) filter (where eff_status = 'active_1y' and is_free_ps5_1y)::integer,
    count(*) filter (where eff_status = 'active_lifetime')::integer,
    count(*) filter (where eff_status = 'expired')::integer,
    count(*) filter (where eff_status = 'banned')::integer
  into v_total, v_trial, v_1y, v_paid_1y, v_free_ps5_1y, v_lifetime, v_expired, v_banned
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
    'paid_1y', v_paid_1y,
    'free_ps5_1y', v_free_ps5_1y,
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
