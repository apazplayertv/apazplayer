# ApazPlayer LG webOS — première version pour C1

Paquet autonome ciblant **webOS 6 / LG C1 (2021)**. L'interface est transpilée pour
Chromium 79 et le service local pour Node.js 8. Le paquet contient les deux composants ;
aucun hébergement web ni service sur le PC n'est utilisé pendant la lecture.

## Construire

Depuis la racine : `npm ci`, puis `npm run webos:build`.
Les outils de développement sont figés dans le verrou npm. Le paquet final se trouve
dans `livraison/lg/fr.apaz.player_0.1.0_all.ipk`.
La préparation ne copie que les scripts publics, CSS, icônes et la bibliothèque officielle
webOSTV.js 1.2.13 (licence Apache incluse). Aucun compte, clé TV ou fichier privé n'est embarqué.

## Installer sur la C1

1. Ouvrir Developer Mode sur la TV et se connecter avec un compte **LG Developer**.
2. Activer Dev Mode Status, accepter le redémarrage si demandé, puis rouvrir Developer Mode.
3. Vérifier le temps de session et activer Key Server.
4. TV et PC sur le même réseau. La cible préparée est `apaz-c1`, à `192.168.1.80:9922`.
5. Depuis PowerShell : `.\webos\install.ps1`. Saisir la Passphrase TV à l'invite de l'outil LG.

Le script installe le paquet et lance l'application. Il ne demande pas le mot de passe
du compte LG. La clé développeur reste dans l'emplacement local géré par les outils LG.
Une installation Developer Mode est temporaire : prolonger la session depuis l'application
Developer Mode. Ce canal n'est pas une distribution définitive via le store LG.

## Fonctionnement

- Sources Xtream, reconnaissance des liens get.php et playlists M3U par URL.
- Appels fournisseur par service Node local, sans dépendre du CORS d'un fournisseur.
- Catalogue paginé, films, séries, saisons, recherche, favoris, thèmes et historique.
- Import VOD par catégories si la réponse globale est trop volumineuse ; progression
  dans l'interface. Les catalogues sont conservés en mémoire pendant la session d'application
  et rechargés depuis le fournisseur au prochain lancement. Les imports interrompus ne
  disposent pas encore des checkpoints sur disque de l'édition Windows.
- Identifiants sauvegardés dans une collection DB8 détenue par le service, sous forme
  AES-256-GCM. La clé est stockée dans la même collection privée : ce mécanisme ne constitue
  pas un coffre matériel équivalent à Android Keystore. Le service refuse les autres appelants.
  Aucun identifiant fournisseur n'est enregistré dans localStorage.
- Les images sont téléchargées avec une limite et renvoyées en données raster, sans
  communiquer leurs adresses à l'interface.
- Lecteur vidéo webOS en plein écran, commandes superposées, pistes exposées par la TV,
  reprise, épisode suivant et enchaînement facultatif. Pour le direct Xtream, HLS est essayé
  en premier puis TS si l'ouverture échoue. Aucun transcodage de codecs incompatibles.
- Magic Remote : flèches/OK, pointeur, Retour (code 461). À la racine, le retour système LG
  garde son comportement de sortie. Le clavier virtuel LG s'ouvre selon les règles de la TV.

Une réponse est limitée à 32 Mo décompressés et un catalogue à 150 000 entrées.
Les sources M3U sont affichées dans TV en direct, sans classification automatique VOD.
La lecture dépend des codecs de la C1, de la disponibilité du fournisseur et de sa limite
de connexions. Ce paquet est destiné à la validation sur la TV avant toute diffusion publique.

## Vérifier

`npm run test:webos` vérifie le dépôt de sources, le réseau, DB8, les droits d'appelants
et l'interface empaquetée avec un fournisseur de contrôle. Une vidéo locale vérifie la taille
du lecteur, les commandes masquées, l'historique et le passage à l'épisode suivant.
Ces tests utilisent le moteur du navigateur PC ; ils ne certifient pas le décodage matériel LG,
les permissions DB8 réelles ni le comportement du clavier sur la C1.

Références LG : [moteurs web](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine),
[services JS](https://webostv.developer.lge.com/develop/guides/js-service-basics),
[installation Developer Mode](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app).
