-- Live presence & heartbeat telemetry (strictly technical, zero URLs/credentials/content titles)
-- Allows panel.apazplayer.com/admin to display real-time connected & playing devices.

ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS last_heartbeat_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS live_state TEXT
    CHECK (live_state IS NULL OR live_state IN ('idle', 'browsing', 'playing_live', 'playing_vod', 'playing_series')),
  ADD COLUMN IF NOT EXISTS active_source_type TEXT
    CHECK (active_source_type IS NULL OR active_source_type IN ('xtream', 'm3u', 'portal')),
  ADD COLUMN IF NOT EXISTS live_session_started_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_devices_last_heartbeat_at
  ON public.devices (last_heartbeat_at DESC)
  WHERE last_heartbeat_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_devices_last_seen_at_desc
  ON public.devices (last_seen_at DESC);

COMMENT ON COLUMN public.devices.last_heartbeat_at IS 'Timestamp of the latest foreground heartbeat sent by the player app.';
COMMENT ON COLUMN public.devices.live_state IS 'Current coarse player state without any content title or stream URL.';
COMMENT ON COLUMN public.devices.active_source_type IS 'Current source type in use (xtream, m3u, portal) without credentials or host.';
COMMENT ON COLUMN public.devices.live_session_started_at IS 'Start timestamp of the current continuous foreground session.';
