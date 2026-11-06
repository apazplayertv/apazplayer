create policy "source_secrets_deny_all"
on private.source_secrets
for all
to public
using (false)
with check (false);

create index source_secrets_user_id_idx
on private.source_secrets(user_id);

create index media_items_source_user_idx
on public.media_items(source_id,user_id);

drop index if exists public.favorites_media_id_idx;
create index favorites_media_user_idx
on public.favorites(media_id,user_id);

drop index if exists public.watch_progress_media_id_idx;
create index watch_progress_media_user_idx
on public.watch_progress(media_id,user_id);
