-- ============================================================================
-- ApazPlayer Panel — Avis clients Membres VIP (016_vip_reviews.sql)
-- 1 avis par appareil (modifiable), photo d'interface optionnelle,
-- modération admin (pending -> approved / rejected).
-- ============================================================================

create table if not exists public.vip_reviews (
  id           uuid primary key default gen_random_uuid(),
  device_id    uuid references public.devices (id) on delete set null,
  mac_address  text not null unique,
  member_code  text not null default '',
  author_name  text not null,
  platform     text not null default '',
  rating       smallint not null check (rating between 1 and 5),
  comment      text not null,
  photo_path   text,
  lang         text not null default 'fr',
  status       text not null default 'pending'
               check (status in ('pending', 'approved', 'rejected')),
  featured     boolean not null default false,
  ip_address   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  approved_at  timestamptz
);

create index if not exists idx_vip_reviews_approved_feed
  on public.vip_reviews (featured desc, approved_at desc nulls last, created_at desc)
  where status = 'approved';

create index if not exists idx_vip_reviews_status_created
  on public.vip_reviews (status, created_at desc);

create index if not exists idx_vip_reviews_device_id
  on public.vip_reviews (device_id)
  where device_id is not null;

alter table public.vip_reviews enable row level security;
grant all on table public.vip_reviews to service_role;
