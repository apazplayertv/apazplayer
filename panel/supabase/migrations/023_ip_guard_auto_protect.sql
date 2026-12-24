-- ============================================================================
-- ApazPlayer Panel — Cyber-Security Auto-Protection (023)
-- Active le blocage réel sur /api/v1/device/handshake par défaut afin que
-- le mode "Blocage actif" couvre réellement le handshake (plus de would_block
-- silencieux sur les IP marquées ABUSER / DATACENTER / VPN / PROXY / TOR).
-- ============================================================================

alter table public.ip_guard_settings
  alter column protect_handshake set default true;

update public.ip_guard_settings
set protect_handshake = true,
    updated_at = now()
where id = 1
  and protect_handshake = false;
