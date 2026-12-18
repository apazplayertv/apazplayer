# ApazPlayer Panel

Panel officiel de gestion des licences (essai 30 jours, activation MAC + Device Key), gestion à distance des playlists M3U/Xtream, réseau de revendeurs à crédits (modèle IBOSOL) et console Super-Admin.

## Les 3 espaces

- **`/portal`** — Portail Client B2C (`MAC + Device Key` ou scan QR Code) : statut licence, paiement Stripe & PayPal (1 An / À vie), codes Vouchers, gestion chiffrée des playlists M3U & Xtream.
- **`/reseller`** — Panel Revendeurs & Sous-revendeurs B2B : crédits sans expiration (`1 crédit = 1 An`, `2 crédits = À vie`), activation 1 clic + injection playlist, transfert MAC, remplacement DNS en masse, création de sous-revendeurs & transferts de crédits, achat self-service Stripe / PayPal.
- **`/admin`** — Console Super-Admin : KPIs temps réel, conversion essai → payant, gestion des appareils & revendeurs, générateur de codes Vouchers (CSV), édition des tarifs et gestion multi-applications.

## Commandes

```bash
npm install
npm run keygen      # Génère les clés Ed25519, AES-256-GCM et secrets HMAC
npm run dev         # Serveur local http://localhost:3000
npm test            # Tests unitaires crypto & règles métier
npm run typecheck   # Vérification TypeScript strict
npm run build       # Build production Next.js (Vercel)
```

Consultez [DEPLOY.md](DEPLOY.md) pour la mise en ligne complète sur **Supabase + Stripe + PayPal + Vercel**, et [docs/DEVICE_API.md](docs/DEVICE_API.md) pour brancher les lecteurs Windows, Android TV, PS5, Tizen et webOS.
