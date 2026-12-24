-- ============================================================================
-- Migration 028 : Comptes ApazPlayer & synchronisation multi-appareils (V1)
-- ============================================================================
-- Migration 100% additive : AUCUNE modification sur les tables existantes
-- (devices, device_playlists, etc.).
-- - Un appareil non lié continue exactement comme avant sur device_playlists.
-- - Un appareil lié avec sync_enabled = true reçoit les playlists du compte
--   partagé (chiffrées AES-256) via la route existante /api/v1/device/playlists.
-- - Accès strictement réservé à service_role (RLS activé + REVOKE complet).
-- ============================================================================

create table if not exists public.apaz_accounts (
  id uuid primary key default gen_random_uuid(),
  primary_device_id uuid not null references public.devices(id) on delete cascade,
  label text not null default 'Mon compte',
  playlists_version integer not null default 1 check (playlists_version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_apaz_accounts_primary_device
  on public.apaz_accounts (primary_device_id);

create table if not exists public.account_devices (
  account_id uuid not null references public.apaz_accounts(id) on delete cascade,
  device_id uuid not null unique references public.devices(id) on delete cascade,
  label text not null default '',
  sync_enabled boolean not null default true,
  linked_at timestamptz not null default now(),
  primary key (account_id, device_id)
);

create index if not exists idx_account_devices_account
  on public.account_devices (account_id);

create table if not exists public.account_playlists (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.apaz_accounts(id) on delete cascade,
  name text not null,
  payload_enc text not null,
  payload_iv text not null,
  payload_tag text not null,
  sort_order integer not null default 0,
  pin_hash text,
  is_locked_by_reseller boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_account_playlists_account_active
  on public.account_playlists (account_id, sort_order, created_at)
  where deleted_at is null;

-- Sécurité stricte : service_role uniquement (aucun accès client direct)
alter table public.apaz_accounts enable row level security;
revoke all on public.apaz_accounts from public, anon, authenticated;
grant all on public.apaz_accounts to service_role;

alter table public.account_devices enable row level security;
revoke all on public.account_devices from public, anon, authenticated;
grant all on public.account_devices to service_role;

alter table public.account_playlists enable row level security;
revoke all on public.account_playlists from public, anon, authenticated;
grant all on public.account_playlists to service_role;
