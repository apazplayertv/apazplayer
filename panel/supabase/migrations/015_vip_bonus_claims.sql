-- ============================================================================
-- ApazPlayer Panel — Bonus "48h de Pass VIP offertes" (015_vip_bonus_claims.sql)
-- Quota global limité, 1 réclamation par appareil (MAC) et par e-mail.
-- L'attribution du quota est atomique (verrou consultatif) côté base.
-- ============================================================================

create table if not exists public.vip_bonus_claims (
  id               uuid primary key default gen_random_uuid(),
  device_id        uuid references public.devices (id) on delete set null,
  mac_address      text not null unique,
  member_code      text not null default '',
  contact_name     text not null default '',
  contact_email    text not null,
  contact_phone    text,
  marketing_opt_in boolean not null default false,
  lang             text not null default 'fr',
  status           text not null default 'pending'
                   check (status in ('pending', 'active', 'expired', 'cancelled')),
  duration_hours   integer not null default 48,
  claimed_at       timestamptz not null default now(),
  activated_at     timestamptz,
  ends_at          timestamptz,
  ip_address       text
);

create unique index if not exists uq_vip_bonus_claims_email
  on public.vip_bonus_claims (lower(contact_email))
  where status <> 'cancelled';

create index if not exists idx_vip_bonus_claims_status
  on public.vip_bonus_claims (status, claimed_at desc);

alter table public.vip_bonus_claims enable row level security;
grant all on table public.vip_bonus_claims to service_role;

-- Réclamation atomique : retourne {ok, ...} ou {ok:false, error}
create or replace function public.claim_vip_bonus(
  p_device_id  uuid,
  p_mac        text,
  p_code       text,
  p_name       text,
  p_email      text,
  p_phone      text,
  p_opt_in     boolean,
  p_lang       text,
  p_ip         text,
  p_quota      integer,
  p_deadline   timestamptz,
  p_hours      integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_taken integer;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('vip_bonus_claims'));

  if now() > p_deadline then
    return jsonb_build_object('ok', false, 'error', 'ended');
  end if;

  if exists (select 1 from vip_bonus_claims where mac_address = p_mac and status <> 'cancelled') then
    return jsonb_build_object('ok', false, 'error', 'already_claimed');
  end if;

  if exists (select 1 from vip_bonus_claims where lower(contact_email) = lower(p_email) and status <> 'cancelled') then
    return jsonb_build_object('ok', false, 'error', 'email_used');
  end if;

  select count(*) into v_taken from vip_bonus_claims where status <> 'cancelled';
  if v_taken >= p_quota then
    return jsonb_build_object('ok', false, 'error', 'sold_out');
  end if;

  -- Une ancienne ligne annulée pour ce MAC est supprimée pour libérer la contrainte unique
  delete from vip_bonus_claims where mac_address = p_mac and status = 'cancelled';

  insert into vip_bonus_claims (
    device_id, mac_address, member_code, contact_name, contact_email, contact_phone,
    marketing_opt_in, lang, status, duration_hours, ip_address
  ) values (
    p_device_id, p_mac, coalesce(p_code, ''), coalesce(p_name, ''), p_email, nullif(p_phone, ''),
    coalesce(p_opt_in, false), coalesce(p_lang, 'fr'), 'pending', p_hours, p_ip
  ) returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'remaining', greatest(p_quota - v_taken - 1, 0));
end;
$$;

revoke all on function public.claim_vip_bonus(uuid, text, text, text, text, text, boolean, text, text, integer, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.claim_vip_bonus(uuid, text, text, text, text, text, boolean, text, text, integer, timestamptz, integer) to service_role;
