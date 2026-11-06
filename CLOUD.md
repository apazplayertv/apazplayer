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

## Lecture web

`POST /api/media` vérifie la session Supabase et résout uniquement un média appartenant à cet utilisateur via `iptv-api`. Pour les sources HTTPS, le lecteur essaie la connexion directe. Le relais Vercel prend en charge les sources HTTP et le repli lorsque la connexion directe échoue.

Le relais utilise des liens chiffrés temporaires, vérifie les destinations et les redirections, transmet les requêtes Range et réécrit les playlists HLS, variantes et clés. `MEDIA_RELAY_SECRET` doit être configuré uniquement côté serveur Vercel. La rotation de ce secret invalide les liens de lecture ouverts. Les transferts vidéo passent dans les quotas de bande passante de l’hébergement.

`web/device-player.js` adapte les conteneurs MKV/TS compatibles vers du MP4 fragmenté sur l’appareil avec Mediabunny et Media Source Extensions. Les paquets vidéo et audio sont copiés sans réencodage, avec une mémoire tampon limitée. Les codecs absents du navigateur ne deviennent pas disponibles grâce à ce changement.

Un fournisseur doit autoriser le point de lecture utilisé. Une limite de connexions occupée, un filtrage d’adresse IP ou un flux indisponible peut empêcher la lecture malgré un catalogue accessible. Les essais de navigateur sur des flux autorisés doivent être distingués des refus du fournisseur sur un compte particulier.
