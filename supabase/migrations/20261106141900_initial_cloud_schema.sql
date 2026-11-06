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
  source_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  encrypted_credentials text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_id,user_id),
  foreign key (source_id,user_id) references public.sources(id,user_id) on delete cascade
);
revoke all on all tables in schema private from public, anon, authenticated;
alter table private.source_secrets enable row level security;

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('channels','movies','series','episodes')),
  provider_id text not null,
  parent_provider_id text,
  title text not null,
  category text not null default 'Autres',
  poster_url text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (source_id,kind,provider_id),
  unique (id,user_id),
  foreign key (source_id,user_id) references public.sources(id,user_id) on delete cascade
);
create index media_items_browse_idx on public.media_items(user_id,source_id,kind,category);
create index media_items_title_idx on public.media_items using gin (to_tsvector('simple',title));

create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  media_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id,media_id),
  foreign key (media_id,user_id) references public.media_items(id,user_id) on delete cascade
);
create index favorites_media_id_idx on public.favorites(media_id);

create table public.watch_progress (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  media_id uuid not null,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id,media_id),
  foreign key (media_id,user_id) references public.media_items(id,user_id) on delete cascade
);
create index watch_progress_media_id_idx on public.watch_progress(media_id);

alter table public.profiles enable row level security;
alter table public.sources enable row level security;
alter table public.media_items enable row level security;
alter table public.favorites enable row level security;
alter table public.watch_progress enable row level security;

create policy "profiles_select_own" on public.profiles for select to authenticated using (id=(select auth.uid()));
create policy "profiles_update_own" on public.profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));
create policy "sources_select_own" on public.sources for select to authenticated using (user_id=(select auth.uid()));
create policy "sources_insert_own" on public.sources for insert to authenticated with check (user_id=(select auth.uid()));
create policy "sources_update_own" on public.sources for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy "sources_delete_own" on public.sources for delete to authenticated using (user_id=(select auth.uid()));
create policy "media_select_own" on public.media_items for select to authenticated using (user_id=(select auth.uid()));
create policy "favorites_all_own" on public.favorites for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy "progress_all_own" on public.watch_progress for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

grant usage on schema public to authenticated;
grant select,update on public.profiles to authenticated;
grant select,insert,update,delete on public.sources to authenticated;
grant select on public.media_items to authenticated;
grant select,insert,update,delete on public.favorites,public.watch_progress to authenticated;
revoke all on public.profiles,public.sources,public.media_items,public.favorites,public.watch_progress from anon;

create or replace function private.touch_updated_at() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.updated_at=now(); return new; end;
$$;
revoke all on function private.touch_updated_at() from public,anon,authenticated;
create trigger profiles_touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger sources_touch before update on public.sources for each row execute function private.touch_updated_at();

create or replace function private.create_profile_for_new_user() returns trigger language plpgsql security definer set search_path='' as $$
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
revoke all on function private.create_profile_for_new_user() from public,anon,authenticated;
create trigger auth_user_profile after insert on auth.users for each row execute function private.create_profile_for_new_user();
