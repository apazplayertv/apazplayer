create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  active_source_id uuid,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  foreign key (active_source_id,user_id) references public.sources(id,user_id) on delete set null (active_source_id)
);

create table public.playback_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  media_id uuid references public.media_items(id) on delete set null,
  source_id uuid,
  source_name text not null default '',
  kind text not null check (kind in ('channels','movies','series','episodes')),
  provider_id text not null,
  episode_provider_id text not null default '',
  title text not null,
  poster_url text,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  completed boolean not null default false,
  started_at timestamptz not null default now(),
  last_played_at timestamptz not null default now(),
  unique (user_id,media_id,episode_provider_id)
);

create index playback_history_recent_idx
on public.playback_history(user_id,last_played_at desc);

create index playback_history_media_idx
on public.playback_history(media_id)
where media_id is not null;

alter table public.user_settings enable row level security;
alter table public.playback_history enable row level security;

create policy "settings_all_own"
on public.user_settings
for all
to authenticated
using (user_id=(select auth.uid()))
with check (user_id=(select auth.uid()));

create policy "history_all_own"
on public.playback_history
for all
to authenticated
using (user_id=(select auth.uid()))
with check (user_id=(select auth.uid()));

grant select,insert,update,delete on public.user_settings,public.playback_history to authenticated;
revoke all on public.user_settings,public.playback_history from anon;

create trigger settings_touch
before update on public.user_settings
for each row execute function private.touch_updated_at();

create or replace function public.store_source_secret(p_source_id uuid,p_credentials jsonb)
returns void
language plpgsql
security definer
set search_path=''
as $$
declare
  owner_id uuid;
  secret_id uuid;
begin
  select user_id into owner_id from public.sources where id=p_source_id;
  if owner_id is null then raise exception 'Source not found'; end if;

  select encrypted_credentials::uuid into secret_id
  from private.source_secrets
  where source_id=p_source_id;

  if secret_id is null then
    secret_id=vault.create_secret(
      p_credentials::text,
      null,
      'ApazPlayer IPTV credentials for source '||p_source_id::text
    );
    insert into private.source_secrets(source_id,user_id,encrypted_credentials)
    values(p_source_id,owner_id,secret_id::text);
  else
    perform vault.update_secret(secret_id,p_credentials::text);
    update private.source_secrets set updated_at=now() where source_id=p_source_id;
  end if;
end;
$$;

create or replace function public.read_source_secret(p_source_id uuid)
returns jsonb
language sql
security definer
stable
set search_path=''
as $$
  select decrypted_secret::jsonb
  from private.source_secrets s
  join vault.decrypted_secrets v on v.id=s.encrypted_credentials::uuid
  where s.source_id=p_source_id
$$;

create or replace function private.delete_source_vault_secret()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare secret_id uuid;
begin
  select encrypted_credentials::uuid into secret_id
  from private.source_secrets
  where source_id=old.id;
  if secret_id is not null then delete from vault.secrets where id=secret_id; end if;
  return old;
end;
$$;

create trigger sources_delete_vault_secret
before delete on public.sources
for each row execute function private.delete_source_vault_secret();

revoke all on function public.store_source_secret(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.read_source_secret(uuid) from public,anon,authenticated;
grant execute on function public.store_source_secret(uuid,jsonb) to service_role;
grant execute on function public.read_source_secret(uuid) to service_role;
revoke all on function private.delete_source_vault_secret() from public,anon,authenticated;
