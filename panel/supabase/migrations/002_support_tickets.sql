-- ============================================================================
-- ApazPlayer Panel — Support Tickets & Messaging (002_support_tickets.sql)
-- ============================================================================

create table if not exists public.support_tickets (
  id                uuid primary key default gen_random_uuid(),
  ticket_code       text not null unique,
  access_token_hash text not null,
  email             text not null,
  mac_address       text,
  platform          text not null default 'other',
  category          text not null default 'support'
                      check (category in ('activation', 'payment', 'bug', 'suggestion', 'support')),
  subject           text not null,
  status            text not null default 'open'
                      check (status in ('open', 'in_progress', 'resolved')),
  unread_by_admin   boolean not null default true,
  unread_by_user    boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references public.support_tickets(id) on delete cascade,
  sender     text not null check (sender in ('user', 'admin')),
  body       text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_status_updated
  on public.support_tickets (status, updated_at desc);

create index if not exists idx_support_tickets_unread_admin
  on public.support_tickets (updated_at desc)
  where unread_by_admin = true;

create index if not exists idx_support_messages_ticket_created
  on public.support_messages (ticket_id, created_at asc);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

grant all on table public.support_tickets to service_role;
grant all on table public.support_messages to service_role;
