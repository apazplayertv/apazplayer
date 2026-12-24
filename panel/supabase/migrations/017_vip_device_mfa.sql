-- ============================================================================
-- ApazPlayer Panel — 2FA Google Authenticator optionnelle pour Membres VIP
-- (017_vip_device_mfa.sql)
-- Secret TOTP chiffré AES-256-GCM par appareil + réinitialisation admin.
-- ============================================================================

create table if not exists public.vip_device_mfa (
  device_id   uuid primary key references public.devices (id) on delete cascade,
  mac_address text not null unique,
  secret_enc  text not null,
  secret_iv   text not null,
  secret_tag  text not null,
  enabled     boolean not null default false,
  enabled_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_vip_device_mfa_enabled
  on public.vip_device_mfa (device_id)
  where enabled = true;

alter table public.vip_device_mfa enable row level security;
grant all on table public.vip_device_mfa to service_role;
