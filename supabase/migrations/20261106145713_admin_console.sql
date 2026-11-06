create table public.admin_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table public.admin_audit (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid references auth.users(id) on delete set null,
 target_id uuid,
 action text not null,
 created_at timestamptz not null default now()
);
create index admin_audit_recent_idx on public.admin_audit(created_at desc);
create index admin_audit_actor_idx on public.admin_audit(actor_id);
alter table public.admin_members enable row level security;
alter table public.admin_audit enable row level security;
create policy admin_members_server_only on public.admin_members for all to public using(false) with check(false);
create policy admin_audit_server_only on public.admin_audit for all to public using(false) with check(false);
revoke all on public.admin_members,public.admin_audit from anon,authenticated;
grant all on public.admin_members,public.admin_audit to service_role;

create or replace function public.admin_session_valid(p_user uuid,p_session uuid)
returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from auth.sessions s join public.admin_members m on m.user_id=s.user_id
 where s.id=p_session and s.user_id=p_user and (s.not_after is null or s.not_after>now()));
$$;
revoke all on function public.admin_session_valid(uuid,uuid) from public,anon,authenticated;
grant execute on function public.admin_session_valid(uuid,uuid) to service_role;

create or replace function public.admin_auth_activity(p_user uuid)
returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object(
 'sessions',coalesce((select jsonb_agg(t) from (select s.id,s.created_at,s.updated_at,s.user_agent,s.ip::text,s.not_after from auth.sessions s where s.user_id=p_user order by s.created_at desc limit 30)t),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(t) from (select a.created_at,a.payload->>'action' as action,a.ip_address from auth.audit_log_entries a where a.payload->>'actor_id'=p_user::text order by a.created_at desc limit 50)t),'[]'::jsonb));
$$;
revoke all on function public.admin_auth_activity(uuid) from public,anon,authenticated;
grant execute on function public.admin_auth_activity(uuid) to service_role;
