# ApazPlayer

## Service en ligne et synchronisation

La version web utilise Supabase Auth et synchronise par compte les sources, la source active, Ma liste, la progression et l’historique. Un même compte retrouve donc son espace sur ordinateur, tablette ou téléphone. Chaque table utilisateur est protégée par RLS ; les identifiants Xtream et les URL privées M3U sont stockés séparément dans Supabase Vault, chiffrés au repos, et ne sont jamais enregistrés dans `localStorage`, dans les tables publiques ou dans Git.

Le catalogue est importé par la fonction Supabase `iptv-api`. Une actualisation conserve les identifiants internes des contenus encore disponibles afin de ne pas perdre les favoris ou les reprises. Sur le service web, une playlist M3U doit être ajoutée par URL ; l’import d’un fichier local reste réservé aux applications installées.

La lecture web directe dépend des formats, de HTTPS et des autorisations CORS du fournisseur. Les flux HLS et les vidéos compatibles navigateur peuvent être lus en ligne. L’APK final utilisera un moteur natif pour les flux HTTP, MPEG-TS et codecs non pris en charge par les navigateurs.

## Prototype local Windows

## Administration web

L’espace `/admin` est réservé aux comptes inscrits dans `admin_members`. L’API `admin-api` vérifie le jeton auprès de Supabase Auth, l’adresse confirmée, l’appartenance administrateur et l’existence de la session sur chaque appel. Les clés serveur restent dans la fonction Supabase. Les tables de rôles et de journal ne sont pas accessibles aux clients ordinaires.

Cette première version fournit les compteurs globaux, les listes paginées d’utilisateurs, la création de comptes à confirmer, les fiches avec sources, favoris et lectures récentes, les sessions Auth, les événements disponibles et les actions de suspension/réactivation. Elle empêche la suspension de son propre compte ou d’un autre administrateur. La suspension bloque les nouvelles connexions et le renouvellement ; un jeton déjà émis peut rester utilisable jusqu’à son expiration.

Les métriques de présence en direct, de qualité vidéo, les graphiques temporels, la gestion de plusieurs rôles et l’enrôlement MFA dans le dashboard restent à développer. Les listes de sources et de journal affichent les 100 et 50 dernières entrées respectivement. Les événements Auth dépendent de leur conservation dans Supabase.

Vérification des refus d’accès : `node --test tests/admin-api.test.mjs`.

**APK Android autonome disponible :** voir [le projet Android](android/README.md) et `livraison/ApazPlayer-0.1.0-test.apk`. Chaque téléphone ajoute ses propres sources et lit directement les flux, sans PC. Les sections ci-dessous décrivent le prototype Windows séparé.

Le prototype permet maintenant de vérifier une source M3U/Xtream et d'importer son catalogue. La lecture intégrée est disponible sur le PC via FFmpeg. Les paquets Android TV/Samsung/LG restent à développer.

## Démarrer sous Windows

Pour utiliser un téléphone sur le même Wi-Fi : lancer `Lancer-ApazPlayer-Mobile.cmd`, puis suivre [le guide mobile](MOBILE.md). Ce mode partage le service du PC et demande un code d’appairage.

Depuis ce dossier :

```powershell
python server.py
```

Le plus simple : double-cliquer sur `Lancer-ApazPlayer.cmd`. Ce lanceur démarre le service en arrière-plan puis ouvre la bonne adresse dans le navigateur. Il réutilise le service déjà lancé. Python 3.10 ou plus récent suffit ; aucun paquet supplémentaire n'est requis.

