-- ============================================================================
-- ApazPlayer Panel — Migration 001 : Schéma complet, RLS & RPC atomiques
-- Compatible PostgreSQL 15+ / Supabase
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Applications (Multi-app natif façon IBOSOL)
-- ----------------------------------------------------------------------------
create table if not exists public.apps (
  id text primary key check (id ~ '^[a-z0-9_-]{2,40}$'),
  name text not null,
  trial_days integer not null default 30 check (trial_days between 0 and 365),
  grace_hours integer not null default 72 check (grace_hours between 1 and 720),
  max_transfers_per_year integer not null default 1 check (max_transfers_per_year between 0 and 20),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Profils (Super-Admin, Revendeurs & Sous-revendeurs liés à auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null,
  role text not null default 'reseller' check (role in ('super_admin', 'reseller', 'sub_reseller')),
  parent_id uuid references public.profiles (id) on delete set null,
  credits_balance integer not null default 0 check (credits_balance >= 0),
  is_suspended boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_parent_id on public.profiles (parent_id);
create index if not exists idx_profiles_role on public.profiles (role);

-- ----------------------------------------------------------------------------
-- 3. Grille tarifaire B2C & Packs de crédits B2B
-- ----------------------------------------------------------------------------
create table if not exists public.pricing_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('b2c_1y', 'b2c_lifetime', 'b2b_credits')),
  label text not null,
  description text not null default '',
  price_cents integer not null check (price_cents > 0),
  currency text not null default 'EUR' check (currency in ('EUR', 'USD')),
  credits_granted integer not null default 0 check (credits_granted >= 0),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. Appareils enregistrés (MAC virtuelle + Device Key + Licence)
-- ----------------------------------------------------------------------------
create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  app_id text not null references public.apps (id) on delete restrict default 'apazplayer',
  mac_address text not null check (mac_address ~ '^([0-9A-F]{2}:){5}[0-9A-F]{2}$'),
  device_key_hash text not null,
  device_key_enc text not null,
  device_key_iv text not null,
  device_key_tag text not null,
  hardware_fingerprint_hash text,
  platform text not null default 'unknown'
    check (platform in ('windows', 'macos', 'android', 'android_tv', 'ps5', 'tizen', 'webos', 'ios', 'unknown')),
  app_version text not null default '',
  status text not null default 'trial'
    check (status in ('trial', 'active_1y', 'active_lifetime', 'expired', 'banned')),
  trial_starts_at timestamptz not null default now(),
  trial_ends_at timestamptz not null,
  license_activated_at timestamptz,
  license_expires_at timestamptz,
  managed_by_reseller_id uuid references public.profiles (id) on delete set null,
  note text not null default '',
  transfer_count integer not null default 0 check (transfer_count >= 0),
  last_transfer_at timestamptz,
  playlists_version integer not null default 1,
  last_ip text,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (app_id, mac_address)
);

create unique index if not exists idx_devices_app_fingerprint
  on public.devices (app_id, hardware_fingerprint_hash)
  where hardware_fingerprint_hash is not null;

create index if not exists idx_devices_mac on public.devices (mac_address);
create index if not exists idx_devices_reseller on public.devices (managed_by_reseller_id);
create index if not exists idx_devices_status on public.devices (status);
create index if not exists idx_devices_expires on public.devices (license_expires_at);

-- ----------------------------------------------------------------------------
-- 5. Playlists M3U & Xtream distantes (chiffrées AES-256-GCM au repos)
-- ----------------------------------------------------------------------------
create table if not exists public.device_playlists (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.devices (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  type text not null check (type in ('m3u', 'xtream')),
  payload_enc text not null,
  payload_iv text not null,
  payload_tag text not null,
  host_preview text not null default '',
  pin_hash text,
  is_locked_by_reseller boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_device_playlists_device on public.device_playlists (device_id, sort_order);

-- ----------------------------------------------------------------------------
-- 6. Paiements (Stripe & PayPal — idempotents)
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('stripe', 'paypal')),
  provider_order_id text not null,
  provider_event_id text unique,
  kind text not null check (kind in ('b2c_1y', 'b2c_lifetime', 'b2b_credits')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'EUR',
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed', 'refunded')),
  device_id uuid references public.devices (id) on delete set null,
  reseller_id uuid references public.profiles (id) on delete set null,
  credits_amount integer not null default 0,
  customer_email text,
  metadata jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, provider_order_id)
);

