-- ============================================================================
-- ApazPlayer Panel — Analytics comportementales VIP (024)
-- Suivi complet des actions utilisateurs sur /vip (pré-connexion et membres),
-- temps de session, catalogue, avis, playlists, téléchargements apps et
-- clics sensibles (demande de remboursement, checkout, etc.).
-- ============================================================================

create table if not exists public.vip_analytics_events (
  id               uuid primary key default gen_random_uuid(),
  session_id       text not null,
  vip_code         text,
  device_id        uuid references public.devices(id) on delete set null,
  mac_address      text,
  is_authenticated boolean not null default false,
  event_name       text not null,
  category         text not null default 'general' check (
    category in (
      'session',
      'auth',
      'navigation',
      'catalogue',
      'playlist',
      'reviews',
      'download',
      'commerce',
      'refund',
      'support',
      'engagement',
      'security',
      'general'
    )
  ),
  label            text not null default '',
  page_path        text not null default '/vip',
  duration_ms      integer check (duration_ms is null or (duration_ms >= 0 and duration_ms <= 86400000)),
  metadata         jsonb not null default '{}'::jsonb,
  country_code     text,
  city             text,
  ip_address       text,
  user_agent       text,
  created_at       timestamptz not null default now()
);

create index if not exists idx_vip_analytics_created
  on public.vip_analytics_events (created_at desc);

create index if not exists idx_vip_analytics_event_created
  on public.vip_analytics_events (event_name, created_at desc);

create index if not exists idx_vip_analytics_category_created
  on public.vip_analytics_events (category, created_at desc);

create index if not exists idx_vip_analytics_session_created
  on public.vip_analytics_events (session_id, created_at desc);

create index if not exists idx_vip_analytics_vip_code_created
  on public.vip_analytics_events (vip_code, created_at desc)
  where vip_code is not null;

create index if not exists idx_vip_analytics_device_created
  on public.vip_analytics_events (device_id, created_at desc)
  where device_id is not null;

-- Sécurité : accès strictement réservé à service_role (API interne uniquement)
alter table public.vip_analytics_events enable row level security;

revoke all on table public.vip_analytics_events from public, anon, authenticated;
grant all on table public.vip_analytics_events to service_role;
