-- ============================================================================
-- Migration 018 : Scalabilité Haute Capacité (10 000+ appareils, Free-tier friendly)
-- 1. Colonne `member_code` indexée sur `devices` (supprime les scans complets VIP)
-- 2. Index de pagination pour Super-Admin (`last_seen_at`) et Revendeurs
-- 3. RPC `rpc_reseller_overview_stats` pour des stats revendeur exactes sans plafond 200
-- ============================================================================

-- 1. Colonne member_code (ex: APZ-7K4M9P) sur public.devices
alter table public.devices
  add column if not exists member_code text;

create index if not exists idx_devices_member_code
  on public.devices (member_code)
  where member_code is not null;

-- 2. Index de tri / pagination haute performance
create index if not exists idx_devices_last_seen_at
  on public.devices (last_seen_at desc);

create index if not exists idx_devices_reseller_updated
  on public.devices (managed_by_reseller_id, updated_at desc)
  where managed_by_reseller_id is not null;

-- 3. RPC d'agrégats exacts par revendeur (ne plafonne jamais à 200 appareils)
create or replace function public.rpc_reseller_overview_stats(p_reseller_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_total integer := 0;
  v_active integer := 0;
  v_expiring_soon integer := 0;
  v_expired integer := 0;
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
      license_expires_at
    from public.devices
    where managed_by_reseller_id = p_reseller_id
  )
  select
    count(*)::integer,
    count(*) filter (where eff_status in ('active_1y', 'active_lifetime'))::integer,
    count(*) filter (
      where eff_status = 'active_1y'
        and license_expires_at is not null
        and license_expires_at <= v_now + interval '15 days'
    )::integer,
    count(*) filter (where eff_status = 'expired')::integer
  into v_total, v_active, v_expiring_soon, v_expired
  from classified;

  return jsonb_build_object(
    'total_devices', v_total,
    'active_devices', v_active,
    'expiring_soon', v_expiring_soon,
    'expired_devices', v_expired
  );
end;
$$;

revoke all on function public.rpc_reseller_overview_stats(uuid) from public, anon, authenticated;
grant execute on function public.rpc_reseller_overview_stats(uuid) to service_role;
