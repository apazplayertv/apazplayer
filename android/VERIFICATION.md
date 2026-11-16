# Vérification APK autonome — 6 novembre 2026

## Livraison Android TV / Google TV 0.4.0-test — 7 novembre 2026

VersionCode 5, identifiant et certificat conservés. APK commun téléphone/TV :
détection du mode télévision, paysage TV, lancement LEANBACK_LAUNCHER et bannière
320×180 xhdpi portant le nom de l'application. Interface TV distincte par CSS :
menu complet, marges de sécurité, focus contrasté, cartes sélectionnées entièrement visibles.
Navigation sans toucher, mode de saisie explicite pour les champs et sélecteur de filtres
accessible avec OK/Retour. Touches natives déléguées à Media3 ; accès à la barre audio,
sous-titres et épisode suivant. Le premier Retour masque les commandes, le suivant quitte
la lecture. La WebView est invisible pendant la lecture TV pour éviter de lui donner le focus.

Compilation, dix tests Android et lint réussis (0 erreur, 11 avertissements).
Test Playwright de l'interface embarquée : saisie, choix d'une catégorie, lancement d'une
chaîne, préférences et rangées navigables à 1280×720, 960×540 et 854×480.
Contrôle de l'absence du mode TV sur téléphone ; les seize tests existants passent.
Signature v2 vérifiée et certificat identique à 0.3.0-test.
Aucun appareil ADB connecté : validation sur TV réelle et publication Google Play restent
à réaliser. Livraison : ../livraison/ApazPlayer-Android-TV-0.4.0-test.apk.

## Livraison 0.3.0-test — 7 novembre 2026

VersionCode 4. Préférences audio/sous-titres partagées avec l'interface, menus natifs de pistes,
suivi de progression vers l'historique, reprise à zéro et épisode suivant facultatif.
Guide Xtream ponctuel avec cache et logos locaux. Commandes superposées masquables,
avec défilement horizontal sur petit écran pour conserver l'accès à chaque bouton.
Compilation, sept tests JUnit/Robolectric et lint réussis (0 erreur, 10 avertissements).
Le fournisseur fictif valide aussi le décodage des titres du guide, le programme suivant
et le cache sans exposition des identifiants. Signature APK v2 vérifiée, même certificat que
0.2.1-test. Aucun téléphone physique connecté ; décodage et sélection des pistes sur matériel
Android réel restent à valider. Livraison : ../livraison/ApazPlayer-0.3.0-test.apk.

## Livraison 0.2.1-test

VersionCode 3. Lecteur dans un FrameLayout : vidéo MATCH_PARENT et commandes superposées, masquées avec le contrôleur Media3 après trois secondes de lecture. Suppression du titre permanent et du bandeau qui réduisait l'image. Barres système masquées pendant la lecture et restaurées au retour ; prise en charge des encoches et suppression des marges système du lecteur. Bouton Remplir/Ajuster pour choisir recadrage ou conservation du format. Compilation, sept tests et lint réussis (0 erreur, 11 avertissements). Nouveau test : surface vidéo pleine taille, masquage de la barre de commandes et restauration après Retour. Signature APK v2 vérifiée et certificat identique à 0.2.0, pour mise à jour sans désinstaller. Aucun essai sur téléphone physique. Fichier : ../livraison/ApazPlayer-0.2.1-test.apk.

## Livraison 0.2.0-test

VersionCode 2, interface mise à jour avec thèmes mémorisés, navigation par catégories et favoris TV propres à chaque source. Préparation corrigée pour conserver les paramètres communs à Windows et Android. Compilation assembleDebug, six tests JUnit/Robolectric et lintDebug réussis. Signature APK v2 vérifiée ; minimum Android 8 / API 26. Les assets APK ont été inspectés pour confirmer les thèmes, favoris TV et l'absence de page de connexion. Aucun test sur téléphone physique ni décodage vidéo matériel Android n'a été effectué. Fichier : ../livraison/ApazPlayer-0.2.0-test.apk.

## Livraison précédente

APK 0.1.0-test, package fr.apaz.player, minimum Android 8 / API 26, cible API 35. Compilation assembleDebug réussie. Lint : 0 erreur, 11 avertissements (notamment localisation française et JavaScript requis pour les assets locaux). Six tests JUnit/Robolectric passent, dont le démarrage et le parcours du dépôt avec fournisseur fictif et clé AES de test. Le chemin Android Keystore réel et le décodage matériel restent à valider sur téléphone.

Signature APK v2 vérifiée avec apksigner. Permissions fusionnées : INTERNET, ACCESS_NETWORK_STATE, WAKE_LOCK. Le build de test n’est pas débogable. Les ressources embarquées et le pont Android remplacent le service Windows. Aucun fichier privé Windows/Android ni compte enregistré du PC dans l’APK ; inspection de tous les membres décompressés et recherche des secrets du compte PC avant livraison.

La dernière recompilation ne modifie que les textes d’accueil et l’orientation de la recherche vers l’ajout d’une source lorsque l’installation est vide ; syntaxe JavaScript vérifiée.

Livraison : ../livraison/ApazPlayer-0.1.0-test.apk. Empreinte exacte : ../livraison/SHA256.txt. Aucun essai physique Samsung, réseau mobile réel, Android Keystore matériel ni lecteur vidéo matériel n’a été réalisé.
