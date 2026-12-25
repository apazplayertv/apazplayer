-- Device activity validation timestamps & state-transition history
-- Strictly technical telemetry: ZERO stream URLs, ZERO credentials, ZERO content titles.

ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS last_browsing_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_live_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_vod_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_series_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_playback_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_playback_source_type TEXT
    CHECK (last_playback_source_type IS NULL OR last_playback_source_type IN ('xtream', 'm3u', 'portal'));

COMMENT ON COLUMN public.devices.last_browsing_at IS 'Timestamp of the most recent browsing activity reported by the app.';
COMMENT ON COLUMN public.devices.last_live_at IS 'Timestamp of the most recent live TV playback reported by the app.';
COMMENT ON COLUMN public.devices.last_vod_at IS 'Timestamp of the most recent movie (VOD) playback reported by the app.';
COMMENT ON COLUMN public.devices.last_series_at IS 'Timestamp of the most recent series playback reported by the app.';
COMMENT ON COLUMN public.devices.last_playback_at IS 'Timestamp of the most recent actual playback (live, vod, or series).';
COMMENT ON COLUMN public.devices.last_playback_source_type IS 'Source type used during the most recent actual playback (xtream, m3u, portal).';

CREATE TABLE IF NOT EXISTS public.device_activity_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id UUID NOT NULL REFERENCES public.devices(id) ON DELETE CASCADE,
  live_state TEXT NOT NULL
    CHECK (live_state IN ('idle', 'browsing', 'playing_live', 'playing_vod', 'playing_series')),
  source_type TEXT
    CHECK (source_type IS NULL OR source_type IN ('xtream', 'm3u', 'portal')),
  playlist_name TEXT
    CHECK (playlist_name IS NULL OR char_length(playlist_name) <= 64),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_activity_history_device_started
  ON public.device_activity_history (device_id, started_at DESC);

ALTER TABLE public.device_activity_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.device_activity_history FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.device_activity_history TO service_role;

COMMENT ON TABLE public.device_activity_history IS 'Coarse state-transition history per device (no URLs, credentials, or media titles). Service role only.';
