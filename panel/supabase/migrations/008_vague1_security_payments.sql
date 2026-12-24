-- ============================================================================
-- Migration 008 : Vague 1 — Sécurité, Paiements Atomiques & Isolation Revendeurs
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Table d'idempotence des webhooks (Stripe VIP, etc.) — service_role uniquement
-- ----------------------------------------------------------------------------
create table if not exists public.processed_webhook_events (
  provider text not null,
  event_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (provider, event_id)
);

alter table public.processed_webhook_events enable row level security;
revoke all on public.processed_webhook_events from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. RPC atomique de fulfillment de paiement (B2C 1y / lifetime & B2B crédits)
--    Garantit qu'un paiement ne passe à 'completed' QUE si la licence ou les
--    crédits ont été effectivement appliqués dans la même transaction.
-- ----------------------------------------------------------------------------
create or replace function public.rpc_fulfill_payment(
  p_payment_id uuid,
  p_provider_event_id text default null,
  p_customer_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payment public.payments%rowtype;
  v_device public.devices%rowtype;
  v_profile public.profiles%rowtype;
  v_now timestamptz := now();
  v_new_status text;
  v_new_expires timestamptz;
  v_new_balance integer;
  v_existing_event uuid;
begin
  select * into v_payment
  from public.payments
  where id = p_payment_id
  for update;

  if not found then
    return jsonb_build_object(
      'fulfilled', false,
      'already_completed', false
    );
  end if;

  if v_payment.status = 'completed' then
    return jsonb_build_object(
      'fulfilled', false,
      'already_completed', true
    );
  end if;

  if v_payment.status <> 'pending' then
    return jsonb_build_object(
      'fulfilled', false,
      'already_completed', false
    );
  end if;

  -- Vérifier l'unicité de provider_event_id si fourni
  if p_provider_event_id is not null and length(trim(p_provider_event_id)) > 0 then
    select id into v_existing_event
    from public.payments
    where provider_event_id = p_provider_event_id
      and id <> p_payment_id
    limit 1;
    if found then
      return jsonb_build_object(
        'fulfilled', false,
        'already_completed', true
      );
    end if;
  end if;

  if v_payment.kind in ('b2c_1y', 'b2c_lifetime') then
    if v_payment.device_id is null then
      raise exception 'Paiement % sans device_id', v_payment.id;
    end if;

    select * into v_device
    from public.devices
    where id = v_payment.device_id
    for update;

    if not found then
      raise exception 'Appareil % introuvable pour le paiement %', v_payment.device_id, v_payment.id;
    end if;

    if v_payment.kind = 'b2c_lifetime' or v_device.status = 'active_lifetime' then
      v_new_status := 'active_lifetime';
      v_new_expires := null;
    else
      v_new_status := 'active_1y';
      if v_device.license_expires_at is not null and v_device.license_expires_at > v_now then
        v_new_expires := v_device.license_expires_at + interval '365 days';
      else
        v_new_expires := v_now + interval '365 days';
      end if;
    end if;

    update public.devices
    set status = v_new_status,
        license_activated_at = coalesce(license_activated_at, v_now),
        license_expires_at = v_new_expires
    where id = v_device.id
    returning * into v_device;

    update public.payments
    set status = 'completed',
        completed_at = v_now,
        provider_event_id = coalesce(nullif(trim(p_provider_event_id), ''), provider_event_id),
        customer_email = coalesce(nullif(trim(p_customer_email), ''), customer_email)
    where id = v_payment.id
    returning * into v_payment;

    return jsonb_build_object(
      'fulfilled', true,
      'already_completed', false,
      'payment', to_jsonb(v_payment),
      'device', jsonb_build_object(
        'id', v_device.id,
        'mac_address', v_device.mac_address,
        'device_key_enc', v_device.device_key_enc,
        'device_key_iv', v_device.device_key_iv,
        'device_key_tag', v_device.device_key_tag,
        'country_code', v_device.country_code,
        'city', v_device.city,
        'platform', v_device.platform,
        'app_version', v_device.app_version
      )
    );
  end if;

  if v_payment.kind = 'b2b_credits' then
    if v_payment.reseller_id is null or v_payment.credits_amount <= 0 then
      raise exception 'Paiement B2B invalide %', v_payment.id;
    end if;

    select * into v_profile
    from public.profiles
    where id = v_payment.reseller_id
    for update;

    if not found then
      raise exception 'Revendeur % introuvable pour le paiement %', v_payment.reseller_id, v_payment.id;
    end if;

    v_new_balance := v_profile.credits_balance + v_payment.credits_amount;

    update public.profiles
    set credits_balance = v_new_balance
    where id = v_profile.id;

    insert into public.credit_ledger (
      reseller_id, delta, balance_after, reason, payment_id, actor_id, note
    ) values (
      v_profile.id,
      v_payment.credits_amount,
      v_new_balance,
      'purchase',
      v_payment.id,
      v_profile.id,
      'Achat ' || v_payment.credits_amount || ' crédits (' || upper(v_payment.provider) || ')'
    );

    update public.payments
    set status = 'completed',
        completed_at = v_now,
        provider_event_id = coalesce(nullif(trim(p_provider_event_id), ''), provider_event_id),
        customer_email = coalesce(nullif(trim(p_customer_email), ''), customer_email)
    where id = v_payment.id
    returning * into v_payment;

    return jsonb_build_object(
      'fulfilled', true,
      'already_completed', false,
      'payment', to_jsonb(v_payment),
      'new_balance', v_new_balance,
      'reseller', jsonb_build_object(
        'email', v_profile.email,
        'display_name', v_profile.display_name
      )
    );
  end if;

  return jsonb_build_object(
    'fulfilled', false,
    'already_completed', false
  );
end;
$$;

revoke all on function public.rpc_fulfill_payment(uuid, text, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Durcissement rpc_activate_device_with_credits :
--    Interdit à un revendeur d'activer / détourner un appareil déjà géré par un autre revendeur
-- ----------------------------------------------------------------------------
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

  if v_profile.role <> 'super_admin'
     and v_device.managed_by_reseller_id is not null
     and v_device.managed_by_reseller_id <> p_reseller_id then
    raise exception 'Cet appareil est déjà géré par un autre revendeur';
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

revoke all on function public.rpc_activate_device_with_credits(uuid, text, text, text, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Durcissement rpc_transfer_mac_license :
--    - Verrouillage ordonné par MAC (anti-deadlock)
--    - Vérifie la propriété et le statut de la nouvelle MAC (interdit l'écrasement
--      d'un appareil d'un autre revendeur ou d'une licence déjà active)
-- ----------------------------------------------------------------------------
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
  v_old_mac text := upper(trim(p_old_mac));
  v_new_mac text := upper(trim(p_new_mac));
  v_old public.devices%rowtype;
  v_new public.devices%rowtype;
  v_app public.apps%rowtype;
  v_now timestamptz := now();
begin
  if v_old_mac = v_new_mac then
    raise exception 'Les deux adresses MAC doivent être différentes';
  end if;

  select * into v_app from public.apps where id = p_app_id;

  -- Verrouillage en ordre canonique pour éviter tout deadlock
  if v_old_mac < v_new_mac then
    select * into v_old from public.devices where app_id = p_app_id and mac_address = v_old_mac for update;
    select * into v_new from public.devices where app_id = p_app_id and mac_address = v_new_mac for update;
  else
    select * into v_new from public.devices where app_id = p_app_id and mac_address = v_new_mac for update;
    select * into v_old from public.devices where app_id = p_app_id and mac_address = v_old_mac for update;
  end if;

  if v_old.id is null then
    raise exception 'Ancienne adresse MAC introuvable';
  end if;

  if v_new.id is null then
    raise exception 'Nouvelle adresse MAC introuvable. Le nouvel appareil doit ouvrir ApazPlayer au moins une fois.';
  end if;

  if p_actor_role <> 'super_admin' then
    if v_old.managed_by_reseller_id is distinct from p_actor_id then
      raise exception 'Cet appareil n''est pas rattaché à votre compte revendeur';
    end if;
    if v_new.managed_by_reseller_id is not null and v_new.managed_by_reseller_id <> p_actor_id then
      raise exception 'La nouvelle adresse MAC appartient déjà à un autre revendeur';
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

  if v_new.status in ('active_1y', 'active_lifetime') then
    raise exception 'La nouvelle adresse MAC possède déjà une licence active';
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
    'status', v_old.status,
    'license_expires_at', v_old.license_expires_at
  );
end;
$$;

revoke all on function public.rpc_transfer_mac_license(uuid, text, text, text, text, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Révoquer le SELECT direct PostgREST sur public.devices pour authenticated
--    (le panel passe exclusivement par les API Next.js avec service_role ;
--     évite l'exposition des colonnes crypto/télémétrie internes)
-- ----------------------------------------------------------------------------
revoke select on public.devices from authenticated;
