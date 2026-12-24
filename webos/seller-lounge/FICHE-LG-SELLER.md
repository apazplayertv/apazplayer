# Dossier de soumission — LG Seller Lounge (`seller.lgappstv.com`)

Ce dossier contient tout le nécessaire pour soumettre **ApazPlayer** sur le **LG Content Store (webOS TV)**.

---

## 1. Fichiers à déposer

- **Paquet `.ipk` :** `livraison/lg/fr.apaz.player_0.1.0_all.ipk` (généré via `npm run webos:build`)
- **Icône Store (400 × 400 PNG) :** `webos/seller-lounge/assets/store-icon-400x400.png`
- **Captures d'écran (1280 × 720 PNG) :**
  1. `webos/seller-lounge/assets/01-accueil-1280x720.png` *(capture principale)*
  2. `webos/seller-lounge/assets/02-films-1280x720.png`
  3. `webos/seller-lounge/assets/03-lecteur-1280x720.png`
  4. `webos/seller-lounge/assets/04-sources-1280x720.png`

---

## 2. Champs du formulaire LG Seller Lounge

- **App ID :** `fr.apaz.player` *(définitif après publication)*
- **App Title :** `ApazPlayer`
- **Version :** `0.1.0`
- **Vendor / Seller :** `ApazStudio`
- **Category :** `Entertainment` (ou `Video / Media Player`)
- **Price :** `Free`
- **Supported webOS versions :** `webOS 6.0` et supérieur *(modèles LG 2021+ ; à élargir après tests sur webOS 4/5 si besoin)*
- **Resolution :** `1920x1080`
- **Support / Contact Email :** `colocproapp@gmail.com`
- **Privacy Policy URL :** `https://apazplayer-confidentialite.shadyferret1.chatgpt.site/`
- **Countries :** France, Belgique, Suisse, Canada, Europe (ou Monde)
- **Age Rating :** `General / All Ages` (lecteur sans contenu embarqué)

### Description courte (EN)
> Personal media player for your own M3U playlists and Xtream sources, designed for LG Magic Remote.

### Description complète (EN — recommandée pour la revue QA LG)
> ApazPlayer is a clean, fast personal media player built for LG webOS TV and Magic Remote.
>
> Key features:
> - Organize Live TV, Movies, Series, and Favorites in one interface.
> - Resume playback where you left off with separate watch history.
> - Next episode support with optional automatic playback.
> - Remember preferred audio and subtitle languages.
> - TV guide (Now / Next) when provided by your source.
> - All sources and credentials are stored locally in private TV storage.
>
> IMPORTANT NOTICE:
> ApazPlayer is strictly a media player. It does not provide, host, sell, or endorse any media content, channels, or playlists. Users must add their own legally obtained sources (M3U URLs or Xtream accounts) and are solely responsible for their content.

### Description (FR)
> ApazPlayer est un lecteur multimédia personnel conçu pour LG webOS et la Magic Remote.
>
> Fonctionnalités :
> - TV en direct, Films, Séries et Favoris dans une interface claire.
> - Reprise de lecture automatique et historique séparé.
> - Enchaînement automatique de l'épisode suivant (désactivable).
> - Mémorisation des préférences de langue audio et sous-titres.
> - Guide TV (« En ce moment / À suivre ») si fourni par votre source.
> - Vos sources et identifiants restent enregistrés localement sur votre TV.
>
> AVERTISSEMENT : ApazPlayer est uniquement un lecteur multimédia. Il ne fournit, n'héberge ni ne vend aucun contenu ou chaîne. Vous devez ajouter vos propres sources autorisées.

---

## 3. Instructions de test pour l'équipe QA LG (Review Notes)

À coller dans le champ **Test Account / Self-Check / QA Notes** sur LG Seller Lounge :

> 1. ApazPlayer does not ship with any preloaded streams or channels. On first launch, the app opens on the "Sources" onboarding screen.
> 2. To test playback and navigation, click "Ajouter ma source", choose "Playlist M3U" (or "Compte Xtream"), and enter a test M3U/Xtream URL (e.g., any standard HLS `.m3u8` / MP4 playlist).
> 3. Remote & Magic Remote behavior:
>    - Arrow keys / pointer + OK navigate menus, cards, and player controls.
>    - Pressing Back (keyCode `461`) closes open track dialogs, then hides player controls, then exits the player, then returns to Home.
>    - Pressing Back on the Home screen invokes `webOS.platformBack()`.
> 4. All user data (sources, history, favorites) stays locally on the TV (private DB8 + localStorage). No external ApazPlayer server is contacted.

---

## 4. Checklist avant soumission finale

- [x] `appinfo.json` complet (`id`, `version`, `icon` 80×80, `largeIcon` 130×130, `splashBackground` 1920×1080, `requiredACG`, `disableBackHistoryAPI: true`).
- [x] `npm run test:webos` : 8/8 tests passés.
- [x] `npm run webos:build` : paquet `.ipk` généré sans avertissement.
- [x] Store icon `400×400` et 4 captures `1280×720` sans contenu protégé.
- [ ] **Validation physique sur ta LG C1** (`.\webos\install.ps1`) : vérifier manuellement le splash screen, la Magic Remote, le clavier virtuel LG, la lecture d'un flux et le bouton Retour (`461`).
- [ ] Créer le compte sur [seller.lgappstv.com](https://seller.lgappstv.com), remplir la fiche ci-dessus et déposer le `.ipk`.
