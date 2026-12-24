-- ============================================================================
-- ApazPlayer Panel — Quota journalier pour le bonus "Pass VIP 24h offertes"
-- (019_vip_bonus_daily_quota.sql)
-- Remplace le plafond global fixe par un quota journalier (minuit heure de Paris)
-- afin de maintenir l'urgence sans jamais bloquer les nouveaux arrivants PS5/TV.
-- ============================================================================

create or replace function public.claim_vip_bonus_daily(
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
  v_day_start timestamptz;
  v_taken_today integer;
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

  v_day_start := (date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris');

  select count(*) into v_taken_today
  from vip_bonus_claims
  where status <> 'cancelled'
    and claimed_at >= v_day_start;

  if v_taken_today >= p_quota then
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

  return jsonb_build_object('ok', true, 'id', v_id, 'remaining', greatest(p_quota - v_taken_today - 1, 0));
end;
$$;

revoke all on function public.claim_vip_bonus_daily(uuid, text, text, text, text, text, boolean, text, text, integer, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.claim_vip_bonus_daily(uuid, text, text, text, text, text, boolean, text, text, integer, timestamptz, integer) to service_role;
