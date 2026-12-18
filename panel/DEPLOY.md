# Guide de Déploiement — ApazPlayer Panel (Vercel + Supabase + Stripe + PayPal)

Ce guide vous permet de mettre en production le panel complet (Portail Client B2C, Panel Revendeurs B2B et Console Super-Admin) en moins de 10 minutes.

---

## Étape 1 — Base de données Supabase

1. Créez un projet sur [Supabase](https://supabase.com/dashboard).
2. Ouvrez **SQL Editor** et exécutez intégralement le fichier [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql).
3. Dans **Authentication → Users**, créez votre premier compte utilisateur (votre email + mot de passe).
4. Copiez son `User UID` et exécutez cette requête dans le SQL Editor pour le promouvoir **Super-Admin** :

```sql
insert into public.profiles (id, email, display_name, role, credits_balance)
values ('VOTRE-USER-UID', 'votre@email.com', 'Admin ApazPlayer', 'super_admin', 1000)
on conflict (id) do update set role = 'super_admin';
```

5. Dans **Project Settings → API**, notez :
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` *(confidentiel, serveur uniquement)*

---

## Étape 2 — Générer vos clés cryptographiques

Depuis le dossier `ApazPlayer/panel/` :

```bash
npm run keygen
```

Copiez les 5 variables affichées (`LICENSE_ED25519_PRIVATE_KEY_B64`, `LICENSE_ED25519_PUBLIC_KEY_B64`, `PLAYLIST_ENCRYPTION_KEY_HEX`, `SESSION_SECRET_HEX`, `MAC_DERIVATION_SALT`) dans `.env.local` (pour vos tests locaux) et dans les **Environment Variables** de votre projet Vercel.

> Conservez la clé publique Ed25519 affichée : c'est celle que vos applications clientes (Windows, Android TV, PS5, Tizen, webOS) utilisent pour vérifier l'authenticité des licences même hors-ligne.

---

## Étape 3 — Configurer Stripe & PayPal

### Stripe
1. Récupérez votre clé secrète (`STRIPE_SECRET_KEY`).
2. Dans **Stripe Dashboard → Developers → Webhooks**, ajoutez l'endpoint :
   - URL : `https://votre-domaine-panel.com/api/webhooks/stripe`
   - Événement à écouter : `checkout.session.completed`
3. Copiez le **Signing secret** (`whsec_...`) dans `STRIPE_WEBHOOK_SECRET`.

### PayPal
1. Dans [PayPal Developer](https://developer.paypal.com/dashboard/), créez une application REST API (Sandbox pour les tests, puis Live pour la production).
2. Copiez `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` et réglez `PAYPAL_MODE=live` (ou `sandbox`).
3. Créez un Webhook vers `https://votre-domaine-panel.com/api/webhooks/paypal` écoutant `PAYMENT.CAPTURE.COMPLETED`, puis renseignez `PAYPAL_WEBHOOK_ID`.

---

## Étape 4 — Déployer sur Vercel

1. Créez un nouveau projet Vercel pointant sur le dossier `ApazPlayer/panel` (Root Directory = `panel` si le repo est `ApazPlayer`).
2. Ajoutez toutes les variables de `.env.example` dans **Settings → Environment Variables** (y compris `NEXT_PUBLIC_APP_URL=https://panel.apazplayer.com`).
3. Déployez !

---

## Étape 5 — Connecter les applications ApazPlayer

Sur Windows (ou dans vos builds Android TV / PS5 / Tizen / webOS), définissez :

```bash
APAZ_PANEL_URL=https://panel.apazplayer.com
APAZ_LICENSE_PUBLIC_KEY_B64=<votre LICENSE_ED25519_PUBLIC_KEY_B64>
```

Dès le premier lancement, chaque appareil obtient automatiquement :
- son **Adresse MAC virtuelle stable** (liée au matériel)
- sa **Device Key** (6 chiffres)
- son **QR Code** vers le portail B2C
- ses **30 jours d'essai gratuit** contrôlés par l'horloge serveur.
