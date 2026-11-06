# Vérification du parcours Sources

## Accès téléphone et ergonomie — 6 novembre 2026

28 tests réussis après ajout du mode Wi-Fi : accès API/HEAD refusé sans session, appairage et cookie, expiration du code et de la session, limite d’essais, refus Host/Origin invalides (y compris Origin null), refus de l’arrêt du service depuis un téléphone et validation des adresses privées. Le formulaire d’appairage utilise Referrer-Policy same-origin pour conserver un Origin exploitable lors du POST ; le reste de l’application garde no-referrer.

Dans le navigateur de bureau : parcours d’appairage via l’IPv4 Wi-Fi réel du PC réussi, sélection de la source, ouverture d’une fiche et lecture vidéo jusqu’à 52 secondes (readyState 4). Format 390 × 844 : cinq onglets en bas, menu Plus, ouverture/fermeture des sources, formulaire Xtream de 374 px avec champs de 48 px et police de 16 px, grille Films de 36 cartes sur deux colonnes. Lecteur de 371 px, boutons de 46 px ; pause exercée. Format paysage 844 × 390 : lecteur contenu dans la hauteur de l’écran. Capture : design/apercu-mobile.png.

Bascule réelle des lanceurs vérifiée : mode PC seul puis mode Wi-Fi, santé du service cohérente dans les deux cas. Le mode Wi-Fi reste actif pour l’essai utilisateur et la page d’appairage sur PC est disponible. Aucun pare-feu modifié. La taille temporaire du navigateur a été réinitialisée.

Ces tests ne valident ni Safari iOS réel, ni Chrome Android matériel, ni clavier virtuel/encoche, ni interruption par appel ou verrouillage. Le chemin HLS natif et la pause sur visibilitychange sont implémentés mais ces comportements doivent être vérifiés sur les téléphones. Voir MOBILE.md.

Validation du 6 novembre 2026, sans utilisation de compte fournisseur réel.

## Automatique

`python -m unittest discover -s tests -v` : **14 tests réussis** sur Windows, dont le chiffrement et déchiffrement DPAPI effectifs.

Cas couverts : M3U UTF-8 et groupes contenant une virgule ; liens relatifs ; doublons ; rejet HTML, liste vide et flux HLS ; filtrage des protocoles ; normalisation d'adresse Xtream ; import M3U HTTP et gzip ; fichier M3U ; Xtream et caractères réservés ; catégories, recherche et pagination ; compte refusé/expiré ; préservation des données après échec ; actualisation, dédoublonnage et retrait ; contrôle Origin/Host et type de requête.

Les scripts JavaScript passent `node --check`.

## Navigateur

- Ajout M3U via le formulaire : **2 entrées** et leurs catégories affichées ; titre contenant `<test>` rendu comme texte.
- Persistance après rechargement de la page et après redémarrage du service.
- Refus Xtream affiché dans le formulaire, puis nouvel essai possible sans perdre la saisie.
- Ajout Xtream : **130 chaînes**, **2 catégories**, **3 pages**.
- Passage à la page 2 et recherche d'une chaîne unique réussis.
- Actualisation M3U et retrait des deux sources fictives vérifiés.

Les sources fictives ont été retirées. Le serveur du fournisseur fictif est arrêté après les vérifications ; seul le service ApazPlayer doit rester ouvert pour l'essai utilisateur.

## Limites

Les essais prouvent le parcours local avec un fournisseur de test. La réponse d'un fournisseur réel, ses restrictions d'accès et le volume de son catalogue restent à tester par l'utilisateur. Aucune lecture vidéo ni compatibilité TV réelle n'est validée à cette étape.

## Extension films et séries

19 tests réussis, dont pagination et recherche VOD, fiches nettoyées des champs privés, sauvegarde chiffrée, ordre des saisons/épisodes et refus des réponses invalides. Vérification réelle : 16 029 films / 67 catégories, 3 810 séries / 29 catégories ; fiche film et série affichées, une saison et quatre épisodes pour la série testée. Pagination, filtre catégorie et recherche sans résultat vérifiés dans le navigateur. Les catalogues restent disponibles après redémarrage. Aucun flux vidéo lancé.

## Lecteur intégré

22 tests automatiques réussis, dont production réelle d’un manifeste HLS et de segments par FFmpeg à partir d’une vidéo synthétique, remplacement et arrêt de session, nettoyage des fichiers et validation des positions. Démarrage HLS vérifié sur une chaîne, un film et un épisode du fournisseur enregistré. Dans le navigateur, des images vidéo 1280 px ont été décodées sur France 24, un film et un épisode (readyState 4 sans erreur média). Les commandes de pause et de volume ont été exercées. L’adaptation est limitée à H.264/AAC stéréo en 720p ; les autres moteurs TV ne sont pas validés.

