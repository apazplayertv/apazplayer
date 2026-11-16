# ApazPlayer Windows 0.8.0

Application Windows autonome, sans connexion ApazPlayer au démarrage. Elle embarque son interface, Python et MPV. Aucun navigateur séparé, serveur distant, Python installé ou FFmpeg installé sur le PC client n’est nécessaire.

## Installer

Les fichiers sont générés dans `livraison/windows/` :

- `ApazPlayer-Setup-0.8.0-Windows-x64.exe` : installation pour l’utilisateur Windows, raccourci et désinstallation.
- Le paquet portable peut être généré avec `npm run windows:build` ; la livraison 0.8.0 proposée ici est l’installateur.

Windows 10/11 x64 ; la version x64 peut également fonctionner sous l’émulation de Windows 11 ARM64. Cette première livraison n’a pas de certificat de signature commerciale.

## Sources et lecture

Au premier lancement, aucun catalogue ni compte fournisseur n’est livré. Dans **Sources**, ajouter un lien M3U, un fichier M3U ou un compte Xtream. Un lien `get.php` contenant un compte Xtream est reconnu automatiquement pour récupérer aussi films et séries.

Le moteur MPV embarqué lit directement les flux HTTP/HTTPS depuis le PC, dans sa fenêtre de lecture native. Fermer cette fenêtre ou appuyer sur `Q` revient à l’interface. `F11`, `F` et le bouton du lecteur permettent le plein écran ; `Échap` quitte le plein écran. A ouvre le choix de piste audio, S les sous-titres et N le prochain épisode lorsqu’il existe. Les commandes du lecteur apparaissent en déplaçant la souris vers le bas. Espace met en pause, les flèches permettent le déplacement lorsque le flux le permet.

Les sources sont chiffrées avec Windows DPAPI dans le répertoire utilisateur de l’application. Favoris et reprises restent sur ce PC. Aucun compte Supabase n’est utilisé dans cette édition. Chaque client ajoute sa propre source et reste soumis à la limite de connexions de son fournisseur.

## Construire

`npm run windows:build` prépare les ressources puis construit l’installateur et l’exécutable portable. Les outils doivent se trouver dans `.tooling/desktop/` : Python Windows x64 embarquable 3.14.10 et MPV x64 build 20261106, commit 9028187538. Ces composants proviennent respectivement de python.org et du dépôt de compilation Windows référencé par mpv.io. Electron et electron-builder sont figés dans le verrou npm.

Le build ne copie que les sources du service, les fichiers publics de l’interface et les composants embarqués. Il exclut tous les comptes de test, `.local`, les clés et les données du PC de développement. Les notices et références aux sources des composants sont incluses dans `resources/THIRD-PARTY-NOTICES.txt`.

## Référence IBO

Inspection statique uniquement de `ibo_installer.exe` : Ibo Player v1.0.4, IBO Player.LTD, installateur Inno Setup 6.1.0, signature Authenticode absente. Son contenu montre Flutter (`flutter_windows.dll`, `flutter_assets`) et `media_kit` avec `libmpv-2.dll`. Cela confirme une interface Flutter accompagnée d’un moteur vidéo natif. Le contenu ne permet pas de connaître le code source ni l’architecture de ses services distants. Aucun fichier ou visuel IBO n’est repris dans ApazPlayer.

## Contrôles réalisés

Lecture native d’un film MKV H.264/AAC et d’une chaîne HTTP, durée réelle du film, reprise à 120 secondes, démarrage sans connexion, conservation des préférences au redémarrage. Contrôle visuel Windows du plein écran par F11 et de la sortie par Échap. La compatibilité d’un codec particulier reste dépendante du moteur, du matériel et du fournisseur.
