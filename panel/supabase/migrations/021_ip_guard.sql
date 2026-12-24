-- ============================================================================
-- ApazPlayer Panel — Cyber-Security & IP Guard (021)
-- Classification IP (ipapi.is), règles automatiques, cache persistant
-- multi-instances et journal d'événements pour le Dashboard Super-Admin.
-- ============================================================================

create table if not exists public.ip_guard_settings (
  id                    smallint primary key default 1 check (id = 1),
  enabled               boolean not null default true,
  mode                  text not null default 'block' check (mode in ('block', 'log')),
  block_bogon           boolean not null default true,
  block_datacenter      boolean not null default true,
  block_proxy           boolean not null default true,
  block_tor             boolean not null default true,
  block_vpn             boolean not null default true,
  block_abuser          boolean not null default true,
  block_crawler         boolean not null default true,
  block_government      boolean not null default true,
  block_business        boolean not null default false,
  block_education       boolean not null default false,
  allowed_countries     text[] not null default '{}',
  fail_open             boolean not null default true,
  protect_handshake     boolean not null default false,
  cache_ttl_hours       integer not null default 24 check (cache_ttl_hours between 1 and 720),
  rate_limit_max        integer not null default 60 check (rate_limit_max between 5 and 1000),
  rate_limit_window_sec integer not null default 60 check (rate_limit_window_sec between 10 and 3600),
  updated_at            timestamptz not null default now()
);

insert into public.ip_guard_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.ip_guard_rules (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('allow_ip', 'block_ip', 'block_asn')),
  value      text not null,
  note       text not null default '',
  created_by text,
  created_at timestamptz not null default now(),
  unique (kind, value)
);

create index if not exists idx_ip_guard_rules_kind
  on public.ip_guard_rules (kind, created_at desc);

create table if not exists public.ip_guard_cache (
  ip            text primary key,
  country_code  text,
  city          text,
  asn           bigint,
  asn_type      text,
  company_name  text,
  company_type  text,
  is_mobile     boolean not null default false,
  is_datacenter boolean not null default false,
  is_vpn        boolean not null default false,
  is_proxy      boolean not null default false,
  is_tor        boolean not null default false,
  is_abuser     boolean not null default false,
  is_crawler    boolean not null default false,
  is_bogon      boolean not null default false,
  network_type  text not null default 'unknown',
  risk_score    integer not null default 0,
  raw           jsonb not null default '{}'::jsonb,
  fetched_at    timestamptz not null default now(),
  expires_at    timestamptz not null
);

create index if not exists idx_ip_guard_cache_expires
  on public.ip_guard_cache (expires_at);

create table if not exists public.ip_guard_events (
  id           uuid primary key default gen_random_uuid(),
  ip           text not null,
  action       text not null check (action in ('allow', 'block', 'would_block', 'rate_limited')),
  reason       text not null default '',
  risk_score   integer not null default 0,
  flags        text[] not null default '{}',
  network_type text not null default 'unknown',
  country_code text,
  city         text,
  asn          bigint,
  org          text,
  method       text not null default 'GET',
  path         text not null default '/',
  user_agent   text,
  source       text not null default 'api',
  created_at   timestamptz not null default now()
);

create index if not exists idx_ip_guard_events_created
  on public.ip_guard_events (created_at desc);

create index if not exists idx_ip_guard_events_action_created
  on public.ip_guard_events (action, created_at desc);

create index if not exists idx_ip_guard_events_ip_created
  on public.ip_guard_events (ip, created_at desc);

-- Sécurité : accès strictement réservé à service_role (API Super-Admin uniquement)
alter table public.ip_guard_settings enable row level security;
alter table public.ip_guard_rules enable row level security;
alter table public.ip_guard_cache enable row level security;
alter table public.ip_guard_events enable row level security;

revoke all on table public.ip_guard_settings from public, anon, authenticated;
revoke all on table public.ip_guard_rules from public, anon, authenticated;
revoke all on table public.ip_guard_cache from public, anon, authenticated;
revoke all on table public.ip_guard_events from public, anon, authenticated;

grant all on table public.ip_guard_settings to service_role;
grant all on table public.ip_guard_rules to service_role;
grant all on table public.ip_guard_cache to service_role;
grant all on table public.ip_guard_events to service_role;
