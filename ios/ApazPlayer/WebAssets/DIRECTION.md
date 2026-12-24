# ApazPlayer — direction de conception 01

Cette première proposition donne un visage au produit défini dans `../CONCEPTION.md`. Les décisions restent réversibles et pourront évoluer après les premiers essais TV.

## Intention

Un lecteur de salon calme, lisible et immédiat. Le contenu occupe l'espace principal ; les commandes reviennent toujours au même endroit. La première version associe une ambiance cinéma à la gestion pratique du direct.

## Identité proposée

- Nom : **ApazPlayer**, conservé dans toutes les langues.
- Symbole provisoire : chevron de lecture ouvert, construit en CSS.
- Couleurs : encre pour les surfaces, menthe pour l'action et le focus, gris bleuté pour le texte secondaire.
- Typographie : sans sérif pour la navigation ; sérif sur les titres illustrés de cette maquette.
- Illustrations : compositions abstraites et titres fictifs, indépendants des références STZ et IBO.
- Animations : discrètes, interrompables et respectant la réduction des mouvements.

Le symbole et la palette constituent une direction de travail, pas une identité définitive validée.

## Les écrans

| Écran | Priorité d'usage |
| --- | --- |
| Accueil | Retrouver rapidement un contenu en cours et accéder au direct |
| Direct | Choisir une chaîne en conservant le programme et le contexte |
| Films / séries | Parcourir les titres et ouvrir une fiche claire |
| Fiche | Comprendre le contenu, le mettre en favori et accéder à la lecture |
| Favoris | Retrouver sa sélection sans dépendre du classement du fournisseur |
| Recherche | Trouver un titre ou un genre avec des résultats immédiats |
| Paramètres | Proposer les réglages disponibles sur la plateforme choisie |

La maquette présente les commandes du futur lecteur dans un aperçu explicitement signalé ; elle ne simule pas une lecture réelle.

## Navigation

- Une barre latérale stable sert de repère principal.
- Les flèches déplacent le focus entre les éléments ; Entrée valide.
- Depuis le menu, la flèche droite entre dans le contenu.
- Échap ferme une fiche ou revient à l'accueil.
- La fermeture d'une fiche restitue le focus à son point d'origine quand celui-ci existe encore.
- Les actions importantes ont un bouton visible ; elles ne dépendent pas uniquement d'un appui long.
- Le focus est matérialisé par un contour contrasté, afin de rester compréhensible indépendamment de la couleur des contenus.

## Ce que cette version permet de décider

La hiérarchie des écrans, le ton graphique, la place du direct et de la reprise, les interactions avec les fiches et la cohérence de navigation. Les favoris sont conservés localement lorsque le navigateur l'autorise. Les préférences de lecteurs de la maquette sont temporaires.

La liste des lecteurs change selon le choix Android TV / Samsung Tizen / LG webOS. Les libellés représentent l'architecture envisagée ; aucun de ces moteurs n'est encore intégré.

## Prochaine étape de conception

Ajouter le parcours de connexion à une source, préciser le guide TV et les épisodes, puis éprouver les textes et le focus à distance réelle. Le premier prototype technique doit démontrer une lecture sur chaque plateforme avec le même jeu de médias de test.

La maquette de navigateur n'établit pas la compatibilité des moteurs web des anciennes TV. Les polices, dimensions, mémoire, décodage et réactions de la télécommande seront ajustés sur les appareils de référence.
