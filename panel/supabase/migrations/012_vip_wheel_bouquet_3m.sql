-- ============================================================================
-- ApazPlayer Panel — VIP Lucky Wheel Daily + Bouquet 3M (012_vip_wheel_bouquet_3m.sql)
-- Adds 'bouquet_3m' prize_key and monthly cap index.
-- ============================================================================

alter table public.vip_wheel_spins
  drop constraint if exists vip_wheel_spins_prize_key_check;

alter table public.vip_wheel_spins
  add constraint vip_wheel_spins_prize_key_check
  check (
    prize_key in (
      'lose',
      'license_1y',
      'license_lifetime',
      'activation_android_windows',
      'bouquet_1m',
      'bouquet_3m'
    )
  );

create index if not exists idx_vip_wheel_spins_prize_created
  on public.vip_wheel_spins (prize_key, created_at desc);