create index if not exists idx_payments_device on public.payments (device_id);
create index if not exists idx_payments_reseller on public.payments (reseller_id);
create index if not exists idx_payments_status on public.payments (status);

-- ----------------------------------------------------------------------------
-- 7. Grand Livre des Crédits (Ledger immuable en partie double)
-- ----------------------------------------------------------------------------
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.profiles (id) on delete restrict,
  delta integer not null check (delta <> 0),
  balance_after integer not null check (balance_after >= 0),
  reason text not null check (
    reason in (
      'purchase',
      'admin_grant',
      'admin_debit',
      'transfer_in',
      'transfer_out',
      'activate_1y',
      'activate_lifetime',
      'voucher_mint',
      'refund'
    )
  ),
  device_id uuid references public.devices (id) on delete set null,
  counterparty_id uuid references public.profiles (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_credit_ledger_reseller_date
  on public.credit_ledger (reseller_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. Codes Vouchers (Activation prépayée 1 an / À vie)
-- ----------------------------------------------------------------------------
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{8,32}$'),
  app_id text not null references public.apps (id) on delete restrict default 'apazplayer',
  plan text not null check (plan in ('1y', 'lifetime')),
  created_by uuid references public.profiles (id) on delete set null,
  redeemed_by_device_id uuid references public.devices (id) on delete set null,
  redeemed_at timestamptz,
  expires_at timestamptz,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_vouchers_created_by on public.vouchers (created_by);
create index if not exists idx_vouchers_redeemed on public.vouchers (redeemed_at);

-- ----------------------------------------------------------------------------
-- 9. Historique des Transferts de MAC
-- ----------------------------------------------------------------------------
create table if not exists public.mac_transfers (
  id uuid primary key default gen_random_uuid(),
  app_id text not null references public.apps (id) on delete restrict default 'apazplayer',
  old_device_id uuid references public.devices (id) on delete set null,
  new_device_id uuid references public.devices (id) on delete set null,
  old_mac text not null,
  new_mac text not null,
  performed_by uuid references public.profiles (id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_mac_transfers_date on public.mac_transfers (created_at desc);

-- ----------------------------------------------------------------------------
-- 10. Journal d'Audit de Sécurité
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role text not null default 'system',
  action text not null,
  target_type text not null default '',
  target_id text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_date on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_action on public.audit_logs (action);

-- ----------------------------------------------------------------------------
-- 11. Triggers `updated_at` & création automatique du profil Auth
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_apps_updated on public.apps;
create trigger trg_apps_updated before update on public.apps
  for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_pricing_plans_updated on public.pricing_plans;
create trigger trg_pricing_plans_updated before update on public.pricing_plans
  for each row execute function public.set_updated_at();

drop trigger if exists trg_devices_updated on public.devices;
create trigger trg_devices_updated before update on public.devices
  for each row execute function public.set_updated_at();

drop trigger if exists trg_device_playlists_updated on public.device_playlists;
create trigger trg_device_playlists_updated before update on public.device_playlists
  for each row execute function public.set_updated_at();

-- Empêcher toute modification ou suppression sur le grand livre comptable
create or replace function public.prevent_ledger_mutation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'credit_ledger is append-only and cannot be modified or deleted';
end;
$$;

drop trigger if exists trg_credit_ledger_immutable on public.credit_ledger;
create trigger trg_credit_ledger_immutable
  before update or delete on public.credit_ledger
  for each row execute function public.prevent_ledger_mutation();

-- ----------------------------------------------------------------------------
-- 12. Row Level Security (RLS) sur TOUTES les tables exposées
-- ----------------------------------------------------------------------------
alter table public.apps enable row level security;
alter table public.profiles enable row level security;
alter table public.pricing_plans enable row level security;
alter table public.devices enable row level security;
alter table public.device_playlists enable row level security;
alter table public.payments enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.vouchers enable row level security;
alter table public.mac_transfers enable row level security;
alter table public.audit_logs enable row level security;

-- Lecture publique des plans tarifaires actifs uniquement
drop policy if exists "pricing_plans_public_read" on public.pricing_plans;
create policy "pricing_plans_public_read" on public.pricing_plans
  for select to anon, authenticated
  using (active = true);

-- Lecture de son propre profil uniquement (aucune modification directe du solde ou du rôle)
drop policy if exists "profiles_self_read" on public.profiles;
create policy "profiles_self_read" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

-- Lecture de son propre grand livre de crédits
drop policy if exists "ledger_self_read" on public.credit_ledger;
create policy "ledger_self_read" on public.credit_ledger
  for select to authenticated
  using ((select auth.uid()) = reseller_id);

-- Lecture des appareils gérés par le revendeur authentifié
drop policy if exists "devices_reseller_read" on public.devices;
create policy "devices_reseller_read" on public.devices
  for select to authenticated
  using ((select auth.uid()) = managed_by_reseller_id);

-- Remarque : toutes les écritures sensibles (activation, crédits, playlists,
-- paiements, super-admin) passent exclusivement par les routes API serveur
-- Next.js vérifiées, utilisant la clé service_role.

-- ----------------------------------------------------------------------------
-- 13. Fonctions RPC Atomiques (réservées strictement à service_role)
-- ----------------------------------------------------------------------------

-- A) Activer un appareil avec des crédits revendeur (1 crédit = 1 an, 2 crédits = À vie)
create or replace function public.rpc_activate_device_with_credits(
  p_reseller_id uuid,
  p_mac text,
  p_app_id text,
  p_plan text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cost integer;
  v_reason text;
  v_profile public.profiles%rowtype;
  v_device public.devices%rowtype;
  v_new_balance integer;
  v_new_expires timestamptz;
  v_new_status text;
  v_now timestamptz := now();
begin
  if p_plan = '1y' then
    v_cost := 1;
    v_reason := 'activate_1y';
    v_new_status := 'active_1y';
  elsif p_plan = 'lifetime' then
    v_cost := 2;
    v_reason := 'activate_lifetime';
    v_new_status := 'active_lifetime';
  else
    raise exception 'Plan invalide (attendu: 1y ou lifetime)';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_reseller_id
  for update;

  if not found then
    raise exception 'Compte revendeur introuvable';
  end if;

  if v_profile.is_suspended then
    raise exception 'Compte revendeur suspendu';
  end if;

  if v_profile.credits_balance < v_cost then
    raise exception 'Solde de crédits insuffisant (% requis, % disponible)', v_cost, v_profile.credits_balance;
  end if;

  select * into v_device
  from public.devices
  where app_id = p_app_id and mac_address = upper(trim(p_mac))
  for update;

  if not found then
    raise exception 'Appareil introuvable pour cette adresse MAC. Demandez au client d''ouvrir ApazPlayer au moins une fois.';
  end if;

  if v_device.status = 'banned' then
    raise exception 'Cet appareil est banni et ne peut pas être activé';
  end if;

  if v_device.status = 'active_lifetime' then
    raise exception 'Cet appareil possède déjà une licence À vie';
  end if;

  if p_plan = '1y' then
    if v_device.license_expires_at is not null and v_device.license_expires_at > v_now then
      v_new_expires := v_device.license_expires_at + interval '365 days';
    else
      v_new_expires := v_now + interval '365 days';
    end if;
  else
    v_new_expires := null;
  end if;

  v_new_balance := v_profile.credits_balance - v_cost;

  update public.profiles
  set credits_balance = v_new_balance
  where id = p_reseller_id;

  update public.devices
  set status = v_new_status,
      license_activated_at = coalesce(license_activated_at, v_now),
      license_expires_at = v_new_expires,
      managed_by_reseller_id = coalesce(managed_by_reseller_id, p_reseller_id),
      note = case when p_note is not null and length(trim(p_note)) > 0 then trim(p_note) else note end
  where id = v_device.id
  returning * into v_device;

  insert into public.credit_ledger (
    reseller_id, delta, balance_after, reason, device_id, actor_id, note
  ) values (
    p_reseller_id, -v_cost, v_new_balance, v_reason, v_device.id, p_reseller_id,
    coalesce(nullif(trim(p_note), ''), 'Activation ' || v_device.mac_address)
  );

  return jsonb_build_object(
    'device_id', v_device.id,
    'mac_address', v_device.mac_address,
    'status', v_device.status,
    'license_expires_at', v_device.license_expires_at,
    'credits_spent', v_cost,
    'credits_balance', v_new_balance
  );
end;
$$;

-- B) Transfert atomique de crédits entre revendeur parent et sous-revendeur
create or replace function public.rpc_transfer_credits(
  p_from_reseller uuid,
  p_to_sub_reseller uuid,
  p_amount integer,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sender public.profiles%rowtype;
  v_receiver public.profiles%rowtype;
  v_sender_bal integer;
  v_receiver_bal integer;
begin
  if p_amount <= 0 then
    raise exception 'Le montant doit être strictement positif';
  end if;
  if p_from_reseller = p_to_sub_reseller then
    raise exception 'Transfert vers soi-même impossible';
  end if;

  -- Verrouillage ordonné par UUID pour éviter tout deadlock
  if p_from_reseller < p_to_sub_reseller then
    select * into v_sender from public.profiles where id = p_from_reseller for update;
    select * into v_receiver from public.profiles where id = p_to_sub_reseller for update;
  else
    select * into v_receiver from public.profiles where id = p_to_sub_reseller for update;
    select * into v_sender from public.profiles where id = p_from_reseller for update;
  end if;

  if v_sender.id is null or v_receiver.id is null then
    raise exception 'Compte expéditeur ou destinataire introuvable';
  end if;
  if v_sender.is_suspended then
    raise exception 'Votre compte est suspendu';
  end if;
  if v_sender.role <> 'super_admin' and v_receiver.parent_id <> v_sender.id then
    raise exception 'Vous ne pouvez transférer des crédits qu''à vos propres sous-revendeurs';
  end if;
  if v_sender.credits_balance < p_amount then
    raise exception 'Solde insuffisant (% disponible)', v_sender.credits_balance;
  end if;

  v_sender_bal := v_sender.credits_balance - p_amount;
  v_receiver_bal := v_receiver.credits_balance + p_amount;

  update public.profiles set credits_balance = v_sender_bal where id = v_sender.id;
  update public.profiles set credits_balance = v_receiver_bal where id = v_receiver.id;

  insert into public.credit_ledger (
    reseller_id, delta, balance_after, reason, counterparty_id, actor_id, note
  ) values
    (v_sender.id, -p_amount, v_sender_bal, 'transfer_out', v_receiver.id, v_sender.id, coalesce(p_note, '')),
    (v_receiver.id, p_amount, v_receiver_bal, 'transfer_in', v_sender.id, v_sender.id, coalesce(p_note, ''));

  return jsonb_build_object(
    'sender_balance', v_sender_bal,
    'receiver_balance', v_receiver_bal
  );
end;
$$;

-- C) Ajustement de crédits par le Super-Admin (ou suite à un paiement B2B)
create or replace function public.rpc_adjust_credits(
  p_actor_id uuid,
  p_target_reseller_id uuid,
  p_delta integer,
  p_reason text,
  p_payment_id uuid default null,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_target public.profiles%rowtype;
  v_new_balance integer;
begin
  if p_delta = 0 then
    raise exception 'Le delta ne peut pas être nul';
  end if;

  select * into v_target
  from public.profiles
  where id = p_target_reseller_id
  for update;

  if not found then
    raise exception 'Revendeur introuvable';
  end if;

  v_new_balance := v_target.credits_balance + p_delta;
  if v_new_balance < 0 then
    raise exception 'Le solde ne peut pas devenir négatif (actuel: %)', v_target.credits_balance;
  end if;

  update public.profiles
  set credits_balance = v_new_balance
  where id = p_target_reseller_id;

  insert into public.credit_ledger (
    reseller_id, delta, balance_after, reason, payment_id, actor_id, note
  ) values (
    p_target_reseller_id, p_delta, v_new_balance, p_reason, p_payment_id, p_actor_id, coalesce(p_note, '')
  );

  return jsonb_build_object(
    'reseller_id', p_target_reseller_id,
    'credits_balance', v_new_balance
  );
end;
$$;

-- D) Transfert de licence d'une ancienne MAC vers une nouvelle MAC
create or replace function public.rpc_transfer_mac_license(
  p_actor_id uuid,
  p_actor_role text,
  p_old_mac text,
  p_new_mac text,
  p_app_id text default 'apazplayer',
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old public.devices%rowtype;
  v_new public.devices%rowtype;
  v_app public.apps%rowtype;
  v_now timestamptz := now();
begin
  if upper(trim(p_old_mac)) = upper(trim(p_new_mac)) then
    raise exception 'Les deux adresses MAC doivent être différentes';
  end if;

  select * into v_app from public.apps where id = p_app_id;

  select * into v_old
  from public.devices
  where app_id = p_app_id and mac_address = upper(trim(p_old_mac))
  for update;

  if not found then
    raise exception 'Ancienne adresse MAC introuvable';
  end if;

  select * into v_new
  from public.devices
  where app_id = p_app_id and mac_address = upper(trim(p_new_mac))
  for update;

  if not found then
    raise exception 'Nouvelle adresse MAC introuvable. Le nouvel appareil doit ouvrir ApazPlayer au moins une fois.';
  end if;

  if p_actor_role <> 'super_admin' then
    if v_old.managed_by_reseller_id <> p_actor_id then
      raise exception 'Cet appareil n''est pas rattaché à votre compte revendeur';
    end if;
    if v_old.transfer_count >= coalesce(v_app.max_transfers_per_year, 1)
       and v_old.last_transfer_at is not null
       and v_old.last_transfer_at > (v_now - interval '365 days') then
      raise exception 'Limite de transfert atteinte pour cet appareil';
    end if;
  end if;

  if v_old.status not in ('active_1y', 'active_lifetime') then
    raise exception 'Seule une licence active peut être transférée';
  end if;

  if v_new.status = 'banned' then
    raise exception 'La nouvelle adresse MAC est bannie';
  end if;

  -- Transférer les droits + playlists vers la nouvelle MAC
  update public.devices
  set status = v_old.status,
      license_activated_at = coalesce(v_old.license_activated_at, v_now),
      license_expires_at = v_old.license_expires_at,
      managed_by_reseller_id = coalesce(v_new.managed_by_reseller_id, v_old.managed_by_reseller_id),
      note = case when length(trim(v_new.note)) = 0 then v_old.note else v_new.note end,
      transfer_count = v_old.transfer_count + 1,
      last_transfer_at = v_now,
      playlists_version = playlists_version + 1
  where id = v_new.id;

  update public.device_playlists
  set device_id = v_new.id
  where device_id = v_old.id;

  -- Expirer l'ancienne MAC
  update public.devices
  set status = 'expired',
      license_expires_at = v_now,
      playlists_version = playlists_version + 1
  where id = v_old.id;

  insert into public.mac_transfers (
    app_id, old_device_id, new_device_id, old_mac, new_mac, performed_by, note
  ) values (
    p_app_id, v_old.id, v_new.id, v_old.mac_address, v_new.mac_address, p_actor_id, coalesce(p_note, '')
  );

  return jsonb_build_object(
    'old_mac', v_old.mac_address,
    'new_mac', v_new.mac_address,
    'transferred_status', v_old.status,
    'license_expires_at', v_old.license_expires_at
  );
end;
$$;

-- E) Utilisation atomique d'un code Voucher
create or replace function public.rpc_redeem_voucher(
  p_code text,
  p_device_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_voucher public.vouchers%rowtype;
  v_device public.devices%rowtype;
  v_now timestamptz := now();
  v_new_status text;
  v_new_expires timestamptz;
begin
  select * into v_voucher
  from public.vouchers
  where code = upper(trim(p_code))
  for update;

  if not found then
    raise exception 'Code d''activation invalide';
  end if;
  if v_voucher.redeemed_at is not null then
    raise exception 'Ce code d''activation a déjà été utilisé';
  end if;
  if v_voucher.expires_at is not null and v_voucher.expires_at < v_now then
    raise exception 'Ce code d''activation est expiré';
  end if;

  select * into v_device from public.devices where id = p_device_id for update;
  if not found then
    raise exception 'Appareil introuvable';
  end if;
  if v_device.app_id <> v_voucher.app_id then
    raise exception 'Ce code n''est pas valable pour cette application';
  end if;
  if v_device.status = 'banned' then
    raise exception 'Cet appareil est banni';
  end if;
  if v_device.status = 'active_lifetime' then
    raise exception 'Cet appareil dispose déjà d''une licence À vie';
  end if;

  if v_voucher.plan = '1y' then
    v_new_status := 'active_1y';
    if v_device.license_expires_at is not null and v_device.license_expires_at > v_now then
      v_new_expires := v_device.license_expires_at + interval '365 days';
    else
      v_new_expires := v_now + interval '365 days';
    end if;
  else
    v_new_status := 'active_lifetime';
    v_new_expires := null;
  end if;

  update public.vouchers
  set redeemed_by_device_id = v_device.id,
      redeemed_at = v_now
  where id = v_voucher.id;

  update public.devices
  set status = v_new_status,
      license_activated_at = coalesce(license_activated_at, v_now),
      license_expires_at = v_new_expires
  where id = v_device.id
  returning * into v_device;

  return jsonb_build_object(
    'device_id', v_device.id,
    'status', v_device.status,
    'license_expires_at', v_device.license_expires_at,
    'plan', v_voucher.plan
  );
end;
$$;

-- Verrouillage strict : aucune exécution directe depuis anon / authenticated
revoke all on function public.rpc_activate_device_with_credits(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.rpc_transfer_credits(uuid, uuid, integer, text) from public, anon, authenticated;
revoke all on function public.rpc_adjust_credits(uuid, uuid, integer, text, uuid, text) from public, anon, authenticated;
revoke all on function public.rpc_transfer_mac_license(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.rpc_redeem_voucher(text, uuid) from public, anon, authenticated;

grant execute on function public.rpc_activate_device_with_credits(uuid, text, text, text, text) to service_role;
grant execute on function public.rpc_transfer_credits(uuid, uuid, integer, text) to service_role;
grant execute on function public.rpc_adjust_credits(uuid, uuid, integer, text, uuid, text) to service_role;
grant execute on function public.rpc_transfer_mac_license(uuid, text, text, text, text, text) to service_role;
grant execute on function public.rpc_redeem_voucher(text, uuid) to service_role;

-- Droits explicites Data API (compatibilité Supabase récents avec privilèges restreints)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.pricing_plans to anon, authenticated;
grant select on public.profiles, public.credit_ledger, public.devices to authenticated;

-- ----------------------------------------------------------------------------
-- 14. Données initiales (App ApazPlayer + Grille tarifaire recommandée)
-- ----------------------------------------------------------------------------
insert into public.apps (id, name, trial_days, grace_hours, max_transfers_per_year)
values ('apazplayer', 'ApazPlayer', 30, 72, 1)
on conflict (id) do nothing;

insert into public.pricing_plans (code, kind, label, description, price_cents, currency, credits_granted, sort_order)
values
  ('b2c_1y',       'b2c_1y',       'Licence 1 An',      'Activation complète pour 1 appareil pendant 12 mois.', 599,   'EUR', 0,   10),
  ('b2c_lifetime', 'b2c_lifetime', 'Licence À Vie',     'Paiement unique : activation permanente pour 1 appareil.', 999, 'EUR', 0,   20),
  ('b2b_10',       'b2b_credits',  'Pack 10 Crédits',   '2,50 € / crédit — Idéal pour démarrer.',               2500,  'EUR', 10,  30),
  ('b2b_50',       'b2b_credits',  'Pack 50 Crédits',   '1,90 € / crédit — Recommandé revendeurs.',             9500,  'EUR', 50,  40),
  ('b2b_100',      'b2b_credits',  'Pack 100 Crédits',  '1,60 € / crédit — Volume intermédiaire.',              16000, 'EUR', 100, 50),
  ('b2b_500',      'b2b_credits',  'Pack 500 Crédits',  '1,30 € / crédit — Tarif Master Revendeur VIP.',        65000, 'EUR', 500, 60)
on conflict (code) do nothing;
