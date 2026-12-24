-- ============================================================================
-- ApazPlayer Panel — VIP Lucky Wheel Spins (010_vip_wheel_spins.sql)
-- 1 spin per normalized MAC address, 100% server-side prize resolution.
-- ============================================================================

create table if not exists public.vip_wheel_spins (
  id             uuid primary key default gen_random_uuid(),
  device_id      uuid references public.devices (id) on delete set null,
  mac_address    text not null unique,
  member_code    text not null default '',
  prize_key      text not null check (
    prize_key in (
      'lose',
      'license_1y',
      'license_lifetime',
      'activation_android_windows',
      'bouquet_1m'
    )
  ),
  prize_label    text not null default '',
  voucher_code   text,
  auto_activated boolean not null default false,
  ticket_code    text,
  ip_address     text,
  created_at     timestamptz not null default now()
);

create index if not exists idx_vip_wheel_spins_created
  on public.vip_wheel_spins (created_at desc);

create index if not exists idx_vip_wheel_spins_device
  on public.vip_wheel_spins (device_id)
  where device_id is not null;

alter table public.vip_wheel_spins enable row level security;

grant all on table public.vip_wheel_spins to service_role;
