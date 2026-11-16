# Préparation Google Play — Android et Android TV

Le projet produit un seul AAB pour téléphone, tablette et Android TV. Identifiant `fr.apaz.player`, version `0.5.0`, code `6`, compilation et cible API 36. Le bundle signé est livré dans `../livraison/android-play/ApazPlayer-Android-0.5.0-Play.aab`.

## Signature d'envoi Play

Une clé d'envoi propre à Google Play a été créée dans `android/.signing/apaz-play-upload.jks`. Ses identifiants sont dans `android/.signing/apaz-play-upload-credentials.txt`. Une seconde copie se trouve dans `Documents/ApazPlayer-Play-Backup` du compte Windows. Ces emplacements sont privés et exclus du dépôt Git. **Conserver une sauvegarde supplémentaire hors de ce PC dans un coffre chiffré.** Ne jamais transmettre le fichier d'identifiants dans une conversation, un dépôt ou une fiche Play.

Activer Play App Signing au dépôt. Les quatre variables suivantes configurent la signature release sans inscrire le secret dans le dépôt :

```text
APAZ_PLAY_KEYSTORE=chemin absolu de la clé
APAZ_PLAY_KEY_ALIAS=alias
APAZ_PLAY_STORE_PASSWORD=mot de passe du magasin
APAZ_PLAY_KEY_PASSWORD=mot de passe de la clé
```

Depuis `android`, exécuter `python prepare_assets.py`, charger les quatre variables dans l'environnement local, puis `gradle :app:bundleRelease`. Contrôler la signature du fichier AAB et déposer d'abord sur une piste de test interne Play Console.

## Points à terminer avant soumission

La politique de confidentialité ApazStudio est publique à l'adresse `https://apazplayer-confidentialite.shadyferret1.chatgpt.site/`. Elle est aussi disponible dans les paramètres de l'application. Le déploiement public et une réponse HTTP 200 contenant `colocproapp@gmail.com` ont été vérifiés le 7 novembre 2026.

1. Saisir cette URL dans Play Console et l'adresse de support `colocproapp@gmail.com`.
2. Remplir Sécurité des données selon les échanges réels de la version finale : sources stockées localement, demandes directes aux fournisseurs choisis, aucun service central ApazPlayer connu dans cette version.
3. Préparer captures et vidéo éventuelle avec des contenus dont la diffusion et la reproduction des visuels sont autorisées. Fournir au contrôle Play un parcours avec une source de démonstration autorisée.
4. Vérifier les fonctions sur un téléphone et une Android TV physiques : import, télécommande, lecture, retour arrière, audio, sous-titres et affichage. Le build seul ne valide pas ces comportements matériels.
5. Compléter les questionnaires et classifications demandés par Play Console ; la décision de revue appartient à Google.

Les connexions HTTP restent prises en charge pour les fournisseurs qui ne proposent pas HTTPS. Elles ne protègent ni les identifiants ni les flux en transit ; l'information doit être visible dans le parcours d'ajout d'une source et dans la politique de confidentialité.
