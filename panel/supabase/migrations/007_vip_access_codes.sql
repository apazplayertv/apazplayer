-- ============================================================================
-- ApazPlayer Panel — Per-Client VIP Access Codes (007_vip_access_codes.sql)
-- ============================================================================

create table if not exists public.vip_access_codes (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  label        text not null default '',
  max_uses     integer check (max_uses is null or max_uses > 0),
  uses_count   integer not null default 0 check (uses_count >= 0),
  expires_at   timestamptz,
  revoked      boolean not null default false,
  last_used_at timestamptz,
  created_by   uuid,
  created_at   timestamptz not null default now()
);

create index if not exists idx_vip_access_codes_created
  on public.vip_access_codes (created_at desc);

alter table public.vip_access_codes enable row level security;

grant all on table public.vip_access_codes to service_role;
