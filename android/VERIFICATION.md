# Vérification APK autonome — 6 novembre 2026

APK 0.1.0-test, package fr.apaz.player, minimum Android 8 / API 26, cible API 35. Compilation assembleDebug réussie. Lint : 0 erreur, 11 avertissements (notamment localisation française et JavaScript requis pour les assets locaux). Six tests JUnit/Robolectric passent, dont le démarrage et le parcours du dépôt avec fournisseur fictif et clé AES de test. Le chemin Android Keystore réel et le décodage matériel restent à valider sur téléphone.

Signature APK v2 vérifiée avec apksigner. Permissions fusionnées : INTERNET, ACCESS_NETWORK_STATE, WAKE_LOCK. Le build de test n’est pas débogable. Les ressources embarquées et le pont Android remplacent le service Windows. Aucun fichier privé Windows/Android ni compte enregistré du PC dans l’APK ; inspection de tous les membres décompressés et recherche des secrets du compte PC avant livraison.

La dernière recompilation ne modifie que les textes d’accueil et l’orientation de la recherche vers l’ajout d’une source lorsque l’installation est vide ; syntaxe JavaScript vérifiée.

Livraison : ../livraison/ApazPlayer-0.1.0-test.apk. Empreinte exacte : ../livraison/SHA256.txt. Aucun essai physique Samsung, réseau mobile réel, Android Keystore matériel ni lecteur vidéo matériel n’a été réalisé.
