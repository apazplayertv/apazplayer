create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (char_length(username) between 2 and 32),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_lower_key on public.profiles(lower(username));

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 80),
  source_type text not null check (source_type in ('m3u','xtream')),
  provider_host text,
  sync_status text not null default 'pending' check (sync_status in ('pending','syncing','ready','error')),
  channel_count integer not null default 0 check (channel_count >= 0),
  movie_count integer not null default 0 check (movie_count >= 0),
  series_count integer not null default 0 check (series_count >= 0),
  last_error text,
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);
create index sources_user_id_idx on public.sources(user_id);

create table private.source_secrets (
  source_id uuid primary key references public.sources(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  encrypted_credentials text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_id,user_id)
);
revoke all on all tables in schema private from public, anon, authenticated;

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('channels','movies','series','episodes')),
  provider_id text not null,
  parent_provider_id text,
  title text not null,
  category text not null default 'Autres',
  poster_url text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (source_id,kind,provider_id)
);
create index media_items_browse_idx on public.media_items(user_id,source_id,kind,category);
create index media_items_title_idx on public.media_items using gin (to_tsvector('simple',title));

create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  media_id uuid not null references public.media_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id,media_id)
);

create table public.watch_progress (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  media_id uuid not null references public.media_items(id) on delete cascade,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id,media_id)
);

alter table public.profiles enable row level security;
alter table public.sources enable row level security;
alter table public.media_items enable row level security;
alter table public.favorites enable row level security;
alter table public.watch_progress enable row level security;

create policy "profiles_select_own" on public.profiles for select using (id=auth.uid());
create policy "profiles_update_own" on public.profiles for update using (id=auth.uid()) with check (id=auth.uid());
create policy "sources_select_own" on public.sources for select using (user_id=auth.uid());
create policy "sources_insert_own" on public.sources for insert with check (user_id=auth.uid());
create policy "sources_update_own" on public.sources for update using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "sources_delete_own" on public.sources for delete using (user_id=auth.uid());
create policy "media_select_own" on public.media_items for select using (user_id=auth.uid());
create policy "favorites_all_own" on public.favorites for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "progress_all_own" on public.watch_progress for all using (user_id=auth.uid()) with check (user_id=auth.uid());

create or replace function public.touch_updated_at() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.updated_at=now(); return new; end;
$$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger sources_touch before update on public.sources for each row execute function public.touch_updated_at();

create or replace function public.create_profile_for_new_user() returns trigger language plpgsql security definer set search_path='' as $$
declare requested text; final_name text;
begin
  requested=trim(coalesce(new.raw_user_meta_data->>'username',''));
  if requested !~ '^[[:alnum:]][[:alnum:] ._-]{1,31}$' then requested='Utilisateur'; end if;
  final_name=left(requested,25);
  if exists(select 1 from public.profiles where lower(username)=lower(final_name)) then final_name=left(final_name,25)||'-'||substr(new.id::text,1,6); end if;
  insert into public.profiles(id,username) values(new.id,final_name);
  return new;
end;
$$;
create trigger auth_user_profile after insert on auth.users for each row execute function public.create_profile_for_new_user();
