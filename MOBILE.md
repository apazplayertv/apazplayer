# ApazPlayer sur Android et iPhone

## Essayer sur le même Wi-Fi

1. Sur le PC, lancer **Lancer-ApazPlayer-Mobile.cmd**. Le lanceur remplace le service PC si nécessaire ; une lecture en cours sera arrêtée.
2. La page de connexion s’ouvre sur le PC. Elle est aussi disponible à http://127.0.0.1:4174/mobile-pair.
3. Connecter le téléphone au même réseau domestique et ouvrir l’adresse IPv4 affichée dans Chrome Android ou Safari iPhone. `127.0.0.1` sur le téléphone désigne le téléphone lui-même.
4. Saisir le code du PC. Il expire après cinq minutes ; recharger la page du PC pour obtenir un nouveau code. Après cinq essais incorrects, attendre une minute.
5. Si le catalogue de démonstration apparaît, ouvrir **••• → Vos sources → Utiliser cette source**.

Le PC doit rester allumé, connecté et éveillé. Une seule lecture est active entre tous les appareils. Le téléphone utilise le service et FFmpeg du PC : il ne s’agit pas encore d’une application autonome Android/iOS. Ma liste et les positions restent propres au navigateur et à l’adresse utilisée.

## Ergonomie

- Navigation principale en bas : Accueil, Direct, Films, Séries, Ma liste. Sources et Paramètres sont accessibles par le bouton ••• en haut.
- Commandes tactiles agrandies, champs de 16 px, prise en compte des zones sûres et du format paysage.
- Le verrouillage ou le passage en arrière-plan met le lecteur en pause et libère le flux. Au retour, toucher Reprendre ; pour le direct, la reprise se fait sur le direct actuel.
- Le plein écran vidéo natif WebKit est prévu lorsque Safari le propose. Le réglage de volume sur iPhone peut nécessiter les touches physiques du téléphone.

## Réseau et limites

Le mode Wi-Fi est volontairement activé par un lanceur distinct. Il conserve le contrôle Host/Origin et exige un cookie de session HttpOnly/SameSite pour les requêtes du téléphone. Le code et les sessions sont renouvelés au redémarrage ; les sessions expirent après huit heures. Le code n’est pas transmis dans l’URL et aucun service tiers ne participe à l’appairage.

Ce prototype utilise HTTP sur le réseau local : le trafic Wi-Fi n’est pas chiffré par l’application. Utiliser un réseau domestique de confiance, sans transfert de port Internet. Le pare-feu Windows peut demander une autorisation de Python pour le réseau privé ; le lanceur ne modifie aucune règle de pare-feu. Un Wi-Fi invité qui isole les appareils empêchera la connexion.

Pour revenir à l’accès PC seul, lancer **Lancer-ApazPlayer.cmd**. Le service Wi-Fi est alors remplacé par le service limité à `127.0.0.1`.

Les vérifications de format dans un navigateur de bureau ne remplacent pas les essais matériels. À valider sur un Samsung et un iPhone : film, épisode, direct, changement de saison, rotation, plein écran, verrouillage/reprise, appels et clavier virtuel. La distribution Play Store/App Store et une installation PWA HTTPS ne sont pas intégrées.
