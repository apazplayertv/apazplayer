create index user_settings_active_source_idx
on public.user_settings(active_source_id,user_id)
where active_source_id is not null;
