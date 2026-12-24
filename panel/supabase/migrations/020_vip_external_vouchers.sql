-- ============================================================================
-- ApazPlayer Panel — Vouchers Multi-Écran offerts depuis le Panel VIP (020)
-- 1 voucher offert par appareil source (MAC) et par e-mail.
-- Insère directement dans public.vouchers pour compatibilité totale avec
-- rpc_redeem_voucher et l'onglet Activation du Panel VIP.
-- ============================================================================

create table if not exists public.vip_external_vouchers (
  id                 uuid primary key default gen_random_uuid(),
  source_device_id   uuid references public.devices (id) on delete set null,
  source_mac         text not null unique,
  source_member_code text not null default '',
  contact_name       text not null default '',
  contact_email      text not null,
  voucher_code       text not null unique references public.vouchers (code) on delete cascade,
  plan               text not null default '1y' check (plan in ('1y', 'lifetime')),
  lang               text not null default 'fr',
  ip_address         text,
  created_at         timestamptz not null default now()
);

create unique index if not exists uq_vip_external_vouchers_email
  on public.vip_external_vouchers (lower(contact_email));

create index if not exists idx_vip_external_vouchers_source_device
  on public.vip_external_vouchers (source_device_id);

alter table public.vip_external_vouchers enable row level security;
grant all on table public.vip_external_vouchers to service_role;

-- Réclamation atomique d'un voucher multi-écran : retourne {ok, code, plan, already_claimed} ou {ok:false, error}
create or replace function public.rpc_claim_vip_external_voucher(
  p_device_id   uuid,
  p_mac         text,
  p_member_code text,
  p_name        text,
  p_email       text,
  p_plan        text default '1y',
  p_lang        text default 'fr',
  p_ip          text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing public.vip_external_vouchers%rowtype;
  v_code text;
  v_plan text := case when p_plan = 'lifetime' then 'lifetime' else '1y' end;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_part1 text;
  v_part2 text;
  v_i integer;
  v_attempts integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('vip_external_vouchers'));

  -- Déjà réclamé pour cette MAC source : on renvoie simplement son code existant
  select * into v_existing
  from public.vip_external_vouchers
  where source_mac = p_mac;

  if found then
    return jsonb_build_object(
      'ok', true,
      'already_claimed', true,
      'code', v_existing.voucher_code,
      'plan', v_existing.plan,
      'created_at', v_existing.created_at
    );
  end if;

  -- Un seul voucher offert par adresse e-mail
  if exists (
    select 1 from public.vip_external_vouchers
    where lower(contact_email) = lower(trim(p_email))
  ) then
    return jsonb_build_object('ok', false, 'error', 'email_used');
  end if;

  -- Génération d'un code unique APZ2-XXXX-XXXX conforme à ^[A-Z0-9-]{8,32}$
  loop
    v_attempts := v_attempts + 1;
    if v_attempts > 25 then
      raise exception 'Impossible de générer un code voucher unique';
    end if;

    v_part1 := '';
    v_part2 := '';
    for v_i in 1..4 loop
      v_part1 := v_part1 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
      v_part2 := v_part2 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    v_code := 'APZ2-' || v_part1 || '-' || v_part2;

    exit when not exists (select 1 from public.vouchers where code = v_code);
  end loop;

  insert into public.vouchers (code, app_id, plan, note)
  values (
    v_code,
    'apazplayer',
    v_plan,
    'Offert Panel VIP (multi-écran · ' || coalesce(nullif(trim(p_member_code), ''), p_mac) || ')'
  );

  insert into public.vip_external_vouchers (
    source_device_id, source_mac, source_member_code,
    contact_name, contact_email, voucher_code, plan, lang, ip_address
  ) values (
    p_device_id, p_mac, coalesce(trim(p_member_code), ''),
    coalesce(trim(p_name), ''), lower(trim(p_email)), v_code, v_plan,
    coalesce(nullif(trim(p_lang), ''), 'fr'), p_ip
  );

  return jsonb_build_object(
    'ok', true,
    'already_claimed', false,
    'code', v_code,
    'plan', v_plan,
    'created_at', now()
  );
end;
$$;

revoke all on function public.rpc_claim_vip_external_voucher(uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.rpc_claim_vip_external_voucher(uuid, text, text, text, text, text, text, text) to service_role;
