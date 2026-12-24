-- ============================================================================
-- Migration 025 : Restaurer les droits service_role sur rpc_fulfill_payment
--                 et processed_webhook_events (régression migration 008)
-- ============================================================================
-- La migration 008 a révoqué les droits de PUBLIC sur rpc_fulfill_payment et
-- processed_webhook_events sans accorder explicitement EXECUTE/ALL à
-- service_role, provoquant une erreur 42501 ("permission denied") dans les
-- webhooks Stripe / PayPal.

grant all on table public.processed_webhook_events to service_role;
grant execute on function public.rpc_fulfill_payment(uuid, text, text) to service_role;
grant execute on function public.rpc_activate_device_with_credits(uuid, text, text, text, text) to service_role;
grant execute on function public.rpc_transfer_mac_license(uuid, text, text, text, text, text) to service_role;
