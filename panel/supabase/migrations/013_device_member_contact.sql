-- Contact optionnel renseigné par le membre dans l'Espace Membre (/vip)
ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS contact_name TEXT,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS contact_updated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_devices_contact_email
  ON public.devices (lower(contact_email))
  WHERE contact_email IS NOT NULL;