Ouvrir ensuite [ApazPlayer](http://127.0.0.1:4174/). Avec `python server.py`, garder la console ouverte ; avec le lanceur, le service reste en arrière-plan. L'ouverture directe d'`index.html` ne permet pas d'ajouter des sources et affiche désormais un avertissement avec l'adresse correcte. Un ancien serveur `python -m http.server` ne fournit pas l'API des sources et doit être arrêté s'il occupe le même port.

## Ajouter une source

1. Ouvrir **Sources → Ajouter une source**.
2. Choisir **Playlist M3U** ou **Compte Xtream**.
3. Pour M3U : coller l'URL complète de la playlist ou sélectionner un fichier local. Pour Xtream : saisir serveur et port, utilisateur et mot de passe.
4. Cliquer sur **Vérifier et ajouter**. La connexion et l'import peuvent prendre jusqu'à environ une minute.
5. Les chaînes / entrées reçues apparaissent dans **Direct**, avec recherche, filtre par catégorie, tri et pagination.

La rubrique Sources permet d'activer une autre source, d'actualiser son catalogue ou de la retirer. Une connexion refusée ou un import invalide ne remplace pas une source déjà enregistrée.

## Périmètre actuel

- Import M3U distant et fichier local, noms Unicode, catégories, liens relatifs pour les playlists distantes et déduplication des URL.
- Connexion Xtream, vérification de l'état du compte, chaînes du direct et catégories.
- Catalogues conservés après fermeture ou redémarrage du service.
- 50 chaînes par page, recherche et tri côté serveur pour éviter de créer des milliers de boutons simultanément.
- Les flux HLS individuels sont distingués des playlists de chaînes : un lien vidéo `.m3u8` seul ne constitue pas une source M3U de catalogue.
- Import limité à 64 Mo et 150 000 entrées. Les entrées vidéo non HTTP/HTTPS sont ignorées.
- Les films et séries Xtream sont chargés à l’ouverture de leur rubrique, sauvegardés chiffrés et affichés par pages de 36 titres avec catégories, recherche et tri. Les fiches et épisodes sont chargés à la demande. Les affiches passent par le service local. Le lecteur intégré est disponible (voir ci-dessous). L’EPG réel reste à intégrer. La rubrique Ma liste permet de conserver des films et séries réels. Les écrans fictifs sont séparés du catalogue réel.

## Sauvegarde et confidentialité

Le service écoute uniquement sur `127.0.0.1`. Les requêtes au fournisseur passent par ce service local ; aucun proxy public n'est utilisé. Les certificats HTTPS restent vérifiés.

La totalité des sources, identifiants, liens vidéo et catalogues est chiffrée avec Windows DPAPI dans `.local/sources.bin`, sous le compte Windows courant. Les identifiants et les liens vidéo ne sont pas renvoyés par l'API du catalogue ni placés dans localStorage. Celui-ci conserve l’identifiant de la source active, l’état de démonstration, Ma liste et l’historique de lecture (identifiants internes, titres et positions, sans lien vidéo ni identifiant fournisseur).

DPAPI protège la sauvegarde au repos ; le service doit déchiffrer les données en mémoire pour contacter le fournisseur. Ne pas envoyer le dossier `.local` lors du partage du projet. Ce service est un outil de développement local Windows, pas un serveur destiné à être publié sur Internet.

## Tests

```powershell
python -m unittest discover -s tests -v
```

Les tests utilisent un fournisseur HTTP fictif local, sans compte réel. Ils couvrent les deux imports, les refus d'accès, les playlists invalides, la compression gzip, la pagination, la recherche, la persistance chiffrée, l'actualisation, les doublons et la suppression.

Pour un essai manuel sans fournisseur :

```powershell
python tests/provider_fixture.py
```

Ce serveur de test expose `http://127.0.0.1:4189/playlist.m3u` et un compte Xtream sur `http://127.0.0.1:4189/xtream`, avec l'utilisateur fictif `test user&` et le mot de passe fictif `test p&ss+#`. Les flux de cette fixture ne sont pas lisibles ; ils servent exclusivement à vérifier le catalogue.

## Lecteur intégré local

Les chaînes s’ouvrent en cliquant sur leur nom. Pour les films, ouvrir la fiche puis « Lire le film ». Pour les séries, sélectionner une saison puis « Lire » sur l’épisode. Le lecteur propose pause/reprise, volume, plein écran, reprise de position et saut de dix secondes pour les films/épisodes. Fermer le lecteur arrête le flux et son traitement local. Une seule lecture est active à la fois.

Cette version utilise FFmpeg installé sur le PC pour adapter les flux en HLS H.264/AAC stéréo, en 720p maximum, puis hls.js embarqué localement (licence MIT dans design/vendor). Elle consomme du CPU et demande quelques secondes de préparation, notamment après un déplacement dans une vidéo. Les identifiants du fournisseur restent côté service ; seules les URL locales de segments sont transmises au navigateur. Les segments temporaires sont nettoyés à l’arrêt. Le direct reprend au bord du direct après une pause et n’offre pas de retour en arrière sans replay.

La 4K native, le HDR, le choix des pistes audio et les sous-titres ne sont pas encore intégrés. Cette lecture locale Windows ne valide pas encore les moteurs Android, Tizen et webOS.

La lecture privilégie désormais la stabilité : préparation anticipée de 30 secondes pour les films/épisodes, réserve initiale de 10 secondes (12 pour le direct), fenêtre de segments d’environ 90 secondes et débit vidéo plafonné à 5 Mbit/s. La réserve dépend du débit du fournisseur et de la puissance du PC. Le direct démarre avec davantage de retard pour absorber les variations. Deux redémarrages automatiques au maximum sont tentés après un blocage prolongé ; une panne persistante reste signalée. Ces réglages ne garantissent pas l’absence de coupure si la source ne fournit plus les données.

## Expérience cinéma

L’accueil de la source active propose une sélection de ses premiers films et séries, des rangées horizontales, Ma liste et les dernières lectures. La sélection suit l’ordre du fournisseur : elle ne prétend pas être une recommandation personnalisée. La recherche de l’en-tête interroge films, séries et chaînes. Les fiches donnent accès au lecteur, aux saisons et à Ma liste.

Dans le prototype Windows local, Ma liste et l’historique restent propres au navigateur. Sur le service en ligne, ils sont synchronisés par Supabase avec la progression de lecture. L’historique est créé lorsque la lecture est préparée.
