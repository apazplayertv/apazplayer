# Mise en ligne d’ApazPlayer

## Architecture

- **GitHub** versionne uniquement le code et les migrations. Les dossiers `.local`, `.tooling`, les APK, les clés de signature et tous les fichiers `.env` sont exclus.
- **Vercel** construit l’interface depuis `design/` vers `dist/` et hébergera les fonctions serveur.
- **Supabase Auth** gère les comptes. Postgres conserve profils, sources, catalogue, favoris et reprises avec RLS par utilisateur.
- Les identifiants M3U/Xtream seront chiffrés côté serveur avant d’être placés dans `private.source_secrets`. Le navigateur ne recevra jamais la clé de service ni la clé de chiffrement.

## Variables Vercel

Voir `.env.example`. `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` sont publiques. `SUPABASE_SERVICE_ROLE_KEY` et `IPTV_CREDENTIALS_KEY` sont strictement serveur.

## Séquence de raccordement

1. Créer ou sélectionner le projet Supabase, puis `npx supabase login` et `npx supabase link --project-ref ...`.
2. Vérifier la migration avec `npx supabase db push --dry-run --remote`, puis l’appliquer après validation.
3. Relier le dépôt GitHub privé à Vercel.
4. Ajouter les quatre variables dans Vercel pour Development, Preview et Production.
5. Déployer d’abord une Preview et vérifier `/api/health` avant la Production.

Le serveur Python actuel reste le moteur local pendant la migration. Il ne doit pas être considéré comme compatible Vercel : DPAPI, FFmpeg local et fichiers `.local` sont spécifiques au PC.
