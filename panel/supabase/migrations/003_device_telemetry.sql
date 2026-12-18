-- Télémétrie technique non-personnelle (pays, ville approximative, modèle matériel, nb connexions)
ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS device_model TEXT,
  ADD COLUMN IF NOT EXISTS handshake_count INTEGER NOT NULL DEFAULT 1;
