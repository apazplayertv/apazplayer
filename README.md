# ApazPlayer

**Donnez des ailes à vos envies · Give your ambitions wings.**

ApazPlayer est un lecteur multimédia moderne et rapide pour **Windows, Android / Android TV / Google TV, PlayStation 5, Samsung Tizen et LG webOS**, conçu pour une navigation fluide à la télécommande TV, à la manette ou à la souris.

- **Site officiel** : [apazplayer.com](https://apazplayer.com)
- **Portail d'activation & Playlists (MAC + Key / QR Code)** : [panel.apazplayer.com](https://panel.apazplayer.com)
- **Support** : [support@apazplayer.com](mailto:support@apazplayer.com)

> **ApazPlayer est exclusivement un lecteur logiciel.** Il ne fournit, n'héberge et ne vend aucun contenu, chaîne TV ou abonnement. Vous ajoutez librement vos propres playlists M3U ou comptes Xtream.

---

## Téléchargements (Dernières versions)

Chaque plateforme dispose de sa release officielle sur la page [Releases](https://github.com/apazplayertv/apazplayer/releases) avec empreinte SHA-256 :

| Plateforme | Dernière version | Paquet | Notes |
| --- | --- | --- | --- |
| **Windows 10/11 (x64)** | [Windows 0.9.2](https://github.com/apazplayertv/apazplayer/releases/tag/windows-v0.9.2) | Installeur `Setup` & `Portable` `.exe` | Mise à jour automatique intégrée |
| **Android 8+ / Android TV / Google TV** | [Android 0.9.1](https://github.com/apazplayertv/apazplayer/releases/tag/android-v0.9.1) | `.apk` | Compatible télécommande D-Pad & tactile |
| **PlayStation 5** | [PS5 0.9.0](https://github.com/apazplayertv/apazplayer/releases/tag/ps5-v0.9.0) | Dossier `PPSA88127` (`.zip`) | Lecteur natif OpenGL 4K + QR Code intégré |

> Installez toujours une nouvelle version par-dessus l'ancienne afin de conserver vos sources locales et préférences.

---

## Fonctionnalités principales

- **Essai gratuit de 30 jours** inclus dès la première ouverture, sans carte bancaire.
- **Activation simple par Adresse MAC, Device Key ou QR Code scannable** directement depuis votre téléphone sur [panel.apazplayer.com/portal](https://panel.apazplayer.com/portal).
- **Gestion à distance des playlists M3U & Xtream** (chiffrées AES-256) : ajoutez vos sources depuis votre téléphone sans rien taper à la télécommande.
- **Multilingue dès le premier démarrage** : Français, English, Español, Português et العربية (support RTL complet).
- **TV en direct, Films, Séries, Catégories & Favoris** dans une interface sombre unifiée.
- **Reprise de lecture** automatique, enchaînement d'épisodes, choix des pistes audio/sous-titres et guide TV (EPG).
- **Confidentialité** : vos sources locales restent chiffrées sur votre appareil.

### Raccourcis clavier (Windows)

`A` pistes audio · `S` sous-titres · `N` épisode suivant · `F` / `F11` plein écran · `Échap` quitter le plein écran.

---

## Activation & Licences

1. Ouvrez **ApazPlayer** sur votre appareil et choisissez votre langue.
2. Profitez immédiatement de vos **30 jours d'essai gratuit**.
3. À tout moment (dès le 1er jour ou à la fin du mois), scannez le **QR Code** affiché à l'écran ou rendez-vous sur [panel.apazplayer.com/portal](https://panel.apazplayer.com/portal) avec votre **Adresse MAC** et votre **Device Key** pour activer votre appareil (paiement unique **1 An** ou **À Vie**, sans prélèvement automatique).

---

## Développement & Compilation

### Lancer en local (Windows)
```powershell
python server.py
```

### Compiler l'application Windows
```powershell
npm install
npm run windows:build
```

### Exécuter les tests
```powershell
python -m unittest discover -s tests -v
node --test tests/i18n.test.mjs
```

---

## Licences & Support

Les composants tiers conservent leurs licences respectives (Electron, mpv, FFmpeg, etc. — voir les notices incluses dans chaque paquet).

Pour toute question ou demande revendeur : **[support@apazplayer.com](mailto:support@apazplayer.com)** ou via le chat support sur [panel.apazplayer.com](https://panel.apazplayer.com).
