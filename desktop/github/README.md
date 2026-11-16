# ApazPlayer

Lecteur multimédia autonome par **ApazStudio** pour Windows, Android, Android TV, PS5 homebrew et LG webOS (expérimental).

Ajoutez votre propre source M3U ou compte Xtream pour consulter votre catalogue et lire vos chaînes, films et séries. Aucun abonnement, compte fournisseur ou catalogue IPTV n'est fourni. Une connexion Internet et des sources accessibles restent nécessaires.

## Télécharger

Les fichiers prêts à installer se trouvent dans [la dernière livraison multiplateforme](https://github.com/ApazStudio/apazplayer/releases/tag/livraisons-2026-11-11).

| Plateforme | Dernière livraison disponible | Fichier |
| --- | --- | --- |
| Windows 10/11 x64 | 0.8.0 | [Installateur Windows](https://github.com/ApazStudio/apazplayer/releases/download/livraisons-2026-11-11/ApazPlayer-Setup-0.8.0-Windows-x64.exe) |
| Android 8+ et Android TV / Google TV | 0.4.0-test | [APK téléphone et TV](https://github.com/ApazStudio/apazplayer/releases/download/livraisons-2026-11-11/ApazPlayer-Android-TV-0.4.0-test.apk) |
| PS5 homebrew | 0.3.1-test — PPSA88127 | [Archive PS5](https://github.com/ApazStudio/apazplayer/releases/download/livraisons-2026-11-11/ApazPlayer-PS5-0.3.1-test.zip) |
| LG webOS 6 / cible LG C1 | 0.1.0 — expérimental | [Paquet LG IPK](https://github.com/ApazStudio/apazplayer/releases/download/livraisons-2026-11-11/fr.apaz.player_0.1.0_all.ipk) |
| Android — préparation Play Store | 0.5.0 | AAB signé disponible dans la release ; ne s'installe pas directement comme un APK |
| Mac Apple Silicon | Portage en préparation | Aucun DMG disponible à ce jour |

Ces numéros sont propres à chaque plateforme. Le dépôt est privé : seuls les comptes autorisés peuvent accéder aux fichiers GitHub. Les essais matériels restent nécessaires pour chaque modèle et format vidéo ; les paquets de test ne constituent pas une certification de compatibilité universelle.

## Installer et mettre à jour

**Windows** : télécharger l'installateur `.exe`, le lancer puis ouvrir ApazPlayer. Pour une mise à jour, fermer l'application et réinstaller par-dessus la version existante. Le paquet embarque le moteur vidéo et son service local. Cette livraison ne possède pas de certificat commercial de signature Windows.

**Android et Android TV** : transférer l'APK sur l'appareil, l'ouvrir et autoriser l'installation depuis le gestionnaire de fichiers utilisé si Android le demande. La même application propose le tactile sur téléphone et la navigation à la télécommande sur TV. Conserver la même signature pour les mises à jour. L'AAB 0.5.0 utilise un autre canal de signature et ne remplace pas directement l'APK de test 0.4.0.

**PS5** : décompresser le ZIP et transférer le dossier complet `PPSA88127` dans le répertoire homebrew de la console, avec un lanceur compatible. Pour une mise à jour, quitter l'application, remplacer son dossier complet et conserver les données `/data/apazplayer`. Le paquet est destiné à un environnement homebrew ; il ne s'agit pas d'un PKG du PlayStation Store. Des versions antérieures ont été testées par l'utilisateur sur PS5 13.00 ; le rapport joint à la 0.3.1 indique que cette compilation précise reste à valider sur console.

**LG webOS** : le paquet `.ipk` est expérimental et son installation sur la C1 n'a pas encore été validée. Utiliser l'application LG Developer Mode, un compte LG Developer et un PC sur le même réseau. Le guide `INSTALLATION-LG-webOS-0.1.0.txt` et le fichier `SHA256-LG-0.1.0.txt` sont joints à la release. La session développeur doit être prolongée ; cette version n'est pas publiée sur le store LG. Voir [le guide LG](webos/README.md).

**Samsung Tizen** : l'APK Android ne s'installe pas sur ce système. Cette release ne contient pas de version Samsung Tizen.

Les sommes **SHA-256** et les guides d'origine sont joints à la release. Vérifiez le fichier téléchargé avec `Get-FileHash -Algorithm SHA256` sous PowerShell, ou `shasum -a 256` sur Mac/Linux.

## Fonctionnalités

- Import M3U et Xtream, catégories, recherche, films et saisons/épisodes selon les informations de la source.
- Lecture native, plein écran, pistes audio et sous-titres selon le flux et l'appareil.
- Favoris, historique et reprise de lecture.
- Thèmes et interface adaptée à l'appareil.
- Mises à jour manuelles et données conservées localement ; aucun compte ApazPlayer obligatoire.

Les fonctionnalités et les moteurs diffèrent selon la plateforme. Les limites de connexions et la disponibilité des contenus restent celles du fournisseur ajouté par l'utilisateur.

## Sources et construction

| Dossier | Contenu |
| --- | --- |
| `design/` | Interface commune |
| `desktop/` | Application Electron et lecteur natif Windows/Mac |
| `android/` | Application Android et Android TV native |
| `webos/` | Sources de la version expérimentale LG webOS |
| `server.py`, `catalogues.py`, `playback.py`, `guide.py` | Service local pour les versions desktop |
| `docs/ps5/` | Guide, vérification et notices du portage PS5 |
| `.github/workflows/` | Compilation manuelle Mac sur GitHub Actions |

Les sources PS5 correspondant au paquet 0.3.1 sont fournies dans **ApazPlayer-PS5-0.3.1-sources.zip**, joint à la release. Ce fichier volumineux est distribué avec les téléchargements.

Pour Windows, voir [le guide de construction](desktop/README.md). Les versions des composants embarqués figurent dans `desktop/tools.lock.json` ; ils doivent être installés dans `.tooling/desktop/` avant `npm run windows:build`.

Pour Android, voir [le guide Android](android/README.md). La branche source contient la préparation 0.5.0 ; le dernier APK de test déjà compilé et partagé reste la 0.4.0. Les clés de signature ne sont pas dans le dépôt.

Pour Mac, voir [le guide Apple Silicon](desktop/mac/README.md). La dernière tentative GitHub a échoué avant compilation, faute de machine Mac ARM64 attribuée. [Consulter les lancements](https://github.com/ApazStudio/apazplayer/actions/workflows/mac-test-build.yml). Un fichier DMG ne sera ajouté qu'après une compilation réussie et les vérifications correspondantes.

## Licences et composants

ApazPlayer utilise des composants tiers sous leurs licences respectives. Les notices desktop sont dans `desktop/licenses/` et les paquets ; les notices Android sont dans `android/THIRD-PARTY-NOTICES.txt`.

Le portage PS5 est dérivé de ProsperoTV et soumis à **GPL-3.0-or-later**. Les sources correspondantes, mentions d'auteur et notices sont conservées dans son archive et dans [les notices PS5](docs/ps5/THIRD_PARTY_NOTICES.md). Le nom ApazPlayer désigne le produit adapté par ApazStudio et ne remplace pas les droits des composants tiers.

Ne jamais ajouter au dépôt les comptes fournisseur, catalogues personnels, fichiers `.env`, dossiers `.local`, clés de signature ou mots de passe.

Contact : **colocproapp@gmail.com**.
