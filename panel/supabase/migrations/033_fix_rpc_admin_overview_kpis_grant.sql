-- ============================================================================
-- Migration 033 : Restaurer les droits service_role sur rpc_admin_overview_kpis
--                 (régression migrations 009 et 022)
-- ============================================================================
-- Les migrations 009 et 022 ont révoqué EXECUTE sur rpc_admin_overview_kpis()
-- pour public, anon et authenticated sans accorder explicitement EXECUTE à
-- service_role, provoquant une erreur 42501 ("permission denied") dans
-- /api/admin/overview et un fallback sur allDevices.length plafonné à 300.

grant execute on function public.rpc_admin_overview_kpis() to service_role;
