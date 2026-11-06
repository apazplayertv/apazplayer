# ApazPlayer Android autonome — 0.1.0-test

Cette version Android utilise l’interface ApazPlayer embarquée, un dépôt Java local et le lecteur Android Media3 1.9.3. Elle ne dépend ni de Python, ni de FFmpeg sur PC, ni d’une IP locale. Aucun contenu ni compte fournisseur n’est livré avec l’application.

## Installer et tester

L’APK final se trouve dans `../livraison/ApazPlayer-0.1.0-test.apk`. Transférer ce fichier sur le téléphone et l’ouvrir depuis le gestionnaire de fichiers. Autoriser l’installation depuis cette application si Android le demande. Android 8.0 minimum ; garder Android System WebView/Chrome à jour.

Dans **Sources → Ajouter une source**, saisir un compte Xtream (serveur avec port éventuel, utilisateur et mot de passe) ou une URL/un fichier M3U. Chaque installation conserve ses propres comptes. Pour Xtream : Direct, Films et Séries, catégories, recherche, pagination, fiches et saisons/épisodes. Pour M3U : toutes les entrées figurent actuellement dans Direct, sans classification automatique films/séries.

Le lecteur lit directement le fournisseur, avec les décodeurs du téléphone. Il propose pause, déplacement dans les contenus compatibles, reprise, sous-titres disponibles dans le flux et volume via les touches physiques. La rotation reste libre. En arrière-plan il libère le lecteur ; au retour, toucher Reprendre. Une connexion Internet et un compte fournisseur valide sont nécessaires. Certains codecs, formats ou restrictions du fournisseur peuvent empêcher la lecture ; aucun transcodage PC ne sert de repli.

## Données et partage

Les identifiants et catalogues sont chiffrés AES-GCM dans le stockage privé, avec une clé Android Keystore propre à l’installation. L’application n’expose aucun serveur réseau. Le moteur WebView ne peut naviguer que dans les ressources locales embarquées ; les appels réseau fournisseur passent par le code natif. Les mots de passe/URL vidéo ne sont pas rendus dans les réponses de catalogue à l’interface. Les sauvegardes et transferts automatiques des données sont exclus. Désinstaller efface les sources et positions.

L’APK peut être partagé seul : chacun y ajoute son propre compte. Ne pas partager `.local`, `.tooling`, `.gradle`, `.signing` ni le dossier de travail complet. Les fichiers privés Windows n’entrent pas dans les assets Android. Les fournisseurs HTTP restent accessibles : contrairement à HTTPS, HTTP ne chiffre pas les identifiants sur le réseau ; privilégier HTTPS si disponible.

Cette livraison est signée avec le certificat de test local Android, et n’est pas débogable. Elle n’est pas publiée sur Play Store. Conserver la clé de signature séparément pour les mises à jour de ce canal de test ; une version publique nécessitera une signature de distribution dédiée et ses vérifications de publication.

## Vérifications

- Compilation APK et Android Lint sans erreur bloquante.
- Tests JUnit : M3U Unicode/BOM, groupe contenant une virgule, URL relative, doublons, rejet de HTML/HLS individuel et protocoles non HTTP.
- Test Robolectric : lancement de l’activité et chargement de l’interface embarquée sans PC.
- Test Robolectric avec fournisseur fictif HTTP : import Xtream et caractères réservés des identifiants, pagination VOD, film, saisons/épisode, chiffrement/relecture, refus d’une mauvaise clé et d’un mauvais compte, retrait de source.
- Aucun essai matériel Android ni décodage d’une vidéo réelle sur Samsung n’a été réalisé sur ce poste. Le premier test sur téléphone doit vérifier ces points avant un partage plus large.

## Reconstruire

Depuis `android`, lancer `python prepare_assets.py`, puis Gradle 8.11.1 avec JDK 21 et SDK Android 35 :

```text
gradle assembleDebug testDebugUnitTest lintDebug
```

Le SDK et les JDK locaux de ce poste sont dans `../.tooling` ; `local.properties` reste spécifique à ce poste. Les tests Robolectric nécessitent ici le JDK Windows x64 pour charger leur moteur de test natif sous Windows ARM.

Références : https://developer.android.com/media/media3/exoplayer et https://developer.android.com/privacy-and-security/keystore.
