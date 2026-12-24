-- ============================================================================
-- ApazPlayer Panel — VIP Lucky Wheel Weekly Cooldown (011_vip_wheel_weekly.sql)
-- Allow 1 spin every 7 days per MAC address (replaces one-time unique index).
-- ============================================================================

alter table public.vip_wheel_spins
  drop constraint if exists vip_wheel_spins_mac_address_key;

create index if not exists idx_vip_wheel_spins_mac_created
  on public.vip_wheel_spins (mac_address, created_at desc);
