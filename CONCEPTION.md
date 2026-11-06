# ApazPlayer — base de conception

Document de travail du 6 novembre 2026, fondé sur l'analyse des APK STZ Player et MediaPlayerIbo fournis. L'interface dans `design/` est maintenant reliée à un service local Windows d'import M3U/Xtream (`server.py`). La connexion, le catalogue et la sauvegarde chiffrée sont opérationnels ; les intégrations de lecture TV restent à construire. Voir `README.md` pour lancer et tester.

## Objectif confirmé

Construire ApazPlayer pour **Android TV, Samsung Tizen et LG webOS**, avec une interface cohérente et un moteur de lecture adapté à chaque plateforme. Reprendre les usages utiles des deux références en développant notre propre code et notre identité visuelle.

Les modèles et années de téléviseurs à prendre en charge restent à fixer. La compatibilité ne doit pas être annoncée pour toutes les générations avant des essais sur les appareils concernés.

## Ce que nous retenons des références

| Inspiration | Décision produit | Résultat attendu |
| --- | --- | --- |
| STZ : interface web et adaptateurs TV | Partager l'interface et la logique de catalogue entre plateformes | Éviter de maintenir trois produits visuellement différents |
| STZ et IBO : catalogue complet | Direct, films, séries, EPG, favoris et reprise | Retrouver les usages essentiels dans un ensemble cohérent |
| IBO : commandes TV et réorganisation | Focus centralisé, retour prévisible, classement des favoris et catégories | Utiliser l'application sans souris ni gestes tactiles |
| IBO : réglages direct / VOD | Profils de lecture séparés derrière une API commune | Adapter les comportements de reprise et les réglages selon l'usage |
| IBO : données et interface locales | Embarquer l'interface et conserver un catalogue en cache | Ouvrir l'application et consulter les données déjà chargées même si la configuration distante répond mal |
| Les deux : activation par appareil | Prévoir une couche de droits indépendante du fournisseur | Séparer la licence ApazPlayer de la disponibilité de la playlist |

Un téléchargement vidéo en direct nécessite toujours un accès au fournisseur. Le cache du catalogue et des préférences n'offre pas une lecture vidéo hors ligne.

## Architecture proposée

```mermaid
flowchart TD
    UI[Interface TV commune : HTML, CSS, TypeScript] --> CORE[Catalogue, navigation, favoris et reprise]
    CORE --> CONTRACT[API de lecture et de stockage commune]
    CONTRACT --> ANDROID[Android TV : coque Kotlin et Media3]
    CONTRACT --> SAMSUNG[Samsung Tizen : AVPlay]
    CONTRACT --> LG[LG webOS : pipeline vidéo webOS]
    CORE --> PROVIDERS[Connecteurs M3U et Xtream]
    CORE --> API[Service ApazPlayer : appairage et droits si nécessaires]
```

### Interface commune

HTML/CSS et TypeScript, avec des composants adaptés à une utilisation à distance. Le choix définitif de bibliothèque d'interface dépendra du budget de mémoire et des générations de TV ciblées ; aucun framework n'est imposé par les APK analysés.

Les fichiers de l'interface sont inclus dans chaque version distribuée. Les données et la configuration du produit passent par HTTPS. Une panne du serveur de configuration doit laisser accessibles les écrans locaux et les préférences déjà chargées.

La navigation suit des actions communes : haut, bas, gauche, droite, valider, retour, lecture/pause et changement de chaîne. Chaque plateforme traduit sa télécommande vers ces actions. L'appui long est un raccourci complémentaire ; les actions importantes restent accessibles par un menu visible.

### Adaptateurs de lecture

