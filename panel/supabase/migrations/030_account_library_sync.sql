-- V2 Cross-Device Library Sync (Continue Watching, Favorites, Recents)
-- Additive migration: strictly scoped to linked accounts in apaz_accounts.

CREATE TABLE IF NOT EXISTS public.account_library_state (
  account_id uuid PRIMARY KEY REFERENCES public.apaz_accounts(id) ON DELETE CASCADE,
  my_list jsonb NOT NULL DEFAULT '[]'::jsonb,
  live_favorites jsonb NOT NULL DEFAULT '[]'::jsonb,
  watch_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  resume_positions jsonb NOT NULL DEFAULT '{}'::jsonb,
  series_progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.account_library_state ENABLE ROW LEVEL SECURITY;

-- Service role only (same access model as account_playlists)
DROP POLICY IF EXISTS "service_role_all_account_library_state" ON public.account_library_state;
CREATE POLICY "service_role_all_account_library_state"
  ON public.account_library_state
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.account_library_state TO service_role;
