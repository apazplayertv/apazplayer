-- Persistent tracking of whether an admin support message was sent by email to the client
ALTER TABLE public.support_messages
  ADD COLUMN IF NOT EXISTS emailed_at timestamptz,
  ADD COLUMN IF NOT EXISTS emailed_to text;
