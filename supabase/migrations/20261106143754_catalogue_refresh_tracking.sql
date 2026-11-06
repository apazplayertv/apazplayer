alter table public.media_items
add column import_token uuid not null default gen_random_uuid(),
add column updated_at timestamptz not null default now();

create index media_items_refresh_idx
on public.media_items(user_id,source_id,kind,import_token);

create trigger media_items_touch
before update on public.media_items
for each row execute function private.touch_updated_at();
