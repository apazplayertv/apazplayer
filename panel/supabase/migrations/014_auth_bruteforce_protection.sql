-- ============================================================================
-- Migration 014 : Protection anti-brute-force persistante (Admin & Revendeurs)
-- ============================================================================
-- Suit les tentatives de connexion échouées par IP et par adresse e-mail dans
-- Postgres (persistant entre toutes les instances serverless Vercel), avec
-- verrouillage progressif (15 min -> 1 h -> 4 h).
-- Accès strictement réservé à service_role (RLS activé + REVOKE complet).
-- ============================================================================

create table if not exists public.auth_login_attempts (
  scope text not null check (scope in ('ip', 'email')),
  identifier text not null,
  failed_count integer not null default 0 check (failed_count >= 0),
  window_started_at timestamptz not null default now(),
  locked_until timestamptz,
  last_ip text,
  last_country text,
  last_user_agent text,
  updated_at timestamptz not null default now(),
  primary key (scope, identifier)
);

create index if not exists idx_auth_login_attempts_updated_at
  on public.auth_login_attempts (updated_at);

alter table public.auth_login_attempts enable row level security;
revoke all on public.auth_login_attempts from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Vérifier si une IP ou un e-mail est actuellement verrouillé
-- ----------------------------------------------------------------------------
create or replace function public.rpc_check_login_lockout(
  p_ip text,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_ip text := nullif(trim(coalesce(p_ip, '')), '');
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_ip_row public.auth_login_attempts%rowtype;
  v_email_row public.auth_login_attempts%rowtype;
  v_locked_until timestamptz := null;
  v_scope text := null;
  v_failed_count integer := 0;
  v_retry_sec integer := 0;
begin
  if v_email is not null then
    select * into v_email_row
    from public.auth_login_attempts
    where scope = 'email' and identifier = v_email;

    if found and v_email_row.locked_until is not null and v_email_row.locked_until > v_now then
      v_locked_until := v_email_row.locked_until;
      v_scope := 'email';
      v_failed_count := v_email_row.failed_count;
    elsif found then
      v_failed_count := greatest(v_failed_count, v_email_row.failed_count);
    end if;
  end if;

  if v_ip is not null and v_ip <> 'unknown' then
    select * into v_ip_row
    from public.auth_login_attempts
    where scope = 'ip' and identifier = v_ip;

    if found and v_ip_row.locked_until is not null and v_ip_row.locked_until > v_now then
      if v_locked_until is null or v_ip_row.locked_until > v_locked_until then
        v_locked_until := v_ip_row.locked_until;
        v_scope := 'ip';
        v_failed_count := v_ip_row.failed_count;
      end if;
    elsif found then
      v_failed_count := greatest(v_failed_count, v_ip_row.failed_count);
    end if;
  end if;

  if v_locked_until is not null then
    v_retry_sec := greatest(1, ceil(extract(epoch from (v_locked_until - v_now)))::integer);
    return jsonb_build_object(
      'allowed', false,
      'retry_after_sec', v_retry_sec,
      'scope', v_scope,
      'failed_count', v_failed_count,
      'locked_until', v_locked_until
    );
  end if;

  return jsonb_build_object(
    'allowed', true,
    'retry_after_sec', 0,
    'scope', null,
    'failed_count', v_failed_count,
    'locked_until', null
  );
end;
$$;

revoke all on function public.rpc_check_login_lockout(text, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Enregistrer un échec de connexion (fenêtre glissante 15 min + lockout)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_record_login_failure(
  p_ip text,
  p_email text,
  p_user_agent text default null,
  p_country text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_window interval := interval '15 minutes';
  v_ip text := nullif(trim(coalesce(p_ip, '')), '');
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_ua text := left(coalesce(p_user_agent, ''), 220);
  v_country text := nullif(upper(left(trim(coalesce(p_country, '')), 2)), '');
  v_email_row public.auth_login_attempts%rowtype;
  v_ip_row public.auth_login_attempts%rowtype;
  v_email_count integer := 0;
  v_ip_count integer := 0;
  v_email_lock timestamptz := null;
  v_ip_lock timestamptz := null;
  v_effective_lock timestamptz := null;
  v_retry_sec integer := 0;
  v_newly_locked boolean := false;
begin
  -- Nettoyage léger des entrées obsolètes (> 7 jours)
  delete from public.auth_login_attempts
  where updated_at < (v_now - interval '7 days');

  -- 1) Compteur par e-mail (5 échecs -> 15 min, 8 -> 1 h, 12+ -> 4 h)
  if v_email is not null then
    insert into public.auth_login_attempts (
      scope, identifier, failed_count, window_started_at, locked_until,
      last_ip, last_country, last_user_agent, updated_at
    )
    values ('email', v_email, 0, v_now, null, v_ip, v_country, v_ua, v_now)
    on conflict (scope, identifier) do nothing;

    select * into v_email_row
    from public.auth_login_attempts
    where scope = 'email' and identifier = v_email
    for update;

    if v_email_row.window_started_at < (v_now - v_window)
       and (v_email_row.locked_until is null or v_email_row.locked_until <= v_now) then
      v_email_count := 1;
      v_email_row.window_started_at := v_now;
      v_email_lock := null;
    else
      v_email_count := v_email_row.failed_count + 1;
      v_email_lock := v_email_row.locked_until;
    end if;

    if v_email_count >= 12 then
      v_email_lock := v_now + interval '4 hours';
      v_newly_locked := true;
    elsif v_email_count >= 8 then
      v_email_lock := v_now + interval '1 hour';
      v_newly_locked := true;
    elsif v_email_count >= 5 then
      v_email_lock := v_now + interval '15 minutes';
      v_newly_locked := true;
    end if;

    update public.auth_login_attempts
    set failed_count = v_email_count,
        window_started_at = v_email_row.window_started_at,
        locked_until = v_email_lock,
        last_ip = v_ip,
        last_country = v_country,
        last_user_agent = v_ua,
        updated_at = v_now
    where scope = 'email' and identifier = v_email;
  end if;

  -- 2) Compteur par IP (10 échecs -> 15 min, 20+ -> 1 h)
  if v_ip is not null and v_ip <> 'unknown' then
    insert into public.auth_login_attempts (
      scope, identifier, failed_count, window_started_at, locked_until,
      last_ip, last_country, last_user_agent, updated_at
    )
    values ('ip', v_ip, 0, v_now, null, v_ip, v_country, v_ua, v_now)
    on conflict (scope, identifier) do nothing;

    select * into v_ip_row
    from public.auth_login_attempts
    where scope = 'ip' and identifier = v_ip
    for update;

    if v_ip_row.window_started_at < (v_now - v_window)
       and (v_ip_row.locked_until is null or v_ip_row.locked_until <= v_now) then
      v_ip_count := 1;
      v_ip_row.window_started_at := v_now;
      v_ip_lock := null;
    else
      v_ip_count := v_ip_row.failed_count + 1;
      v_ip_lock := v_ip_row.locked_until;
    end if;

    if v_ip_count >= 20 then
      v_ip_lock := v_now + interval '1 hour';
      v_newly_locked := true;
    elsif v_ip_count >= 10 then
      v_ip_lock := v_now + interval '15 minutes';
      v_newly_locked := true;
    end if;

    update public.auth_login_attempts
    set failed_count = v_ip_count,
        window_started_at = v_ip_row.window_started_at,
        locked_until = v_ip_lock,
        last_ip = v_ip,
        last_country = v_country,
        last_user_agent = v_ua,
        updated_at = v_now
    where scope = 'ip' and identifier = v_ip;
  end if;

  v_effective_lock := greatest(
    coalesce(v_email_lock, '-infinity'::timestamptz),
    coalesce(v_ip_lock, '-infinity'::timestamptz)
  );
  if v_effective_lock > v_now then
    v_retry_sec := greatest(1, ceil(extract(epoch from (v_effective_lock - v_now)))::integer);
  else
    v_effective_lock := null;
  end if;

  return jsonb_build_object(
    'email_failed_count', v_email_count,
    'ip_failed_count', v_ip_count,
    'locked_until', v_effective_lock,
    'retry_after_sec', v_retry_sec,
    'newly_locked', v_newly_locked
  );
end;
$$;

revoke all on function public.rpc_record_login_failure(text, text, text, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Réinitialiser le compteur e-mail après une connexion réussie
-- ----------------------------------------------------------------------------
create or replace function public.rpc_clear_login_failures(
  p_ip text,
  p_email text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if v_email is not null then
    delete from public.auth_login_attempts
    where scope = 'email' and identifier = v_email;
  end if;
end;
$$;

revoke all on function public.rpc_clear_login_failures(text, text) from public, anon, authenticated;