| Plateforme | Intégration proposée | Référence officielle |
| --- | --- | --- |
| Android TV | Kotlin et AndroidX Media3/ExoPlayer ; interface commune dans une WebView contrôlée | [Media3 ExoPlayer](https://developer.android.com/media/media3/exoplayer) |
| Samsung Tizen | Application web et API AVPlay | [Playback Using AVPlay](https://developer.samsung.com/smarttv/develop/guides/multimedia/media-playback/using-avplay.html) |
| LG webOS | Application web et lecteur HTML5/pipeline webOS, enrichi selon les capacités du modèle | [Web API and Web Engine](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine), [MediaPlayback](https://github.com/webOS-TV-app-samples/MediaPlayback) |

L'API commune expose les actions de base : charger un média, lire, mettre en pause, arrêter, avancer, lire la position, sélectionner une piste et remonter les erreurs. Chaque adaptateur déclare ses capacités : changement de piste, sous-titres, recherche temporelle, vitesse et autres options. L'interface affiche les réglages effectivement disponibles.

Les lecteurs VLC/IJK présents dans les APK Android ne deviennent pas automatiquement disponibles sur Samsung ou LG. Les codecs, conteneurs, sous-titres et comportements de lecture sont liés aux moteurs et aux modèles de téléviseurs. Les spécifications LG décrivent notamment des limites dépendant du système : [Streaming Protocol and DRM](https://webostv.developer.lge.com/develop/specifications/streaming-protocol-drm).

Une interface commune réduit le travail partagé ; elle ne supprime ni les trois intégrations vidéo, ni les trois paquets de distribution, ni les essais par plateforme.

### Catalogue et réseau

Deux connecteurs alimentent un modèle commun :

- M3U : téléchargement, parsing, catégories, identifiants de chaînes et associations au guide quand les données le permettent.
- Xtream : authentification fournisseur, catégories, direct, films, séries, épisodes et EPG.

Le catalogue utilise des identifiants stables incluant la source, afin que deux fournisseurs possédant le même numéro de chaîne ne mélangent pas les favoris et historiques. Les listes et grilles doivent charger ou afficher les éléments progressivement ; éviter de créer des milliers d'éléments visuels simultanément.

La couche réseau est propre à chaque plateforme. Sur Android, un pont natif peut assurer les appels autorisés. Sur les plateformes web TV, il faut tester les restrictions d'origine, TLS et les en-têtes exigés par les fournisseurs. Si une médiation serveur est nécessaire au catalogue, elle doit être explicite et isolée. Le service ApazPlayer ne doit pas relayer toutes les vidéos par défaut.

Pour les fournisseurs proposant du HTTP historique, étudier séparément la compatibilité des flux. Cela ne justifie pas de distribuer le code d'ApazPlayer ou ses services d'activation en HTTP.

### Données locales et sessions

Abstraire le stockage plutôt que lier le code commun à SQLite ou à localStorage. L'adaptateur local conserve les préférences, favoris, historique, reprise et cache du catalogue. Les identifiants fournisseur et jetons de session sont traités séparément des préférences non sensibles. Les possibilités de protection des secrets diffèrent selon les plateformes ; ne pas promettre une protection équivalente à un coffre Android sur toutes les TV.

Une mise à jour de playlist conserve les favoris lorsque les identifiants permettent de reconnaître les mêmes contenus. Une suppression de source ne doit pas supprimer les données des autres sources.

### Service ApazPlayer

L'activation payante et le portail de gestion ne sont pas encore des exigences confirmées. Prévoir des interfaces permettant de les ajouter, sans bloquer le premier lecteur sur leur implémentation.

Si ce modèle est retenu, le service gère l'appairage d'appareil, les sessions, les droits, les dates d'expiration et une éventuelle synchronisation. Le serveur décide des droits commerciaux. L'expiration de la licence ApazPlayer et l'expiration du compte fournisseur restent deux états distincts.

L'appairage par QR code ou code temporaire permettrait de saisir une longue URL depuis un téléphone plutôt que sur la télécommande. C'est une amélioration proposée pour ApazPlayer, pas une fonction démontrée sur les deux APK.

## Écrans et usages de la première version

1. **Sources** : ajouter un compte Xtream ou une URL M3U, choisir une source et actualiser son catalogue.
2. **Accueil** : reprendre un contenu, retrouver les favoris et accéder à Direct, Films et Séries.
3. **Direct** : catégories, liste de chaînes, programme en cours et suivant ; lecture en plein écran avec retour à la position de navigation précédente.
4. **Films et séries** : grilles, recherche, fiche de contenu et sélection des épisodes.
5. **Lecteur** : lecture/pause selon le flux, progression VOD, pistes disponibles, sous-titres et paramètres utiles.
6. **Favoris et reprise** : ajout/retrait, classement et reprise indépendante par source et contenu.
7. **Paramètres** : source, langue, préférences de lecture et contrôle parental.

Le guide complet en grille, les replays et le contrôle parental étendu peuvent arriver dans une seconde étape après validation de la lecture de base sur les trois plateformes. La présence de replays dans l'interface dépend des capacités réellement proposées par la source.

## Ordre de construction proposé

### Étape 1 — Prouver la lecture sur les trois plateformes

Créer un petit écran partagé, les trois adaptateurs et un jeu de médias de test. Valider lecture HLS, VOD, télécommande, retour, arrêt et reprise de l'application. Fixer ensuite les versions minimales de TV réellement testées.

Cette étape précède la finition graphique : une belle interface ne résout pas une incompatibilité de codec ou de protocole.

### Étape 2 — Construire un parcours de bout en bout

Ajouter une source, charger les catégories, sélectionner une chaîne, lire, revenir à la liste puis mettre en favori. Ce parcours doit fonctionner sur Android TV, Samsung et LG avant d'étendre le catalogue.

### Étape 3 — Étendre le produit

Ajouter films/séries, reprise, recherche, gestion des pistes et cache. Puis EPG étendu, replays et réorganisation. Le modèle d'activation et le portail sont ajoutés si le projet les retient.

### Étape 4 — Mesurer et préparer la distribution

Mesurer démarrage, premier affichage vidéo, changement de chaîne, navigation sur grands catalogues, mémoire et récupération après interruption réseau. Préparer les paquets et les validations propres aux plateformes visées. Aucun résultat de ces tests n'existe encore.

## Critères de validation

| Cas | Résultat attendu |
| --- | --- |
| Navigation à la télécommande | Tous les contrôles essentiels sont accessibles, le focus est visible et le retour conserve le contexte |
| Playlist importante | Affichage progressif, navigation utilisable, absence de blocage lors de l'import |
| Flux indisponible | Erreur compréhensible et retour possible, sans boucle de rechargement de toute l'application |
| Reconnexion réseau | Récupération contrôlée sans perdre les préférences ni lancer plusieurs lectures simultanées |
| Reprise VOD | Position persistante, proposition de reprendre ou recommencer |
| Plusieurs fournisseurs | Historiques et favoris rattachés à la bonne source |
| Arrêt ou mise en veille | Libération du lecteur et retour dans un état connu |
| Formats et pistes | Options affichées selon les capacités testées de la TV et du flux |
| Serveur ApazPlayer temporairement indisponible | Interface locale accessible ; règles de droits éventuelles définies séparément |

Les mesures doivent utiliser les mêmes médias et scénarios sur les différents appareils. Ne pas attribuer aux moteurs des écarts provenant du réseau ou du fournisseur.

## Structure de projet proposée

```text
ApazPlayer/
  apps/tv-ui/                 interface commune
  packages/catalog/          modèles, M3U, Xtream et EPG
  packages/navigation/       focus et actions de télécommande
  packages/player-contract/  commandes, états, événements et capacités
  packages/storage-contract/ préférences, catalogue et sessions
  platforms/android/         coque Kotlin et Media3
  platforms/tizen/           AVPlay et intégration Samsung
  platforms/webos/           intégration LG
  services/                  appairage et droits, si retenus
  docs/                      décisions, tests et compatibilité
```

Cette arborescence est une proposition. Le dossier `design/` contient une première maquette locale, sa notice et sa direction graphique ; le code de production correspondant aux packages et plateformes ci-dessus reste à créer.

## Décisions ouvertes avant développement complet

- Modèles et générations Samsung/LG disponibles pour tester, et appareils Android TV de référence.
- Application gratuite, licence payante ou autre modèle ; durée éventuelle d'essai.
- Portail de gestion des playlists et synchronisation entre appareils.
- Direction graphique d'ApazPlayer.

Les trois plateformes ciblées sont confirmées. Les autres sujets n'empêchent pas de préparer la maquette et la preuve de lecture ; ils ne doivent pas être transformés en choix définitifs sans contexte supplémentaire.
