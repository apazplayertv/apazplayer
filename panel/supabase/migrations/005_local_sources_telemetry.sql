-- Télémétrie des sources locales (compteurs uniquement, sans URL ni identifiants)
ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS local_sources_count INTEGER NOT NULL DEFAULT 0 CHECK (local_sources_count >= 0),
  ADD COLUMN IF NOT EXISTS local_xtream_count INTEGER NOT NULL DEFAULT 0 CHECK (local_xtream_count >= 0),
  ADD COLUMN IF NOT EXISTS local_m3u_count INTEGER NOT NULL DEFAULT 0 CHECK (local_m3u_count >= 0);
