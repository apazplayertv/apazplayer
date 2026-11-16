# ApazPlayer pour Mac — première version de test

Cible : Mac Apple Silicon ARM64 (M1 et suivants), macOS 14 minimum visé.
La compilation et la lecture réelle ne sont pas encore validées sur Mac.
Les Mac Intel ne sont pas inclus. Aucun compte ApazPlayer requis.

L'interface, les favoris et la reprise sont communs à Windows. Le backend Python
est embarqué via PyInstaller ; MPV et ses bibliothèques sont embarqués également.
Les sources sont chiffrées via Electron et le trousseau macOS. Elles restent
sur le Mac. Ce stockage n'est pas interchangeable avec les sauvegardes Windows.

## Construire sur le Mac

### Construction distante GitHub Actions

Le workflow `.github/workflows/mac-test-build.yml` se lance manuellement dans
Actions > ApazPlayer - Mac Apple Silicon > Run workflow. Il utilise un runner
macOS 15 ARM64 standard, sans publication dans un store ni création de release.
Sur un dépôt privé, la consommation dépend du quota Actions disponible ; ne pas
activer de dépassement payant pour ce test. Le job est limité à 45 minutes.

Après succès, télécharger l'artefact `ApazPlayer-Mac-AppleSilicon-test` en bas du
run. Il contient le DMG, le ZIP, leurs sommes SHA-256 et un rapport de validation.
Conservation sur GitHub : 7 jours. Le rapport ne certifie ni la lecture réelle,
ni le plein écran, ni macOS 14 : ces essais doivent être réalisés sur un Mac.

### Construction locale

Installer les outils de ligne de commande Xcode (`xcode-select --install`),
Homebrew depuis https://brew.sh et Node.js 22 ou ultérieur en version ARM64.
Les outils ci-dessous servent uniquement sur le Mac de construction :

```sh
brew install python@3.13 mpv dylibbundler
```

Placer le dossier ApazPlayer-Mac-Sources dans un dossier personnel, puis ouvrir
Terminal dans ce dossier et lancer :

```sh
npm ci
npx playwright install chromium
npm run test:mac
npm run mac:build
```

Le script télécharge PyInstaller dans un environnement privé au projet.
Il génère `livraison/mac/ApazPlayer-0.8.0-Mac-AppleSilicon.dmg` et un ZIP.
Une erreur de compilation doit être résolue avant de fournir ce paquet à un client.
Les versions Homebrew effectivement utilisées sont consignées dans le paquet.

Attention : construire sur un macOS récent ne garantit pas macOS 14. Les versions
minimales de MPV, Python et toutes leurs bibliothèques doivent être vérifiées sur
le Mac de construction ; tester sur la plus ancienne version annoncée. Le champ
minimumSystemVersion n'abaisse pas la version minimale des composants embarqués.

## Première installation et validation

Ouvrir le DMG puis copier ApazPlayer dans Applications. Ce paquet de test utilise
une signature locale ad hoc, sans certificat Developer ID ni notarisation :
macOS peut bloquer son ouverture. Ne pas désactiver globalement Gatekeeper.
Pour une diffusion client fluide, prévoir une signature Developer ID stable et
la notarisation Apple ; cela nécessite un compte développeur Apple.
Le trousseau peut demander une nouvelle autorisation entre deux builds de test.

Sur un Mac qui n'a pas Homebrew, Python ou MPV, vérifier : démarrage sans compte,
ajout M3U/Xtream, import volumineux, lecture TV/film/épisode, son et sous-titres,
F pour plein écran, Échap pour en sortir, fermeture du lecteur, reprise et
conservation des sources après redémarrage. Vérifier également que les composants
natifs n'ont plus de dépendances vers /opt/homebrew ou le dossier du développeur.

Les dépendances MPV/FFmpeg peuvent imposer la fourniture de licences et des sources
correspondantes. Le manifeste des composants est fourni pour préparer cette
livraison ; il ne remplace pas leurs notices et obligations de redistribution.

## Livraison du dossier au Mac

L'archive de transfert inclut uniquement les sources nécessaires, les licences,
les fichiers publics de l'interface et les tests Mac. Aucun compte fournisseur,
catalogue personnel, clé de signature ou dossier .local n'y est copié.
