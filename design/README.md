# Interface ApazPlayer

Démarrer avec `Lancer-ApazPlayer.cmd` depuis le dossier parent, puis ouvrir http://127.0.0.1:4174/. L’ouverture directe d’index.html ne fournit pas les API locales.

## Parcours réels

- Sources M3U/Xtream, vérification, activation, actualisation et retrait.
- Direct, films et séries : recherche, catégories, tri et pagination.
- Accueil cinéma : sélection du fournisseur, rangées horizontales, accès au direct.
- Recherche globale : films, séries et chaînes de la source active.
- Fiches illustrées, lecture, saisons et épisodes.
- Ma liste persistante et historique local pour reprendre la lecture.
- Clavier : navigation horizontale dans le menu, flèches dans les contenus, Entrée pour choisir, Échap pour revenir.

## Direction graphique

L’observation des écrans d’accueil et de détail de Prime Video a guidé la hiérarchie : grand visuel, navigation haute, appel à la lecture très visible, actions secondaires rondes et rangées de contenus. ApazPlayer conserve son identité, ses textes et son code. Aucun actif graphique de Prime n’a été importé. Les affiches viennent du fournisseur via le service local.

Fond presque noir, accent bleu, commandes principales blanches, titres plus grands, focus visible et adaptation aux formats étroits. `cinema.css` porte la nouvelle direction ; `experience.js` gère l’accueil, Ma liste, l’historique et la recherche.

La démonstration reste disponible séparément. Le lecteur local Windows fonctionne via FFmpeg ; les moteurs et paquets Android TV, Samsung et LG restent à intégrer. Voir le README principal pour les limites de lecture.
