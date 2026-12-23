# ApazPlayer pour Linux — version x64

Cible : Linux x86_64 (Ubuntu 22.04+, Debian 12+, et distributions compatibles via AppImage).

L'interface, les favoris, l'activation et la reprise sont communs à Windows et macOS.
Le backend Python est embarqué via PyInstaller ; le lecteur `mpv` utilise le paquet
système (`mpv` déclaré en dépendance du `.deb`, ou installé sur le système pour l'AppImage).
Les sources locales sont chiffrées via Electron `safeStorage` (libsecret / GNOME Keyring / KWallet).

## Prérequis système pour le build (Ubuntu / Debian)

```sh
sudo apt-get update
sudo apt-get install -y python3 python3-venv python3-pip mpv libsecret-1-dev
```

## Compilation locale

```sh
npm ci
npx playwright install chromium
npm run test:linux
npm run linux:build
```

Les paquets générés se trouvent dans `livraison/linux/` :
- `ApazPlayer-1.0.18-Linux-x64.AppImage`
- `ApazPlayer-1.0.18-Linux-x64.deb`

## Compilation distante GitHub Actions

Le workflow `.github/workflows/linux-test-build.yml` se lance manuellement dans
**Actions > ApazPlayer - Linux x64 > Run workflow** sur un runner `ubuntu-22.04`.
L'artefact `ApazPlayer-Linux-x64-test` contient l'AppImage, le `.deb`,
`SHA256SUMS.txt` et `verification.json` (conservation : 7 jours).

## Points à valider sur machine cliente

- Démarrage sans erreur avec un trousseau actif (`gnome-keyring` / `kwallet`).
- Installation du `.deb` (`sudo apt install ./ApazPlayer-*.deb`) et lancement de l'AppImage (`chmod +x`).
- Lecture TV en direct, films et épisodes sous **X11** et **Wayland**.
- Plein écran (`F` / `Échap`), pistes audio/sous-titres et fermeture propre de `mpv`.
- Activation via le portail `panel.apazplayer.com` (nécessite que le panel accepte la plateforme `linux`).
