-- 037_family_profiles_state.sql
-- Purely additive migration for Netflix-style Family Profiles with custom avatars.
-- Does NOT alter any existing column, constraint, or RLS policy.
-- Existing apps calling /api/v1/device/library without ?profile= continue reading/writing
-- the exact same top-level columns (Principal profile) with zero breaking changes.

ALTER TABLE IF EXISTS public.account_library_state
  ADD COLUMN IF NOT EXISTS profiles_state jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Create public-read storage bucket for small square 256x256 profile avatars.
-- Writes are performed exclusively server-side with the service role key.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-avatars',
  'profile-avatars',
  true,
  524288,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;
