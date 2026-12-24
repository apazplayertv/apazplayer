-- ============================================================================
-- Migration 027 : Rate-limit partagé entre instances Vercel serverless
-- ============================================================================
-- Permet de partager les compteurs de rate-limit (ex. /api/vip/auth,
-- /api/portal/login, /api/v1/device/playlists) dans Postgres au lieu de la
-- mémoire locale d'une seule instance Node.
-- Accès strictement réservé à service_role (RLS activé + REVOKE complet).
-- ============================================================================

create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  count integer not null default 1 check (count >= 0),
  reset_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_rate_limit_buckets_reset_at
  on public.rate_limit_buckets (reset_at);

alter table public.rate_limit_buckets enable row level security;
revoke all on public.rate_limit_buckets from public, anon, authenticated;
grant all on public.rate_limit_buckets to service_role;

create or replace function public.rpc_check_rate_limit(
  p_key text,
  p_max_requests integer default 10,
  p_window_ms integer default 60000
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_window interval := (greatest(p_window_ms, 1000) || ' milliseconds')::interval;
  v_row public.rate_limit_buckets%rowtype;
  v_retry_sec integer := 0;
begin
  -- Nettoyage léger des buckets expirés depuis plus d'une heure
  delete from public.rate_limit_buckets
  where reset_at < (v_now - interval '1 hour');

  insert into public.rate_limit_buckets (bucket_key, count, reset_at, updated_at)
  values (p_key, 1, v_now + v_window, v_now)
  on conflict (bucket_key) do update
    set count = case
          when public.rate_limit_buckets.reset_at <= v_now then 1
          else public.rate_limit_buckets.count + 1
        end,
        reset_at = case
          when public.rate_limit_buckets.reset_at <= v_now then v_now + v_window
          else public.rate_limit_buckets.reset_at
        end,
        updated_at = v_now
  returning * into v_row;

  if v_row.count > p_max_requests then
    v_retry_sec := greatest(1, ceil(extract(epoch from (v_row.reset_at - v_now)))::integer);
    return jsonb_build_object(
      'allowed', false,
      'count', v_row.count,
      'retry_after_sec', v_retry_sec
    );
  end if;

  return jsonb_build_object(
    'allowed', true,
    'count', v_row.count,
    'retry_after_sec', 0
  );
end;
$$;

revoke all on function public.rpc_check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rpc_check_rate_limit(text, integer, integer) to service_role;
