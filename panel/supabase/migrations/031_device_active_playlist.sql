-- Active playlist telemetry (name/id only, zero URLs, zero credentials, zero content titles)
-- Allows panel.apazplayer.com/admin to display which playlist a device is currently using.

ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS active_playlist_id TEXT
    CHECK (active_playlist_id IS NULL OR char_length(active_playlist_id) <= 64),
  ADD COLUMN IF NOT EXISTS active_playlist_name TEXT
    CHECK (active_playlist_name IS NULL OR char_length(active_playlist_name) <= 64);

COMMENT ON COLUMN public.devices.active_playlist_id IS 'Optional active playlist identifier (UUID or local id) reported by the player heartbeat.';
COMMENT ON COLUMN public.devices.active_playlist_name IS 'Optional display name of the active playlist (max 64 chars, no URL/credentials).';