Le saut de 10 secondes a été vérifié sur l’épisode : nouvelle position demandée 19 s, vidéo ensuite décodée et compteur au-delà de 30 s. Le volume et l’arrêt du flux ont été exercés ; tous les dossiers de la session de test ont été nettoyés. Le plein écran natif est refusé dans le navigateur intégré ; un mode agrandi est prévu en remplacement.

## Refonte cinéma — 6 novembre 2026

## Correctif durée et interruption VOD — 6 novembre 2026

Le fournisseur de Taxi (1998) renvoie 86 secondes dans ses métadonnées ; FFprobe mesure 5 358,0585 secondes sur le média. La durée du média est désormais prioritaire, avec repli sur les métadonnées si la sonde échoue. Le moteur HTTP tente de se reconnecter après une interruption. Un échec du transcodeur est signalé même si un manifeste avait déjà été produit ; une fin vidéo prématurée conserve la position et propose une reprise au lieu de déclarer le film terminé.

24 tests automatiques réussis, dont correction d’une durée fournisseur erronée, repli après délai de sonde dépassé et transcodeur en échec après création du manifeste. Test réel du moteur sur Taxi pendant 45 secondes : production continue de segments au-delà de 24 secondes, processus actif et aucun marqueur de fin. Ce test court ne valide pas encore le film entier.

Dans le navigateur, Taxi a ensuite atteint 41 secondes avec des images décodées (readyState 4), sans fin ni message d’erreur et avec une durée affichée de 1:29:18. Lecteur fermé après vérification pour libérer la connexion. Capture : `design/verification-taxi.png`.

## Vérification de la refonte

## Réserve de lecture — 6 novembre 2026

25 tests automatiques réussis. Le nouveau test vérifie les seuils distincts de réserve VOD/direct et le démarrage des vidéos courtes déjà complètes. La production réelle de segments FFmpeg, le remplacement de session et le nettoyage restent couverts. `node --check design/player.js` passe.

Essais réels dans le navigateur : Taxi, réserve de 27,9 puis 43,6 secondes, images décodées et aucun message de blocage aux deux mesures ; France 24, lecture au-delà de 41 secondes avec 30,7 secondes disponibles et aucune erreur à la mesure. Ce sont des essais courts sur une connexion fonctionnelle, pas une garantie de continuité en cas de panne fournisseur. Les coupures réseau prolongées et les reprises automatiques restent à tester en conditions dégradées.

Référence des réglages : https://ffmpeg.org/ffmpeg.html (`readrate_initial_burst`, `readrate_catchup`) et https://github.com/video-dev/hls.js/blob/master/docs/API.md (réserves et synchronisation du direct).

Lupin S01E01 : lecture jusqu’à 68 secondes, readyState 4, réserve passée de 10,4 à 31,7 secondes, aucun message d’erreur aux mesures. Les trois lectures ont été fermées après l’essai pour libérer les connexions du fournisseur.

## Résultats de la refonte

22 tests automatiques réussis après la refonte. Les cinq scripts applicatifs passent `node --check`.

Vérifications dans le navigateur avec la source active :

- Accueil alimenté par le catalogue, changement de sélection et défilement horizontal d’une rangée.
- Grille Films : 36 cartes, six colonnes au format 1280 × 720, retour à l’accueil en haut de page.
- Fiche film : lecture et ajout à Ma liste accessibles ; ajout conservé après rechargement, puis retrait de l’entrée de test.
- Recherche « Lupin » : résultats séparés en films, séries et chaînes ; ouverture d’une série depuis la recherche, quatre saisons et cinq boutons de lecture pour la première saison.
- Flèche droite dans le menu : déplacement d’Accueil vers Direct.
- Écran étroit de 319 px : fiche contenue dans l’écran, actions pouvant revenir à la ligne ; titres nettoyés des préfixes techniques.
- Aucune erreur console observée. Capture `design/apercu-cinema.png` prise pendant le contrôle 1280 × 720 ; dimensions temporaires réinitialisées ensuite.

Le compte Prime Video a servi à observer les écrans d’accueil et de détail ; aucune action sur le compte ni lancement de lecture. Les tests de cette refonte ne constituent pas une validation sur un téléviseur physique. La reprise depuis la nouvelle rangée d’historique reste à exercer sur une lecture utilisateur ; les tests du moteur de lecture figurent dans la section précédente.
