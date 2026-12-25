-- ============================================================================
-- ApazPlayer Panel — IP Guard Customer-Safe Defaults (029)
-- Désactive le blocage automatique datacenter/proxy/vpn/abuser et handshake
-- afin de ne jamais bloquer les clients légitimes (VPN, CGNAT mobile 4G/5G,
-- FAI résidentiels mal classifiés par ipapi.is).
-- Les protections réelles (Turnstile, rate-limit, Tor, bogon, crawler, gov,
-- et règles manuelles) restent actives.
-- ============================================================================

alter table public.ip_guard_settings
  alter column block_datacenter set default false,
  alter column block_proxy set default false,
  alter column block_vpn set default false,
  alter column block_abuser set default false,
  alter column protect_handshake set default false;

update public.ip_guard_settings
set block_datacenter = false,
    block_proxy = false,
    block_vpn = false,
    block_abuser = false,
    protect_handshake = false,
    updated_at = now()
where id = 1;
