/* Langue de l'interface ApazPlayer : français, anglais, espagnol, portugais, arabe.
   Le français est le texte d'origine ; dans les autres langues, les textes affichés sont traduits à l'affichage.
   Au premier démarrage, un sélecteur de langue plein écran s'affiche avant l'écran d'activation. */
(()=>{
 'use strict';
 const KEY='apaz-ui-language';
 const CHOSEN_KEY='apaz-lang-chosen-v1';
 const PROMPT_VER_KEY='apaz-lang-prompt-ver-v1';
 const PROMPT_VERSION='1.0.10';
 const supported=['fr','en','es','pt','ar','ja','zh','ru','de','it','nl','pl','tr'];
 const LOCALES={fr:'fr-FR',en:'en-GB',es:'es-ES',pt:'pt-PT',ar:'ar-SA',ja:'ja-JP',zh:'zh-CN',ru:'ru-RU',de:'de-DE',it:'it-IT',nl:'nl-NL',pl:'pl-PL',tr:'tr-TR'};
 const LANGUAGES=[['fr','Français'],['en','English'],['es','Español'],['pt','Português'],['ar','العربية'],['ja','日本語'],['zh','中文'],['ru','Русский'],['de','Deutsch'],['it','Italiano'],['nl','Nederlands'],['pl','Polski'],['tr','Türkçe']];
 const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
 const write=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
 const system=()=>{
  const raw=String((typeof navigator!=='undefined'&&navigator.language)||'fr').toLowerCase().slice(0,2);
  return supported.includes(raw)?raw:'en';
 };
 const stored=read(KEY);
 const lang=supported.includes(stored)?stored:system();
 const needsLanguageChoice=!read(CHOSEN_KEY)&&!supported.includes(stored);
 const NUM='[\\d\\s.,\\u202f\\u00a0]+';
 const one=n=>String(n).replace(/[^\d]/g,'')==='1';

 const D_EN={
  'Contrôle parental':'Parental control', 'État':'Status', 'Désactivé':'Disabled', 'Désactivés':'Disabled', 'Actif (verrouillé)':'Active (locked)', 'Actif (déverrouillé pour cette session)':'Active (unlocked for this session)', 'Masquer les contenus adultes (+18)':'Hide adult content (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'Automatically lock +18 / Adult categories', 'Activer avec un code PIN':'Enable with a PIN code', 'Modifier le code PIN':'Change PIN code', 'Verrouiller maintenant':'Lock now', 'Désactiver':'Disable', 'Activation & Licence (MAC / QR Code)':'Activation & License (MAC / QR Code)', 'Comment mettre à jour ?':'How do I update?', 'Actualiser automatiquement mes sources en arrière-plan':'Automatically refresh my sources in the background', 'Enchaîner automatiquement l’épisode suivant':'Auto-play next episode', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'The language changes immediately; the video player uses it for its messages.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'Selection depends on the tracks in each video. You can change it during playback.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'In the player: A for audio, S for subtitles, N for the next episode.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'Tap the player to show controls and choose your tracks.', 'Couleurs classiques':'Classic colors', 'Espace Membre & Support':'Member Area & Support', 'Accès membre inclus':'Member access included', 'Code Membre':'Member Code', 'Ouvrir mon Espace Membre':'Open my Member Area', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'Scan this QR code with your phone to open your ApazPlayer Member Area directly: license activation, M3U / Xtream playlist upload, and priority support.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'Manage your M3U / Xtream playlists and account from a browser on another device using your Member Code (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'Click to copy your Member Code', 'Langue de l’application':'App language', 'Langue audio préférée':'Preferred audio language', 'Sous-titres préférés':'Preferred subtitles', 'Version et mises à jour':'Version & Updates', 'Version installée':'Installed version', 'Nouvelle version disponible':'New version available', 'Votre lecture':'Playback', 'CLASSIC COLORS':'Classic colors', 'How do I update?':'How do I update?', 'The language changes immediately; the video player uses it for its messages.':'The language changes immediately; the video player uses it for its messages.', 'The selection depends on the tracks in each video. You can change it during playback.':'Selection depends on the tracks in each video. You can change it during playback.', 'In the player: A for audio, S for subtitles, N for the next episode.':'In the player: A for audio, S for subtitles, N for the next episode.',
  'Gérer catégories':'Manage categories', '⚙ Gérer catégories':'⚙ Manage categories', 'Qualité':'Quality', 'Catalogue trop volumineux.':'Catalog is too large.', 'Catalogue trop volumineux':'Catalog is too large', 'Trop d’entrées M3U.':'Too many M3U entries.', 'Choisir / saisir':'Select / edit', 'Revenir':'Back', 'OK Choisir / saisir':'OK Select / edit', 'Retour Revenir':'Back Return', 'Scannez le QR Code pour ajouter votre playlist depuis votre Espace Membre.':'Scan the QR Code to add your playlist from your Member Area.', 'Mode essai : l’ajout de playlist se fait via le QR Code / Espace Membre. Activez une licence pour débloquer l’ajout local illimité.':'Trial mode: add your playlist via QR Code / Member Area. Activate a license to unlock unlimited local addition.', 'Scannez le QR Code ci-dessus depuis votre téléphone pour ajouter votre playlist sur votre Espace Membre, puis cliquez sur Actualiser.':'Scan the QR Code above with your phone to add your playlist in your Member Area, then click Refresh.', 'Scannez le QR Code pour ajouter votre playlist depuis votre Espace Membre (ou activez une licence pour l’ajout local).':'Scan the QR Code to add your playlist from your Member Area (or activate a license for local addition).', 'Ajoutez votre playlist M3U ou compte Xtream directement sur cet appareil.':'Add your M3U playlist or Xtream account directly on this device.', 'Mode essai : ajoutez votre playlist M3U ou Xtream directement sur cet appareil.':'Trial mode: add your M3U or Xtream playlist directly on this device.',
  // Navigation et accueil
  'Accueil':'Home','Films':'Movies','Séries':'Series','Ma liste':'My list','Sources':'Sources','Paramètres':'Settings',
  'Explorez votre catalogue, à votre façon.':'Explore your catalogue, your way.','À regarder, à votre rythme.':'Something to watch, at your own pace.',
  'Le direct, simplement.':'Live TV, made simple.','Un film pour ce soir.':'A movie for tonight.','Encore un épisode ?':'One more episode?',
  'Tout ce que vous aimez.':'Everything you love.','Votre catalogue commence ici.':'Your catalogue starts here.','Un lecteur qui vous ressemble.':'A player that feels like you.',
  'Tous':'All','SÉRIE':'SERIES','Film':'Movie','Série':'Series','✓ Dans mes favoris':'✓ In my favorites','+ Mes favoris':'+ My favorites',
  'VOTRE SOIRÉE COMMENCE ICI':'YOUR EVENING STARTS HERE','À la une':'Featured','Voir la fiche':'View details','On reprend ?':'Continue watching?',
  'Votre prochain moment est ici':'Your next moment is here','Le direct à portée de main':'Live TV at your fingertips','Toutes les chaînes →':'All channels →',
  'À découvrir':'Discover','En cours':'Now','Des histoires à découvrir. À votre rythme.':'Stories to discover. At your own pace.','En direct':'Live',
  'Vos chaînes, le programme en cours et la suite de votre soirée.':'Your channels, what is on now and the rest of your evening.',
  'Chaînes de démonstration':'Demo channels','Programme sélectionné':'Selected program','Ensuite':'Next','Guide de démonstration':'Demo guide',
  'La chaîne et son programme restent visibles pendant la navigation. Retrouvez les informations essentielles sans perdre votre place.':'The channel and its program stay visible while you browse. Find the essentials without losing your place.',
  '▶ Aperçu du lecteur':'▶ Player preview','Le début d’une belle sélection.':'The start of a great selection.',
  'Ajoutez un film ou une série à vos favoris depuis sa fiche pour le retrouver ici.':'Add a movie or series to your favorites from its page to find it here.',
  'Découvrir les films':'Discover movies','Vos favoris':'Your favorites','Une sélection qui vous ressemble.':'A selection made for you.','Aucune source':'No source',
  'Personnalisez ApazPlayer':'Customize ApazPlayer','Choisissez une ambiance. Votre préférence est mémorisée sur cet appareil.':'Pick a mood. Your choice is remembered on this device.',
  'Couleur du thème':'Theme color','La couleur choisie habille les éléments actifs et les commandes.':'The chosen color styles active items and controls.','Choisir un thème':'Choose a theme',
  'Thème & ambiance':'Theme & atmosphere','Transforme toute l’application (fond animé & couleurs).':'Transforms the entire app (animated backdrop & colors).','Couleurs classiques':'Classic colors',
  'Votre espace':'Your space','Source active':'Active source','Favoris':'Favorites','Vos sources et préférences restent enregistrées sur cet appareil.':'Your sources and preferences stay saved on this device.',
  'Gérer mes sources':'Manage my sources','Ajouté à vos favoris':'Added to your favorites','Retiré de vos favoris':'Removed from your favorites','Fermer la fiche':'Close details',
  'Contenu fictif':'Sample content','APERÇU DU LECTEUR':'PLAYER PREVIEW','Fermer le lecteur':'Close player','Votre moment, en plein écran.':'Your moment, full screen.',
  'Aucun flux connecté dans cette maquette.':'No stream connected in this mockup.',
  'La lecture réelle sera intégrée avec le moteur de chaque plateforme. Cette étape permet de concevoir la place des commandes.':'Real playback will be integrated with each platform’s engine. This step lets us design where the controls go.',
  '← Fiche du contenu':'← Content details','Retour à la navigation':'Back to browsing','Aucun résultat dans le catalogue fictif.':'No results in the sample catalogue.',
  'Vos sources':'Your sources','Fermer le menu':'Close menu','Les favoris de la maquette ont été vidés':'Mockup favorites cleared',
  // Sources
  'Votre télévision, à portée de main.':'Your TV, at your fingertips.','Appuyez sur l’étoile d’une chaîne pour la retrouver ici à chaque visite.':'Tap the star on a channel to find it here on every visit.',
  'VOTRE SÉLECTION':'YOUR SELECTION','Mes chaînes favorites':'My favorite channels','Un clic pour retrouver votre direct':'One click to get back to your live TV',
  'Cette page a été ouverte comme un fichier. Lance Lancer-ApazPlayer.cmd puis utilise http://127.0.0.1:4174/ pour connecter ta source.':'This page was opened as a file. Run Lancer-ApazPlayer.cmd, then use http://127.0.0.1:4174/ to connect your source.',
  'Le service des sources est indisponible. Recharge cette page depuis l’application locale.':'The sources service is unavailable. Reload this page from the local app.',
  'L’opération n’a pas abouti. Réessaie.':'The operation did not complete. Try again.','Requête remplacée.':'Request replaced.',
  'Le chargement prend trop de temps. Réessaie dans un instant.':'Loading is taking too long. Try again in a moment.',
  'Le service local est injoignable. Vérifie qu’ApazPlayer est bien démarré puis recharge cette page.':'The local service is unreachable. Make sure ApazPlayer is running, then reload this page.',
  'Mon espace':'My space','CONNECTÉ':'CONNECTED','À CONNECTER':'TO CONNECT','Aucune source connectée':'No source connected','APAZPLAYER · LECTEUR CONNECTÉ':'APAZPLAYER · PLAYER CONNECTED',
  'Films à charger':'Movies to load','Séries à charger':'Series to load','● Connectée':'● Connected','chaînes / entrées importées':'channels / entries imported',
  'Chargement des sources sauvegardées…':'Loading saved sources…','Réessayer':'Try again','Voir les chaînes':'View channels','Utiliser cette source':'Use this source',
  'Actualiser':'Refresh','Retirer':'Remove','Votre première source.':'Your first source.',
  'Une URL M3U ou les trois informations de votre compte Xtream suffisent pour commencer.':'An M3U URL or the three details of your Xtream account are enough to get started.',
  'Ajouter ma source':'Add my source',
  'Vos sources sont sauvegardées localement sur cet appareil. Les liens et mots de passe ne sont pas stockés en clair dans le navigateur.':'Your sources are saved locally on this device. Links and passwords are not stored in plain text in the browser.',
  'Ajoutez votre playlist ou votre compte fournisseur pour retrouver vos chaînes.':'Add your playlist or provider account to find your channels.','+ Ajouter une source':'+ Add a source',
  'Retirer des favoris':'Remove from favorites','Ajouter aux favoris':'Add to favorites','Programme':'Guide','VOTRE SOURCE EST CONNECTÉE':'YOUR SOURCE IS CONNECTED',
  'Parcourir les chaînes →':'Browse channels →','Votre catalogue importé':'Your imported catalogue','Sans mélange avec la démonstration':'Kept separate from the demo',
  'Chargement des chaînes…':'Loading channels…','Aucune chaîne ne correspond à cette recherche.':'No channel matches this search.','Vos chaînes':'Your channels',
  'Toutes les chaînes':'All channels','Rechercher une chaîne':'Search for a channel','Catégorie':'Category','Toutes les catégories':'All categories','Nom de chaîne…':'Channel name…',
  'Trier':'Sort','Ordre du fournisseur':'Provider order','Nom A–Z':'Name A–Z','← Précédent':'← Previous','Suivant →':'Next →',
  'Sélectionne une chaîne pour démarrer la lecture.':'Select a channel to start playback.',
  'Les favoris de vos chaînes seront intégrés avec le lecteur. Les favoris fictifs restent dans la démonstration.':'Your channel favorites will be integrated with the player. Sample favorites stay in the demo.',
  'Cette étape importe le catalogue des chaînes. La connexion des films, séries et épisodes sera ajoutée ensuite.':'This step imports the channel catalogue. Movies, series and episodes will be connected next.',
  'Votre source est bien connectée.':'Your source is connected.','Voir mes chaînes':'View my channels','Fichier M3U':'M3U file','Adresse de la playlist M3U':'M3U playlist address',
  'Collez le lien complet, avec ses paramètres éventuels.':'Paste the full link, including any parameters.','Fichier de playlist':'Playlist file',
  'Le fichier est lu localement. Taille maximale : 64 Mo.':'The file is read locally. Maximum size: 64 MB.','Lien de playlist':'Playlist link','Adresse du serveur':'Server address',
  'Incluez le port si votre fournisseur en indique un.':'Include the port if your provider gives one.','Nom d’utilisateur':'Username','Mot de passe':'Password',
  'Les informations sont transmises à votre fournisseur par le service local, puis sauvegardées chiffrées sur ce PC.':'Your details are sent to your provider by the local service, then saved encrypted on this PC.',
  'Ajouter une source':'Add a source','Utilisez les informations fournies avec votre compte ou votre playlist.':'Use the details provided with your account or playlist.',
  'Fermer l’ajout de source':'Close add source','Type de source':'Source type','Playlist M3U':'M3U playlist','Compte Xtream':'Xtream account','Nom de la source':'Source name',
  'Ex. Mon salon':'E.g. Living room','Vérifier et ajouter':'Verify and add','Annuler':'Cancel',
  'Connexion au fournisseur et vérification du catalogue… Cela peut prendre jusqu’à une minute.':'Connecting to the provider and checking the catalogue… This can take up to a minute.',
  'Choisis un fichier M3U non vide.':'Choose a non-empty M3U file.','Le fichier dépasse 64 Mo.':'The file is larger than 64 MB.',
  'Vérification du fournisseur et mise à jour du catalogue…':'Checking the provider and updating the catalogue…','Fermer':'Close',
  'Cette source sera retirée de cet appareil. Votre abonnement chez le fournisseur reste inchangé.':'This source will be removed from this device. Your subscription with your provider is not affected.',
  'Garder la source':'Keep source','Retirer la source':'Remove source','Source retirée de cet appareil':'Source removed from this device',
  'Chaîne ajoutée aux favoris':'Channel added to favorites','Chaîne retirée des favoris':'Channel removed from favorites','Chargement de votre espace…':'Loading your space…',
  'Votre catalogue est indisponible':'Your catalogue is unavailable','Choisissez votre source':'Choose your source','Sélectionnez une source pour retrouver votre catalogue.':'Select a source to find your catalogue.',
  'Voir mes sources':'View my sources','Votre catalogue commence ici':'Your catalogue starts here',
  'Ajoutez votre playlist M3U ou votre compte Xtream pour retrouver vos chaînes, films et séries.':'Add your M3U playlist or Xtream account to find your channels, movies and series.',
  '+ Ajouter ma première source':'+ Add my first source','QR Code · Smartphone / Licence':'QR Code · Phone / License','Aucun contenu n’est fourni par ApazPlayer.':'ApazPlayer does not provide any content.',
  'Ouvrir ApazPlayer pour connecter une source':'Open ApazPlayer to connect a source','Cette copie affiche seulement l’interface. Lance Lancer-ApazPlayer.cmd, puis utilise l’application locale.':'This copy only shows the interface. Run Lancer-ApazPlayer.cmd, then use the local app.',
  'Ouvrir l’application locale →':'Open the local app →','Ajoutez votre première source':'Add your first source',
  'La recherche sera disponible une fois votre playlist M3U ou compte Xtream connecté.':'Search will be available once your M3U playlist or Xtream account is connected.',
  // Catalogue
  'Import du catalogue en cours':'Catalogue import in progress','Une partie du catalogue reste à charger':'Part of the catalogue is still to be loaded','Import interrompu':'Import interrupted',
  'Chargement progressif…':'Loading progressively…','Progression de l’import':'Import progress','Les titres déjà chargés sont consultables. Vous pouvez continuer à naviguer.':'Titles already loaded can be browsed. You can keep navigating.',
  'Reprendre l’import':'Resume import','Année récente':'Most recent year','Chargement du catalogue… Le premier import peut prendre quelques instants.':'Loading the catalogue… The first import can take a moment.',
  'Aucun titre chargé pour cette sélection pour le moment.':'No title loaded for this selection yet.','Aucun titre ne correspond à cette sélection.':'No title matches this selection.',
  'Rechercher un titre':'Search for a title','Titre…':'Title…','Aucun épisode transmis pour cette saison.':'No episodes provided for this season.','Chargement de la fiche…':'Loading details…',
  '▶ Lire le film':'▶ Play movie','Voir les épisodes ↓':'View episodes ↓','✓ Dans Ma liste':'✓ In My list','+ Ma liste':'+ My list','Synopsis non renseigné par le fournisseur.':'Synopsis not provided by the provider.',
  'Réalisation :':'Director:','Distribution :':'Cast:','Saison':'Season','Aucune saison transmise par le fournisseur.':'No season provided by the provider.',
  'Genres de films':'Movie genres','Genres de séries':'Series genres','Catégories TV':'TV categories','Tout':'All','Catégories indisponibles pour :':'Categories unavailable for:',
  'Chargement de vos catégories…':'Loading your categories…','Aucune catégorie ne correspond à cette sélection.':'No category matches this selection.','À chaque envie, son genre.':'A genre for every mood.',
  'Choisissez un genre de film ou de série, ou parcourez les groupes de chaînes proposés par votre source.':'Choose a movie or series genre, or browse the channel groups offered by your source.',
  'Type de contenu':'Content type','Trouver un genre ou une catégorie':'Find a genre or category','Catégories':'Categories','Explorer les catégories':'Explore categories',
  // Accueil, recherche, reprise
  'Chaîne à retrouver':'Channel to find','Titre à retrouver':'Title to find','Reprendre la lecture':'Resume playback','Regarder en direct':'Watch live','Chaînes récemment regardées':'Recently watched channels',
  'Toutes les chaînes ›':'All channels ›','Reprendre':'Resume','Découvrir':'Discover','↺ Du début':'↺ From the start','Retirer ×':'Remove ×','Tout voir ›':'See all ›',
  'Les films ne sont pas disponibles pour le moment.':'Movies are not available right now.','Les séries ne sont pas disponibles pour le moment.':'Series are not available right now.',
  'Le direct est temporairement indisponible.':'Live TV is temporarily unavailable.','Regarder':'Watch','Découvrir les épisodes':'Discover episodes','Retirer de Ma liste':'Remove from My list','Ajouter à Ma liste':'Add to My list',
  'À découvrir dans votre catalogue':'Discover in your catalogue','Sélection précédente':'Previous selection','Sélection suivante':'Next selection','À DÉCOUVRIR SUR APAZPLAYER':'DISCOVER ON APAZPLAYER',
  'Installez-vous. Retrouvez ce titre et tout votre catalogue dans votre espace.':'Make yourself comfortable. Find this title and your whole catalogue in your space.','Dans votre catalogue':'In your catalogue',
  'Préparation de votre sélection…':'Preparing your selection…','Retrouvez votre télévision en direct et gérez vos sources.':'Find your live TV and manage your sources.','Explorer le direct →':'Explore live TV →',
  'Des films pour votre soirée':'Movies for your evening','Votre prochaine série':'Your next series','Récemment regardée':'Recently watched','Votre télévision, en direct':'Your TV, live',
  'Vos prochaines envies commencent ici.':'Your next watch starts here.','Utilisez le bouton + sur une fiche pour garder un film ou une série à portée de main.':'Use the + button on a title to keep a movie or series within reach.',
  'Explorer les films':'Explore movies','VOTRE SÉLECTION PERSONNELLE':'YOUR PERSONAL SELECTION','Les films et séries que vous avez envie de retrouver.':'The movies and series you want to come back to.',
  'Qu’avez-vous envie de regarder ?':'What do you feel like watching?','Saisissez un titre pour explorer votre catalogue.':'Type a title to explore your catalogue.','Fermer la recherche':'Close search',
  'Un film, une série, une chaîne…':'A movie, a series, a channel…','Rechercher dans votre catalogue':'Search your catalogue','Recherche en cours…':'Searching…','Chaînes TV':'TV channels',
  'Le catalogue est indisponible pour le moment. Réessayez dans quelques instants.':'The catalogue is unavailable right now. Try again in a few moments.','Aucun résultat pour cette recherche.':'No results for this search.',
  // Réglages de lecture
  'Automatique':'Automatic','Anglais':'English','Espagnol':'Spanish','Allemand':'German','Italien':'Italian','Portugais':'Portuguese','Arabe':'Arabic','Aperçu local':'Local preview',
  'Épisode suivant disponible':'Next episode available','Désactivés':'Off',
  'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'In the player: A for audio, S for subtitles, N for the next episode.',
  'Votre lecture':'Your playback','Langue audio préférée':'Preferred audio language','Sous-titres préférés':'Preferred subtitles',
  'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'The selection depends on the tracks in each video. You can change it during playback.',
  'Enchaîner automatiquement l’épisode suivant':'Automatically play the next episode','Version et mises à jour':'Version and updates','Version installée':'Installed version',
  'Les mises à jour s’installent manuellement. Vos sources et préférences restent sur cet appareil.':'Updates are installed manually. Your sources and preferences stay on this device.',
  'Comment mettre à jour ?':'How do I update?','Langue de l’application':'App language',
  'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'The language changes immediately; the video player uses it for its messages.',
  'LECTURE':'PLAYBACK','Compte fournisseur inactif':'Inactive provider account',
  'Le fournisseur indique que ce compte est expiré ou inactif. Vérifiez votre abonnement auprès de lui.':'The provider says this account is expired or inactive. Check your subscription with them.',
  'Fournisseur temporairement saturé':'Provider temporarily overloaded','Le fournisseur refuse momentanément de nouvelles requêtes. Patientez quelques instants avant de réessayer.':'The provider is temporarily refusing new requests. Wait a few moments before trying again.',
  'Limite de connexions signalée':'Connection limit reported','Le fournisseur signale une limite de connexions. Arrêtez les lectures sur les autres appareils puis réessayez.':'The provider reports a connection limit. Stop playback on other devices, then try again.',
  'Accès refusé par le fournisseur':'Access refused by the provider','Vérifiez les identifiants et les restrictions de votre abonnement. Un refus d’accès ne permet pas à lui seul de conclure que le compte est expiré.':'Check your credentials and your subscription restrictions. A refused access alone does not mean the account has expired.',
  'Format vidéo incompatible':'Incompatible video format','Le lecteur ne peut pas décoder ce flux. Essayez une autre version du contenu ou vérifiez les formats proposés par le fournisseur.':'The player cannot decode this stream. Try another version of the content or check the formats offered by the provider.',
  'Contenu indisponible':'Content unavailable','Ce contenu n’est plus accessible à l’adresse fournie. Actualisez votre source depuis Sources.':'This content is no longer available at the given address. Refresh your source from Sources.',
  'Connexion au flux interrompue':'Stream connection interrupted','Vérifiez votre connexion Internet puis réessayez. Le serveur du fournisseur peut également être temporairement indisponible.':'Check your Internet connection, then try again. The provider’s server may also be temporarily unavailable.',
  'Lecture indisponible':'Playback unavailable','Lecture indisponible.':'Playback unavailable.','Le flux n’a pas pu être lu. Réessayez ou choisissez une autre version du contenu ; la cause exacte n’est pas fournie par le serveur.':'The stream could not be played. Try again or choose another version of the content; the exact cause is not provided by the server.',
  'Guide TV':'TV guide','Chargement du programme…':'Loading the schedule…','Fermer le guide':'Close guide','Programme non renseigné':'Program not provided','Chaîne TV':'TV channel',
  'Programme en cours non renseigné.':'Current program not provided.','À suivre':'Up next','Programme suivant non renseigné.':'Next program not provided.',
  'Le fournisseur ne fournit pas de guide pour cette chaîne.':'The provider does not offer a guide for this channel.','Le guide est momentanément indisponible. La chaîne peut toujours être regardée.':'The guide is temporarily unavailable. The channel can still be watched.',
  'Préférence enregistrée':'Preference saved','MISE À JOUR MANUELLE':'MANUAL UPDATE','Garder ApazPlayer à jour':'Keep ApazPlayer up to date',
  'Récupérez la nouvelle version auprès de la personne qui vous a fourni ApazPlayer. Fermez le lecteur et l’application, puis installez le nouveau fichier par-dessus la version actuelle.':'Get the new version from the person who provided ApazPlayer. Close the player and the application, then install the new file over the current version.',
  'Conservez l’application existante : la désinstaller peut effacer ses données locales. Sous Android, la mise à jour doit utiliser la même signature que la version installée.':'Keep the existing application: uninstalling it may erase its local data. On Android, the update must use the same signature as the installed version.',
  // Page d'accueil statique
  'ApazPlayer — Votre cinéma, votre télévision':'ApazPlayer — Your cinema, your television','DONNEZ DES AILES À VOS ENVIES.':'GIVE YOUR AMBITIONS WINGS.','LE PLAISIR DE REGARDER.':'THE JOY OF WATCHING.',
  'DÉMO':'DEMO','Rechercher':'Search','Naviguer':'Navigate','Entrée':'Enter','Choisir':'Choose','Échap':'Esc','Retour':'Back','Navigation principale':'Main navigation',
  'Plus : sources et paramètres':'More: sources and settings','Rechercher un contenu':'Search for content','Heure de Paris':'Paris time','Heure locale':'Local time',
  'APAZPLAYER WINDOWS · VOS CONTENUS':'APAZPLAYER WINDOWS · YOUR CONTENT','Application Windows · données conservées sur cet ordinateur':'Windows app · data kept on this computer',
  'TV en direct':'Live TV','● DIRECT':'● LIVE','PROGRAMME FICTIF':'SAMPLE PROGRAM','APAZPLAYER · VOTRE ESPACE PERSONNEL':'APAZPLAYER · YOUR PERSONAL SPACE','VOTRE CATALOGUE':'YOUR CATALOGUE','ACTUALISATION':'REFRESH',
  'BIENVENUE SUR APAZPLAYER':'WELCOME TO APAZPLAYER','EXPLOREZ VOTRE CATALOGUE':'EXPLORE YOUR CATALOGUE','VOTRE ESPACE APAZPLAYER':'YOUR APAZPLAYER SPACE','Qu’allez-vous regarder ?':'What are you going to watch?',
  'VOTRE SALON, VOS ENVIES':'YOUR LIVING ROOM, YOUR WISHES','MAQUETTE INTERACTIVE · CONTENUS FICTIFS':'INTERACTIVE MOCKUP · SAMPLE CONTENT','ApazPlayer, accueil':'ApazPlayer, home','▶ Regarder':'▶ Watch','Recommencer':'Restart',
  // Licence, Activation & QR Code
  'Appareil suspendu':'Device suspended','Votre période d’essai de 30 jours est terminée':'Your 30-day free trial has ended','Activation & Portail ApazPlayer':'Activation & ApazPlayer Portal',
  'Activez cet appareil depuis votre téléphone ou ordinateur sur le portail ApazPlayer, puis cliquez sur « Actualiser ».':'Activate this device from your phone or computer on the ApazPlayer portal, then click “Refresh”.',
  'Licence À vie active sur cet appareil. Vous pouvez gérer vos playlists à distance sur le portail.':'Lifetime license active on this device. You can manage your playlists remotely on the portal.',
  'LICENCE À VIE':'LIFETIME LICENSE','LICENCE 1 AN':'1-YEAR LICENSE','ESSAI 30 JOURS':'30-DAY TRIAL','ACTIVATION REQUISE':'ACTIVATION REQUIRED',
  'Scannez avec votre téléphone':'Scan with your phone','ADRESSE MAC':'MAC ADDRESS','DEVICE KEY':'DEVICE KEY','Portail :':'Portal:',
  'J’ai activé mon appareil — Actualiser':'I activated my device — Refresh','Activer sur le portail':'Activate on portal','Continuer l’essai':'Continue trial',
  'Vérification…':'Checking…','Activer maintenant':'Activate now','Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Activation server unreachable. Check your Internet connection.',
  // Messages du service local
  'Accès réservé au réseau privé.':'Access restricted to the private network.','Accès réservé à ApazPlayer Windows.':'Access restricted to ApazPlayer Windows.','Action réservée au PC.':'Action reserved for the PC.',
  'Chaîne introuvable.':'Channel not found.','Épisode introuvable.':'Episode not found.','FFmpeg est nécessaire pour la lecture sur ce PC.':'FFmpeg is required for playback on this PC.',
  'La liste des épisodes renvoyée par le fournisseur est invalide.':'The episode list returned by the provider is invalid.','La session de lecture est terminée. Relance le contenu.':'The playback session has ended. Start the content again.',
  'La source a changé. Réessaie le chargement.':'The source has changed. Try loading again.','Le catalogue atteint la limite de 150 000 titres. Les titres déjà chargés restent accessibles.':'The catalogue reached the limit of 150,000 titles. Titles already loaded remain available.',
  'Le catalogue dépasse 150 000 titres.':'The catalogue exceeds 150,000 titles.','Le fournisseur a renvoyé une réponse de catalogue invalide.':'The provider returned an invalid catalogue response.',
  'Le fournisseur ne permet pas de fractionner ce catalogue. Les catégories sont indisponibles.':'The provider does not allow splitting this catalogue. Categories are unavailable.',
  'Le fournisseur n’a pas renvoyé une liste valide.':'The provider did not return a valid list.','Le moteur vidéo n’a pas pu démarrer.':'The video engine could not start.',
  'Les films et séries sont disponibles ici pour les comptes Xtream. La classification M3U sera ajoutée séparément.':'Movies and series are available here for Xtream accounts. M3U classification will be added separately.',
  'Liste de catégorie invalide.':'Invalid category list.','Numéro de page invalide.':'Invalid page number.','Segment vidéo indisponible.':'Video segment unavailable.'
 };

 const D_ES={
  'Contrôle parental':'Control parental', 'État':'Estado', 'Désactivé':'Desactivado', 'Désactivés':'Desactivados', 'Actif (verrouillé)':'Activo (bloqueado)', 'Actif (déverrouillé pour cette session)':'Activo (desbloqueado en esta sesión)', 'Masquer les contenus adultes (+18)':'Ocultar contenido para adultos (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'Bloquear automáticamente categorías +18 / Adultos', 'Activer avec un code PIN':'Activar con código PIN', 'Modifier le code PIN':'Cambiar código PIN', 'Verrouiller maintenant':'Bloquear ahora', 'Désactiver':'Desactivar', 'Activation & Licence (MAC / QR Code)':'Activación y Licencia (MAC / QR)', 'Comment mettre à jour ?':'¿Cómo actualizar?', 'Actualiser automatiquement mes sources en arrière-plan':'Actualizar mis fuentes automáticamente en segundo plano', 'Enchaîner automatiquement l’épisode suivant':'Reproducir automáticamente el siguiente episodio', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'El idioma cambia al instante; el reproductor lo usa para sus mensajes.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'La selección depende de las pistas del vídeo. Puedes cambiarla al reproducir.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'En el reproductor: A para audio, S para subtítulos, N para el siguiente episodio.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'Toca el reproductor para ver los controles y elegir pistas.', 'Couleurs classiques':'Colores clásicos', 'Espace Membre & Support':'Área de Miembros y Soporte', 'Accès membre inclus':'Acceso de miembro incluido', 'Code Membre':'Código de Miembro', 'Ouvrir mon Espace Membre':'Abrir mi Área de Miembros', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'Escanea este código QR con tu móvil para abrir tu Área de Miembros ApazPlayer: activación de licencia, envío de listas M3U / Xtream y soporte prioritario.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'Gestiona tus listas M3U / Xtream y tu cuenta desde el navegador en otro dispositivo con tu Código de Miembro (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'Haz clic para copiar tu Código de Miembro', 'Langue de l’application':'Idioma de la aplicación', 'Langue audio préférée':'Idioma de audio preferido', 'Sous-titres préférés':'Subtítulos preferidos', 'Version et mises à jour':'Versión y actualizaciones', 'Version installée':'Versión instalada', 'Nouvelle version disponible':'Nueva versión disponible', 'Votre lecture':'Reproducción', 'CLASSIC COLORS':'Colores clásicos', 'How do I update?':'¿Cómo actualizar?', 'The language changes immediately; the video player uses it for its messages.':'El idioma cambia al instante.', 'The selection depends on the tracks in each video. You can change it during playback.':'Depende de las pistas del vídeo.', 'In the player: A for audio, S for subtitles, N for the next episode.':'En el reproductor: A audio, S subtítulos, N siguiente episodio.',
  'Gérer catégories':'Gestionar categorías', '⚙ Gérer catégories':'⚙ Gestionar categorías', 'Qualité':'Calidad', 'Catalogue trop volumineux.':'Catálogo demasiado grande.', 'Catalogue trop volumineux':'Catálogo demasiado grande', 'Choisir / saisir':'Elegir / escribir', 'Revenir':'Volver',
  'Accueil':'Inicio','Films':'Películas','Séries':'Series','Ma liste':'Mi lista','Sources':'Fuentes','Paramètres':'Ajustes','TV en direct':'TV en vivo',
  'Catégories':'Categorías','Rechercher':'Buscar','Fermer':'Cerrar','Annuler':'Cancelar','Actualiser':'Actualizar','Retirer':'Eliminar','Réessayer':'Reintentar',
  'Ajouter une source':'Añadir una fuente','+ Ajouter une source':'+ Añadir una fuente','QR Code · Smartphone / Licence':'Código QR · Móvil / Licencia','+ Ajouter ma première source':'+ Añadir mi primera fuente',
  'Ajouter ma source':'Añadir mi fuente','Gérer mes sources':'Gestionar mis fuentes','Voir mes sources':'Ver mis fuentes','Vos sources':'Tus fuentes',
  'Mon espace':'Mi espacio','Votre espace':'Tu espacio','Aucune source':'Sin fuente','Aucune source connectée':'Ninguna fuente conectada',
  'Playlist M3U':'Lista M3U','Compte Xtream':'Cuenta Xtream','Nom de la source':'Nombre de la fuente','Adresse du serveur':'Dirección del servidor',
  'Nom d’utilisateur':'Usuario','Mot de passe':'Contraseña','Vérifier et ajouter':'Verificar y añadir','Adresse de la playlist M3U':'Dirección de la lista M3U',
  'Toutes les chaînes':'Todos los canales','Vos chaînes':'Tus canales','Mes chaînes favorites':'Mis canales favoritos','Rechercher une chaîne':'Buscar un canal',
  'Rechercher un titre':'Buscar un título','Toutes les catégories':'Todas las categorías','Catégorie':'Categoría','Trier':'Ordenar','En direct':'En vivo',
  '▶ Regarder':'▶ Ver','▶ Lire le film':'▶ Ver película','Reprendre':'Reanudar','Reprendre la lecture':'Reanudar reproducción','Recommencer':'Reiniciar',
  'Découvrir':'Descubrir','Favoris':'Favoritos','Vos favoris':'Tus favoritos','+ Ma liste':'+ Mi lista','✓ Dans Ma liste':'✓ En Mi lista',
  'Personnalisez ApazPlayer':'Personaliza ApazPlayer','Couleur du thème':'Color del tema','Votre lecture':'Tu reproducción','Langue de l’application':'Idioma de la aplicación',
  'Langue audio préférée':'Idioma de audio preferido','Sous-titres préférés':'Subtítulos preferidos','Désactivés':'Desactivados','Automatique':'Automático',
  'Enchaîner automatiquement l’épisode suivant':'Reproducir automáticamente el siguiente episodio','Version et mises à jour':'Versión y actualizaciones','Version installée':'Versión instalada',
  'Naviguer':'Navegar','Entrée':'Entrar','Choisir':'Elegir','Échap':'Esc','Retour':'Volver','Guide TV':'Guía TV','Programme':'Guía',
  'Appareil suspendu':'Dispositivo suspendido','Votre période d’essai de 30 jours est terminée':'Tu período de prueba de 30 días ha terminado',
  'Activation & Portail ApazPlayer':'Activación y Portal ApazPlayer',
  'Activez cet appareil depuis votre téléphone ou ordinateur sur le portail ApazPlayer, puis cliquez sur « Actualiser ».':'Activa este dispositivo desde tu teléfono u ordenador en el portal de ApazPlayer y luego pulsa « Actualizar ».',
  'Licence À vie active sur cet appareil. Vous pouvez gérer vos playlists à distance sur le portail.':'Licencia de por vida activa en este dispositivo. Puedes gestionar tus listas a distancia en el portal.',
  'LICENCE À VIE':'LICENCIA DE POR VIDA','LICENCE 1 AN':'LICENCIA 1 AÑO','ESSAI 30 JOURS':'PRUEBA 30 DÍAS','ACTIVATION REQUISE':'ACTIVACIÓN REQUERIDA',
  'Scannez avec votre téléphone':'Escanea con tu teléfono','ADRESSE MAC':'DIRECCIÓN MAC','DEVICE KEY':'DEVICE KEY','Portail :':'Portal:',
  'J’ai activé mon appareil — Actualiser':'Ya activé mi dispositivo — Actualizar','Activer sur le portail':'Activar en el portal','Continuer l’essai':'Continuar prueba',
  'Vérification…':'Verificando…','Activer maintenant':'Activar ahora','Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Servidor de activación inaccesible. Comprueba tu conexión a Internet.'
 };

 const D_PT={
  'Contrôle parental':'Controlo parental', 'État':'Estado', 'Désactivé':'Desativado', 'Désactivés':'Desativados', 'Actif (verrouillé)':'Ativo (bloqueado)', 'Actif (déverrouillé pour cette session)':'Ativo (desbloqueado nesta sessão)', 'Masquer les contenus adultes (+18)':'Ocultar conteúdo adulto (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'Bloquear automaticamente categorias +18 / Adultos', 'Activer avec un code PIN':'Ativar com código PIN', 'Modifier le code PIN':'Alterar código PIN', 'Verrouiller maintenant':'Bloquear agora', 'Désactiver':'Desativar', 'Activation & Licence (MAC / QR Code)':'Ativação e Licença (MAC / QR)', 'Comment mettre à jour ?':'Como atualizar?', 'Actualiser automatiquement mes sources en arrière-plan':'Atualizar automaticamente as minhas fontes em segundo plano', 'Enchaîner automatiquement l’épisode suivant':'Reproduzir automaticamente o próximo episódio', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'O idioma muda de imediato; o leitor usa-o nas suas mensagens.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'A seleção depende das faixas do vídeo. Pode alterá-la durante a reprodução.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'No leitor: A para áudio, S para legendas, N para o próximo episódio.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'Toque no leitor para mostrar os controlos e escolher faixas.', 'Couleurs classiques':'Cores clássicas', 'Espace Membre & Support':'Área de Membro e Suporte', 'Accès membre inclus':'Acesso de membro incluído', 'Code Membre':'Código de Membro', 'Ouvrir mon Espace Membre':'Abrir a minha Área de Membro', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'Digitalize este QR com o telemóvel para abrir a sua Área de Membro ApazPlayer: ativação de licença, envio de listas M3U / Xtream e suporte prioritário.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'Gira as suas listas M3U / Xtream e a conta num navegador com o seu Código de Membro (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'Clique para copiar o Código de Membro', 'Langue de l’application':'Idioma da aplicação', 'Langue audio préférée':'Idioma de áudio preferido', 'Sous-titres préférés':'Legendas preferidas', 'Version et mises à jour':'Versão e atualizações', 'Version installée':'Versão instalada', 'Nouvelle version disponible':'Nova versão disponível', 'Votre lecture':'Reprodução', 'CLASSIC COLORS':'Cores clássicas', 'How do I update?':'Como atualizar?', 'The language changes immediately; the video player uses it for its messages.':'O idioma muda de imediato.', 'The selection depends on the tracks in each video. You can change it during playback.':'Depende das faixas do vídeo.', 'In the player: A for audio, S for subtitles, N for the next episode.':'No leitor: A áudio, S legendas, N próximo episódio.',
  'Gérer catégories':'Gerir categorias', '⚙ Gérer catégories':'⚙ Gerir categorias', 'Qualité':'Qualidade', 'Catalogue trop volumineux.':'Catálogo demasiado grande.', 'Catalogue trop volumineux':'Catálogo demasiado grande', 'Choisir / saisir':'Escolher / escrever', 'Revenir':'Voltar',
  'Accueil':'Início','Films':'Filmes','Séries':'Séries','Ma liste':'Minha lista','Sources':'Fontes','Paramètres':'Configurações','TV en direct':'TV ao vivo',
  'Catégories':'Categorias','Rechercher':'Pesquisar','Fermer':'Fechar','Annuler':'Cancelar','Actualiser':'Atualizar','Retirer':'Remover','Réessayer':'Tentar novamente',
  'Ajouter une source':'Adicionar fonte','+ Ajouter une source':'+ Adicionar fonte','QR Code · Smartphone / Licence':'Código QR · Telemóvel / Licença','+ Ajouter ma première source':'+ Adicionar minha primeira fonte',
  'Ajouter ma source':'Adicionar minha fonte','Gérer mes sources':'Gerenciar fontes','Voir mes sources':'Ver fontes','Vos sources':'Suas fontes',
  'Mon espace':'Meu espaço','Votre espace':'Seu espaço','Aucune source':'Nenhuma fonte','Aucune source connectée':'Nenhuma fonte conectada',
  'Playlist M3U':'Playlist M3U','Compte Xtream':'Conta Xtream','Nom de la source':'Nome da fonte','Adresse du serveur':'Endereço do servidor',
  'Nom d’utilisateur':'Usuário','Mot de passe':'Senha','Vérifier et ajouter':'Verificar e adicionar','Adresse de la playlist M3U':'Endereço da playlist M3U',
  'Toutes les chaînes':'Todos os canais','Vos chaînes':'Seus canais','Mes chaînes favorites':'Meus canais favoritos','Rechercher une chaîne':'Pesquisar canal',
  'Rechercher un titre':'Pesquisar título','Toutes les catégories':'Todas as categorias','Catégorie':'Categoria','Trier':'Ordenar','En direct':'Ao vivo',
  '▶ Regarder':'▶ Assistir','▶ Lire le film':'▶ Assistir filme','Reprendre':'Continuar','Reprendre la lecture':'Continuar reprodução','Recommencer':'Reiniciar',
  'Découvrir':'Descobrir','Favoris':'Favoritos','Vos favoris':'Seus favoritos','+ Ma liste':'+ Minha lista','✓ Dans Ma liste':'✓ Na Minha lista',
  'Personnalisez ApazPlayer':'Personalize o ApazPlayer','Couleur du thème':'Cor do tema','Votre lecture':'Sua reprodução','Langue de l’application':'Idioma do aplicativo',
  'Langue audio préférée':'Idioma de áudio preferido','Sous-titres préférés':'Legendas preferidas','Désactivés':'Desativadas','Automatique':'Automático',
  'Enchaîner automatiquement l’épisode suivant':'Reproduzir automaticamente o próximo episódio','Version et mises à jour':'Versão e atualizações','Version installée':'Versão instalada',
  'Naviguer':'Navegar','Entrée':'Enter','Choisir':'Escolher','Échap':'Esc','Retour':'Voltar','Guide TV':'Guia TV','Programme':'Guia',
  'Appareil suspendu':'Dispositivo suspenso','Votre période d’essai de 30 jours est terminée':'Seu período de teste de 30 dias terminou',
  'Activation & Portail ApazPlayer':'Ativação e Portal ApazPlayer',
  'Activez cet appareil depuis votre téléphone ou ordinateur sur le portail ApazPlayer, puis cliquez sur « Actualiser ».':'Ative este dispositivo pelo celular ou computador no portal ApazPlayer e clique em « Atualizar ».',
  'Licence À vie active sur cet appareil. Vous pouvez gérer vos playlists à distance sur le portail.':'Licença vitalícia ativa neste dispositivo. Você pode gerenciar suas playlists remotamente no portal.',
  'LICENCE À VIE':'LICENÇA VITALÍCIA','LICENCE 1 AN':'LICENÇA 1 ANO','ESSAI 30 JOURS':'TESTE 30 DIAS','ACTIVATION REQUISE':'ATIVAÇÃO NECESSÁRIA',
  'Scannez avec votre téléphone':'Escaneie com seu celular','ADRESSE MAC':'ENDEREÇO MAC','DEVICE KEY':'DEVICE KEY','Portail :':'Portal:',
  'J’ai activé mon appareil — Actualiser':'Já ativei meu dispositivo — Atualizar','Activer sur le portail':'Ativar no portal','Continuer l’essai':'Continuar teste',
  'Vérification…':'Verificando…','Activer maintenant':'Ativar agora','Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Servidor de ativação inacessível. Verifique sua conexão com a Internet.'
 };

 const D_AR={
  'Contrôle parental':'الرقابة الأبوية', 'État':'الحالة', 'Désactivé':'معطّل', 'Désactivés':'معطّلة', 'Actif (verrouillé)':'نشط (مقفل)', 'Actif (déverrouillé pour cette session)':'نشط (مفتوح لهذه الجلسة)', 'Masquer les contenus adultes (+18)':'إخفاء محتوى البالغين (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'قفل فئات البالغين (+18) تلقائيًا', 'Activer avec un code PIN':'التفعيل برمز PIN', 'Modifier le code PIN':'تغيير رمز PIN', 'Verrouiller maintenant':'قفل الآن', 'Désactiver':'تعطيل', 'Activation & Licence (MAC / QR Code)':'التفعيل والترخيص (MAC / QR)', 'Comment mettre à jour ?':'كيف أُحدّث التطبيق؟', 'Actualiser automatiquement mes sources en arrière-plan':'تحديث مصادري تلقائيًا في الخلفية', 'Enchaîner automatiquement l’épisode suivant':'تشغيل الحلقة التالية تلقائيًا', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'تتغير اللغة فورًا؛ ويستخدمها المشغل لرسائله.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'يعتمد الاختيار على المسارات المتاحة في الفيديو ويمكن تغييره أثناء التشغيل.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'في المشغل: A للصوت، S للترجمة، N للحلقة التالية.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'المس المشغل لإظهار عناصر التحكم واختيار المسارات.', 'Couleurs classiques':'ألوان كلاسيكية', 'Espace Membre & Support':'منطقة الأعضاء والدعم', 'Accès membre inclus':'دخول الأعضاء مضمّن', 'Code Membre':'رمز العضوية', 'Ouvrir mon Espace Membre':'فتح منطقة الأعضاء', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'امسح رمز QR بهاتفك لفتح منطقة أعضاء ApazPlayer مباشرةً: تفعيل الترخيص، رفع قوائم M3U / Xtream والدعم ذو الأولوية.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'أدر قوائم M3U / Xtream وحسابك من متصفح جهاز آخر باستخدام رمز العضوية (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'انقر لنسخ رمز العضوية', 'Langue de l’application':'لغة التطبيق', 'Langue audio préférée':'لغة الصوت المفضلة', 'Sous-titres préférés':'الترجمة المفضلة', 'Version et mises à jour':'الإصدار والتحديثات', 'Version installée':'الإصدار المثبّت', 'Nouvelle version disponible':'يتوفر إصدار جديد', 'Votre lecture':'التشغيل', 'CLASSIC COLORS':'ألوان كلاسيكية', 'How do I update?':'كيف أُحدّث؟', 'The language changes immediately; the video player uses it for its messages.':'تتغير اللغة فورًا.', 'The selection depends on the tracks in each video. You can change it during playback.':'يعتمد على المسارات المتاحة في الفيديو.', 'In the player: A for audio, S for subtitles, N for the next episode.':'في المشغل: A للصوت، S للترجمة، N للحلقة التالية.',
  'Gérer catégories':'إدارة الفئات', '⚙ Gérer catégories':'⚙ إدارة الفئات', 'Qualité':'الجودة', 'Catalogue trop volumineux.':'الكتالوج كبير جدًا.', 'Catalogue trop volumineux':'الكتالوج كبير جدًا', 'Choisir / saisir':'اختيار / إدخال', 'Revenir':'رجوع',
  'Accueil':'الرئيسية','Films':'الأفلام','Séries':'المسلسلات','Ma liste':'قائمتي','Sources':'المصادر','Paramètres':'الإعدادات','TV en direct':'البث المباشر',
  'Catégories':'الفئات','Rechercher':'بحث','Fermer':'إغلاق','Annuler':'إلغاء','Actualiser':'تحديث','Retirer':'إزالة','Réessayer':'إعادة المحاولة',
  'Ajouter une source':'إضافة مصدر','+ Ajouter une source':'+ إضافة مصدر','QR Code · Smartphone / Licence':'رمز QR · الهاتف / الترخيص','+ Ajouter ma première source':'+ إضافة أول مصدر',
  'Ajouter ma source':'إضافة مصدري','Gérer mes sources':'إدارة مصادري','Voir mes sources':'عرض مصادري','Vos sources':'مصادرك',
  'Mon espace':'مساحتي','Votre espace':'مساحتك','Aucune source':'لا يوجد مصدر','Aucune source connectée':'لا يوجد مصدر متصل',
  'Playlist M3U':'قائمة M3U','Compte Xtream':'حساب Xtream','Nom de la source':'اسم المصدر','Adresse du serveur':'عنوان الخادم',
  'Nom d’utilisateur':'اسم المستخدم','Mot de passe':'كلمة المرور','Vérifier et ajouter':'التحقق والإضافة','Adresse de la playlist M3U':'رابط قائمة M3U',
  'Toutes les chaînes':'جميع القنوات','Vos chaînes':'قنواتك','Mes chaînes favorites':'قنواتي المفضلة','Rechercher une chaîne':'البحث عن قناة',
  'Rechercher un titre':'البحث عن عنوان','Toutes les catégories':'جميع الفئات','Catégorie':'الفئة','Trier':'ترتيب','En direct':'مباشر',
  '▶ Regarder':'▶ مشاهدة','▶ Lire le film':'▶ تشغيل الفيلم','Reprendre':'استئناف','Reprendre la lecture':'استئناف التشغيل','Recommencer':'إعادة من البداية',
  'Découvrir':'استكشاف','Favoris':'المفضلة','Vos favoris':'مفضلاتك','+ Ma liste':'+ قائمتي','✓ Dans Ma liste':'✓ في قائمتي',
  'Personnalisez ApazPlayer':'تخصيص ApazPlayer','Couleur du thème':'لون المظهر','Votre lecture':'التشغيل','Langue de l’application':'لغة التطبيق',
  'Langue audio préférée':'لغة الصوت المفضلة','Sous-titres préférés':'الترجمة المفضلة','Désactivés':'معطلة','Automatique':'تلقائي',
  'Enchaîner automatiquement l’épisode suivant':'تشغيل الحلقة التالية تلقائياً','Version et mises à jour':'الإصدار والتحديثات','Version installée':'الإصدار المثبت',
  'Naviguer':'تنقل','Entrée':'تأكيد','Choisir':'اختيار','Échap':'رجوع','Retour':'رجوع','Guide TV':'دليل البرامج','Programme':'الدليل',
  'Appareil suspendu':'الجهاز موقوف','Votre période d’essai de 30 jours est terminée':'انتهت فترة التجربة المجانية لمدة 30 يوماً',
  'Activation & Portail ApazPlayer':'التفعيل وبوابة ApazPlayer',
  'Activez cet appareil depuis votre téléphone ou ordinateur sur le portail ApazPlayer, puis cliquez sur « Actualiser ».':'فعّل هذا الجهاز من هاتفك أو حاسوبك عبر بوابة ApazPlayer ثم اضغط على « تحديث ».',
  'Licence À vie active sur cet appareil. Vous pouvez gérer vos playlists à distance sur le portail.':'رخصة مدى الحياة مفعلة على هذا الجهاز. يمكنك إدارة قوائم التشغيل عن بُعد عبر البوابة.',
  'LICENCE À VIE':'رخصة مدى الحياة','LICENCE 1 AN':'رخصة سنة واحدة','ESSAI 30 JOURS':'تجربة 30 يوماً','ACTIVATION REQUISE':'التفعيل مطلوب',
  'Scannez avec votre téléphone':'امسح بهاتفك','ADRESSE MAC':'عنوان MAC','DEVICE KEY':'مفتاح الجهاز','Portail :':'البوابة:',
  'J’ai activé mon appareil — Actualiser':'لقد فعّلت جهازي — تحديث','Activer sur le portail':'التفعيل عبر البوابة','Continuer l’essai':'متابعة التجربة',
  'Vérification…':'جاري التحقق…','Activer maintenant':'فعّل الآن','Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'تعذر الوصول إلى خادم التفعيل. تحقق من اتصالك بالإنترنت.'
 };

 const D_JA={
  'Contrôle parental':'ペアレンタルコントロール', 'État':'状態', 'Désactivé':'オフ', 'Désactivés':'オフ', 'Actif (verrouillé)':'有効（ロック中）', 'Actif (déverrouillé pour cette session)':'有効（このセッションで解除済み）', 'Masquer les contenus adultes (+18)':'成人向けコンテンツを非表示 (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'+18／成人向けカテゴリを自動ロック', 'Activer avec un code PIN':'PINコードで有効化', 'Modifier le code PIN':'PINコードを変更', 'Verrouiller maintenant':'今すぐロック', 'Désactiver':'無効化', 'Activation & Licence (MAC / QR Code)':'有効化・ライセンス (MAC / QR)', 'Comment mettre à jour ?':'アップデート方法は？', 'Actualiser automatiquement mes sources en arrière-plan':'バックグラウンドでソースを自動更新', 'Enchaîner automatiquement l’épisode suivant':'次のエピソードを自動再生', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'言語はすぐに変更され、プレーヤーのメッセージにも反映されます。', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'選択は各動画のトラックに依存し、再生中に変更できます。', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'プレーヤー操作：A＝音声、S＝字幕、N＝次のエピソード。', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'プレーヤーをタップして操作とトラック選択を表示します。', 'Couleurs classiques':'クラシックカラー', 'Espace Membre & Support':'会員ページ＆サポート', 'Accès membre inclus':'会員アクセス付き', 'Code Membre':'会員コード', 'Ouvrir mon Espace Membre':'会員ページを開く', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'スマホでこのQRコードをスキャンしてApazPlayer会員ページを開きます：ライセンス有効化、M3U／Xtream追加、優先サポート。', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'別の端末のブラウザから会員コードでM3U／Xtreamとアカウントを管理できます (panel.apazplayer.com/vip)。', 'Cliquer pour copier votre Code Membre':'クリックして会員コードをコピー', 'Langue de l’application':'アプリの言語', 'Langue audio préférée':'優先音声言語', 'Sous-titres préférés':'優先字幕', 'Version et mises à jour':'バージョンと更新', 'Version installée':'インストール済みバージョン', 'Nouvelle version disponible':'新しいバージョンが利用可能', 'Votre lecture':'再生', 'CLASSIC COLORS':'クラシックカラー', 'How do I update?':'アップデート方法は？', 'The language changes immediately; the video player uses it for its messages.':'言語はすぐに変更されます。', 'The selection depends on the tracks in each video. You can change it during playback.':'動画内のトラックに依存します。', 'In the player: A for audio, S for subtitles, N for the next episode.':'プレーヤー：A＝音声、S＝字幕、N＝次へ。',
  'Gérer catégories':'カテゴリ管理', '⚙ Gérer catégories':'⚙ カテゴリ管理', 'Qualité':'画質', 'Catalogue trop volumineux.':'カタログが大きすぎます。', 'Catalogue trop volumineux':'カタログが大きすぎます', 'Choisir / saisir':'選択 / 入力', 'Revenir':'戻る',
  'Accueil':'ホーム','Films':'映画','Séries':'シリーズ','Ma liste':'マイリスト','Sources':'ソース','Paramètres':'設定','TV en direct':'ライブTV',
  'Catégories':'カテゴリー','Rechercher':'検索','Fermer':'閉じる','Annuler':'キャンセル','Actualiser':'更新','Retirer':'削除','Réessayer':'再試行',
  'Ajouter une source':'ソースを追加','+ Ajouter une source':'+ ソースを追加','QR Code · Smartphone / Licence':'QRコード · スマホ / ライセンス','+ Ajouter ma première source':'+ 最初のソースを追加',
  'Ajouter ma source':'ソースを追加','Gérer mes sources':'ソースを管理','Voir mes sources':'ソースを見る','Vos sources':'ソース一覧',
  'Mon espace':'マイスペース','Votre espace':'マイスペース','Aucune source':'ソースなし','Aucune source connectée':'接続されたソースはありません',
  'Playlist M3U':'M3Uプレイリスト','Compte Xtream':'Xtreamアカウント','Nom de la source':'ソース名','Adresse du serveur':'サーバーURL',
  'Nom d’utilisateur':'ユーザー名','Mot de passe':'パスワード','Vérifier et ajouter':'確認して追加','Adresse de la playlist M3U':'M3UプレイリストURL',
  'Toutes les chaînes':'すべてのチャンネル','Vos chaînes':'チャンネル一覧','Mes chaînes favorites':'お気に入りチャンネル','Rechercher une chaîne':'チャンネルを検索',
  'Rechercher un titre':'タイトルを検索','Toutes les catégories':'すべてのカテゴリー','Catégorie':'カテゴリー','Trier':'並び替え','En direct':'ライブ',
  '▶ Regarder':'▶ 再生','▶ Lire le film':'▶ 映画を再生','Reprendre':'再開','Reprendre la lecture':'視聴を続ける','Recommencer':'最初から再生',
  'Découvrir':'見つける','Favoris':'お気に入り','Vos favoris':'お気に入り','+ Ma liste':'+ マイリスト','✓ Dans Ma liste':'✓ マイリスト済み',
  'Personnalisez ApazPlayer':'ApazPlayerをカスタマイズ','Couleur du thème':'テーマカラー','Votre lecture':'再生設定','Langue de l’application':'アプリ言語',
  'Langue audio préférée':'優先音声言語','Sous-titres préférés':'優先字幕言語','Désactivés':'オフ','Automatique':'自動',
  'Enchaîner automatiquement l’épisode suivant':'次のエピソードを自動再生','Version et mises à jour':'バージョンとアップデート','Version installée':'インストール済みバージョン',
  'Naviguer':'移動','Entrée':'決定','Choisir':'選択','Échap':'戻る','Retour':'戻る','Guide TV':'番組表','Programme':'番組表',
  'Tous':'すべて','Film':'映画','Série':'シリーズ','SÉRIE':'シリーズ','À la une':'注目','Voir la fiche':'詳細を見る','On reprend ?':'続きを見ますか？',
  'Votre prochain moment est ici':'次のお気に入りがここに','Le direct à portée de main':'ライブTVをすぐに','Toutes les chaînes →':'すべてのチャンネル →',
  'À découvrir':'おすすめ','En cours':'放送中','Ensuite':'次の番組','Source active':'有効なソース','Ordre du fournisseur':'プロバイダー順','Nom A–Z':'名前順 A–Z',
  '← Précédent':'← 前へ','Suivant →':'次へ →','Confidentialité':'プライバシー','Licences des composants':'ライセンス情報',
  'Appareil suspendu':'デバイス利用停止','Votre période d’essai gratuit est terminée':'無料トライアル期間が終了しました',
  'Activation & Portail ApazPlayer':'アクティベーション・ポータル',
  'LICENCE À VIE':'永久ライセンス','LICENCE 1 AN':'1年ライセンス','ESSAI 14 JOURS':'14日間トライアル','ACTIVATION REQUISE':'有効化が必要です',
  'Scannez avec votre téléphone':'スマホでスキャン','ADRESSE MAC':'MACアドレス','DEVICE KEY':'デバイスキー','Portail :':'ポータル：',
  'Continuer l’essai':'トライアルを続ける','Vérification…':'確認中…','Activer maintenant':'今すぐ有効化',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'アクティベーションサーバーに接続できません。インターネット接続をご確認ください。'
 };

 const D_ZH={
  'Contrôle parental':'家长控制', 'État':'状态', 'Désactivé':'已关闭', 'Désactivés':'已关闭', 'Actif (verrouillé)':'已启用（已锁定）', 'Actif (déverrouillé pour cette session)':'已启用（本次会话已解锁）', 'Masquer les contenus adultes (+18)':'隐藏成人内容 (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'自动锁定 +18 / 成人分类', 'Activer avec un code PIN':'使用 PIN 码启用', 'Modifier le code PIN':'修改 PIN 码', 'Verrouiller maintenant':'立即锁定', 'Désactiver':'禁用', 'Activation & Licence (MAC / QR Code)':'激活与许可证 (MAC / QR)', 'Comment mettre à jour ?':'如何更新？', 'Actualiser automatiquement mes sources en arrière-plan':'在后台自动刷新我的片源', 'Enchaîner automatiquement l’épisode suivant':'自动播放下一集', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'语言会立即生效；播放器也会使用该语言显示提示。', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'选择取决于视频中的音轨和字幕，播放时也可更改。', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'播放器快捷键：A 切换音轨，S 切换字幕，N 播放下一集。', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'点击播放器显示控制栏并选择音轨或字幕。', 'Couleurs classiques':'经典配色', 'Espace Membre & Support':'会员中心与支持', 'Accès membre inclus':'包含会员访问权限', 'Code Membre':'会员代码', 'Ouvrir mon Espace Membre':'打开我的会员中心', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'用手机扫描此二维码直接打开 ApazPlayer 会员中心：激活许可证、发送 M3U / Xtream 播放列表及优先支持。', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'在其他设备的浏览器中输入会员代码管理 M3U / Xtream 播放列表和账户 (panel.apazplayer.com/vip)。', 'Cliquer pour copier votre Code Membre':'点击复制会员代码', 'Langue de l’application':'应用语言', 'Langue audio préférée':'首选音频语言', 'Sous-titres préférés':'首选字幕', 'Version et mises à jour':'版本与更新', 'Version installée':'已安装版本', 'Nouvelle version disponible':'有新版本可用', 'Votre lecture':'播放', 'CLASSIC COLORS':'经典配色', 'How do I update?':'如何更新？', 'The language changes immediately; the video player uses it for its messages.':'语言会立即生效。', 'The selection depends on the tracks in each video. You can change it during playback.':'取决于视频中的音轨和字幕。', 'In the player: A for audio, S for subtitles, N for the next episode.':'播放器：A 音轨，S 字幕，N 下一集。',
  'Gérer catégories':'管理分类', '⚙ Gérer catégories':'⚙ 管理分类', 'Qualité':'画质', 'Catalogue trop volumineux.':'片库过大。', 'Catalogue trop volumineux':'片库过大', 'Choisir / saisir':'选择 / 输入', 'Revenir':'返回',
  'Accueil':'首页','Films':'电影','Séries':'剧集','Ma liste':'我的片单','Sources':'播放源','Paramètres':'设置','TV en direct':'电视直播',
  'Catégories':'分类','Rechercher':'搜索','Fermer':'关闭','Annuler':'取消','Actualiser':'刷新','Retirer':'移除','Réessayer':'重试',
  'Ajouter une source':'添加播放源','+ Ajouter une source':'+ 添加播放源','QR Code · Smartphone / Licence':'二维码 · 手机 / 许可','+ Ajouter ma première source':'+ 添加首个播放源',
  'Ajouter ma source':'添加播放源','Gérer mes sources':'管理播放源','Voir mes sources':'查看播放源','Vos sources':'您的播放源',
  'Mon espace':'我的空间','Votre espace':'您的空间','Aucune source':'无播放源','Aucune source connectée':'未连接任何播放源',
  'Playlist M3U':'M3U 播放列表','Compte Xtream':'Xtream 账号','Nom de la source':'播放源名称','Adresse du serveur':'服务器地址',
  'Nom d’utilisateur':'用户名','Mot de passe':'密码','Vérifier et ajouter':'验证并添加','Adresse de la playlist M3U':'M3U 播放列表地址',
  'Toutes les chaînes':'全部频道','Vos chaînes':'您的频道','Mes chaînes favorites':'收藏频道','Rechercher une chaîne':'搜索频道',
  'Rechercher un titre':'搜索标题','Toutes les catégories':'全部分类','Catégorie':'分类','Trier':'排序','En direct':'直播',
  '▶ Regarder':'▶ 观看','▶ Lire le film':'▶ 播放电影','Reprendre':'继续','Reprendre la lecture':'继续观看','Recommencer':'重新播放',
  'Découvrir':'发现','Favoris':'收藏','Vos favoris':'您的收藏','+ Ma liste':'+ 加入片单','✓ Dans Ma liste':'✓ 已在片单中',
  'Personnalisez ApazPlayer':'个性化 ApazPlayer','Couleur du thème':'主题颜色','Votre lecture':'播放设置','Langue de l’application':'应用语言',
  'Langue audio préférée':'首选音频语言','Sous-titres préférés':'首选字幕语言','Désactivés':'关闭','Automatique':'自动',
  'Enchaîner automatiquement l’épisode suivant':'自动播放下一集','Version et mises à jour':'版本与更新','Version installée':'已安装版本',
  'Naviguer':'导航','Entrée':'确认','Choisir':'选择','Échap':'返回','Retour':'返回','Guide TV':'节目单','Programme':'节目单',
  'Tous':'全部','Film':'电影','Série':'剧集','SÉRIE':'剧集','À la une':'精选','Voir la fiche':'查看详情','On reprend ?':'继续观看？',
  'Votre prochain moment est ici':'下一个精彩就在这里','Le direct à portée de main':'直播触手可及','Toutes les chaînes →':'全部频道 →',
  'À découvrir':'推荐','En cours':'正在播放','Ensuite':'接下来','Source active':'当前播放源','Ordre du fournisseur':'服务商顺序','Nom A–Z':'名称 A–Z',
  '← Précédent':'← 上一页','Suivant →':'下一页 →','Confidentialité':'隐私','Licences des composants':'组件许可',
  'Appareil suspendu':'设备已停用','Votre période d’essai gratuit est terminée':'免费试用期已结束',
  'Activation & Portail ApazPlayer':'ApazPlayer 激活与门户',
  'LICENCE À VIE':'终身许可','LICENCE 1 AN':'1年许可','ESSAI 14 JOURS':'14天试用','ACTIVATION REQUISE':'需要激活',
  'Scannez avec votre téléphone':'用手机扫描','ADRESSE MAC':'MAC 地址','DEVICE KEY':'设备密钥','Portail :':'门户：',
  'Continuer l’essai':'继续试用','Vérification…':'验证中…','Activer maintenant':'立即激活',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'无法连接激活服务器，请检查网络连接。'
 };

 const D_RU={
  'Contrôle parental':'Родительский контроль', 'État':'Статус', 'Désactivé':'Отключено', 'Désactivés':'Отключены', 'Actif (verrouillé)':'Активен (заблокирован)', 'Actif (déverrouillé pour cette session)':'Активен (разблокирован на сеанс)', 'Masquer les contenus adultes (+18)':'Скрывать контент 18+', 'Verrouiller automatiquement les catégories +18 / Adultes':'Автоблокировка категорий 18+', 'Activer avec un code PIN':'Включить с PIN-кодом', 'Modifier le code PIN':'Изменить PIN-код', 'Verrouiller maintenant':'Заблокировать сейчас', 'Désactiver':'Отключить', 'Activation & Licence (MAC / QR Code)':'Активация и лицензия (MAC / QR)', 'Comment mettre à jour ?':'Как обновить?', 'Actualiser automatiquement mes sources en arrière-plan':'Автообновление источников в фоне', 'Enchaîner automatiquement l’épisode suivant':'Автопереключение серии', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'Язык меняется сразу; плеер использует его для сообщений.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'Выбор зависит от дорожек в видео. Его можно изменить во время просмотра.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'В плеере: A — аудио, S — субтитры, N — следующая серия.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'Коснитесь плеера, чтобы открыть управление и выбор дорожек.', 'Couleurs classiques':'Классические цвета', 'Espace Membre & Support':'Личный кабинет и поддержка', 'Accès membre inclus':'Доступ участника включён', 'Code Membre':'Код участника', 'Ouvrir mon Espace Membre':'Открыть личный кабинет', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'Отсканируйте QR-код телефоном, чтобы открыть личный кабинет ApazPlayer: активация лицензии, загрузка M3U / Xtream и приоритетная поддержка.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'Управляйте плейлистами M3U / Xtream и аккаунтом через браузер с кодом участника (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'Нажмите, чтобы скопировать код', 'Langue de l’application':'Язык приложения', 'Langue audio préférée':'Предпочитаемый язык аудио', 'Sous-titres préférés':'Предпочитаемые субтитры', 'Version et mises à jour':'Версия и обновления', 'Version installée':'Установленная версия', 'Nouvelle version disponible':'Доступна новая версия', 'Votre lecture':'Воспроизведение', 'CLASSIC COLORS':'Классические цвета', 'How do I update?':'Как обновить?', 'The language changes immediately; the video player uses it for its messages.':'Язык меняется сразу.', 'The selection depends on the tracks in each video. You can change it during playback.':'Зависит от дорожек в видео.', 'In the player: A for audio, S for subtitles, N for the next episode.':'В плеере: A — аудио, S — субтитры, N — далее.',
  'Gérer catégories':'Управление категориями', '⚙ Gérer catégories':'⚙ Управление категориями', 'Qualité':'Качество', 'Catalogue trop volumineux.':'Каталог слишком велик.', 'Catalogue trop volumineux':'Каталог слишком велик', 'Choisir / saisir':'Выбрать / ввести', 'Revenir':'Назад',
  'Accueil':'Главная','Films':'Фильмы','Séries':'Сериалы','Ma liste':'Мой список','Sources':'Источники','Paramètres':'Настройки','TV en direct':'ТВ онлайн',
  'Catégories':'Категории','Rechercher':'Поиск','Fermer':'Закрыть','Annuler':'Отмена','Actualiser':'Обновить','Retirer':'Удалить','Réessayer':'Повторить',
  'Ajouter une source':'Добавить источник','+ Ajouter une source':'+ Добавить источник','QR Code · Smartphone / Licence':'QR-код · Телефон / Лицензия','+ Ajouter ma première source':'+ Добавить первый источник',
  'Ajouter ma source':'Добавить источник','Gérer mes sources':'Управление источниками','Voir mes sources':'Мои источники','Vos sources':'Ваши источники',
  'Mon espace':'Моё пространство','Votre espace':'Ваше пространство','Aucune source':'Нет источника','Aucune source connectée':'Источники не подключены',
  'Playlist M3U':'Плейлист M3U','Compte Xtream':'Аккаунт Xtream','Nom de la source':'Название источника','Adresse du serveur':'Адрес сервера',
  'Nom d’utilisateur':'Имя пользователя','Mot de passe':'Пароль','Vérifier et ajouter':'Проверить и добавить','Adresse de la playlist M3U':'URL плейлиста M3U',
  'Toutes les chaînes':'Все каналы','Vos chaînes':'Ваши каналы','Mes chaînes favorites':'Избранные каналы','Rechercher une chaîne':'Поиск канала',
  'Rechercher un titre':'Поиск по названию','Toutes les catégories':'Все категории','Catégorie':'Категория','Trier':'Сортировка','En direct':'В эфире',
  '▶ Regarder':'▶ Смотреть','▶ Lire le film':'▶ Смотреть фильм','Reprendre':'Продолжить','Reprendre la lecture':'Продолжить просмотр','Recommencer':'Сначала',
  'Découvrir':'Обзор','Favoris':'Избранное','Vos favoris':'Ваше избранное','+ Ma liste':'+ В мой список','✓ Dans Ma liste':'✓ В списке',
  'Personnalisez ApazPlayer':'Настройка ApazPlayer','Couleur du thème':'Цвет темы','Votre lecture':'Воспроизведение','Langue de l’application':'Язык приложения',
  'Langue audio préférée':'Язык аудио','Sous-titres préférés':'Язык субтитров','Désactivés':'Выкл.','Automatique':'Авто',
  'Enchaîner automatiquement l’épisode suivant':'Автопереход к следующей серии','Version et mises à jour':'Версия и обновления','Version installée':'Установленная версия',
  'Naviguer':'Навигация','Entrée':'Ввод','Choisir':'Выбрать','Échap':'Назад','Retour':'Назад','Guide TV':'Телегид','Programme':'Программа',
  'Tous':'Все','Film':'Фильм','Série':'Сериал','SÉRIE':'СЕРИАЛ','À la une':'Популярное','Voir la fiche':'Подробнее','On reprend ?':'Продолжим?',
  'Votre prochain moment est ici':'Ваш следующий выбор здесь','Le direct à portée de main':'Прямой эфир под рукой','Toutes les chaînes →':'Все каналы →',
  'À découvrir':'Рекомендации','En cours':'Сейчас','Ensuite':'Далее','Source active':'Активный источник','Ordre du fournisseur':'Порядок провайдера','Nom A–Z':'Имя А–Я',
  '← Précédent':'← Назад','Suivant →':'Далее →','Confidentialité':'Конфиденциальность','Licences des composants':'Лицензии',
  'Appareil suspendu':'Устройство заблокировано','Votre période d’essai gratuit est terminée':'Бесплатный пробный период завершён',
  'Activation & Portail ApazPlayer':'Активация и портал ApazPlayer',
  'LICENCE À VIE':'ПОЖИЗНЕННАЯ','LICENCE 1 AN':'НА 1 ГОД','ESSAI 14 JOURS':'ТЕСТ 14 ДНЕЙ','ACTIVATION REQUISE':'НУЖНА АКТИВАЦИЯ',
  'Scannez avec votre téléphone':'Сканируйте телефоном','ADRESSE MAC':'MAC-АДРЕС','DEVICE KEY':'КЛЮЧ УСТРОЙСТВА','Portail :':'Портал:',
  'Continuer l’essai':'Продолжить тест','Vérification…':'Проверка…','Activer maintenant':'Активировать',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Сервер активации недоступен. Проверьте подключение.'
 };

 const D_DE={
  'Contrôle parental':'Jugendschutz', 'État':'Status', 'Désactivé':'Deaktiviert', 'Désactivés':'Deaktiviert', 'Actif (verrouillé)':'Aktiv (gesperrt)', 'Actif (déverrouillé pour cette session)':'Aktiv (für diese Sitzung entsperrt)', 'Masquer les contenus adultes (+18)':'Inhalte für Erwachsene ausblenden (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'+18 / Erwachsenen-Kategorien automatisch sperren', 'Activer avec un code PIN':'Mit PIN-Code aktivieren', 'Modifier le code PIN':'PIN-Code ändern', 'Verrouiller maintenant':'Jetzt sperren', 'Désactiver':'Deaktivieren', 'Activation & Licence (MAC / QR Code)':'Aktivierung & Lizenz (MAC / QR-Code)', 'Comment mettre à jour ?':'Wie aktualisiere ich?', 'Actualiser automatiquement mes sources en arrière-plan':'Meine Quellen automatisch im Hintergrund aktualisieren', 'Enchaîner automatiquement l’épisode suivant':'Nächste Folge automatisch abspielen', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'Die Sprache ändert sich sofort; der Videoplayer nutzt sie für seine Meldungen.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'Die Auswahl hängt von den Spuren im Video ab. Sie lässt sich während der Wiedergabe ändern.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'Im Player: A für Audio, S für Untertitel, N für die nächste Folge.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'Tippe auf den Player, um Steuerung und Spuren anzuzeigen.', 'Couleurs classiques':'Klassische Farben', 'Espace Membre & Support':'Mitgliederbereich & Support', 'Accès membre inclus':'Mitgliederzugang inklusive', 'Code Membre':'Mitgliedscode', 'Ouvrir mon Espace Membre':'Meinen Mitgliederbereich öffnen', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'Scanne diesen QR-Code mit dem Handy, um deinen ApazPlayer-Mitgliederbereich direkt zu öffnen: Lizenzaktivierung, M3U-/Xtream-Playlists und Prioritäts-Support.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'Verwalte deine M3U-/Xtream-Playlists und dein Konto im Browser auf einem anderen Gerät mit deinem Mitgliedscode (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'Klicken, um Mitgliedscode zu kopieren', 'Langue de l’application':'App-Sprache', 'Langue audio préférée':'Bevorzugte Audiosprache', 'Sous-titres préférés':'Bevorzugte Untertitel', 'Version et mises à jour':'Version & Updates', 'Version installée':'Installierte Version', 'Nouvelle version disponible':'Neue Version verfügbar', 'Votre lecture':'Wiedergabe', 'CLASSIC COLORS':'Klassische Farben', 'How do I update?':'Wie aktualisiere ich?', 'The language changes immediately; the video player uses it for its messages.':'Die Sprache ändert sich sofort; der Videoplayer nutzt sie für seine Meldungen.', 'The selection depends on the tracks in each video. You can change it during playback.':'Die Auswahl hängt von den Spuren im Video ab. Sie lässt sich während der Wiedergabe ändern.', 'In the player: A for audio, S for subtitles, N for the next episode.':'Im Player: A für Audio, S für Untertitel, N für die nächste Folge.',
  'Gérer catégories':'Kategorien verwalten', '⚙ Gérer catégories':'⚙ Kategorien verwalten', 'Qualité':'Qualität', 'Toutes':'Alle', 'Catalogue trop volumineux.':'Katalog ist zu groß.', 'Catalogue trop volumineux':'Katalog ist zu groß', 'Trop d’entrées M3U.':'Zu viele M3U-Einträge.', 'Choisir / saisir':'Auswählen / eingeben', 'Revenir':'Zurück', 'OK Choisir / saisir':'OK Auswählen / eingeben', 'Retour Revenir':'Zurück', 'Scannez le QR Code pour ajouter votre playlist depuis votre Espace Membre.':'Scanne den QR-Code, um deine Playlist im Mitgliederbereich hinzuzufügen.', 'Mode essai : l’ajout de playlist se fait via le QR Code / Espace Membre. Activez une licence pour débloquer l’ajout local illimité.':'Testmodus: Playlists werden über QR-Code / Mitgliederbereich hinzugefügt. Aktiviere eine Lizenz für unbegrenztes lokales Hinzufügen.', 'Scannez le QR Code ci-dessus depuis votre téléphone pour ajouter votre playlist sur votre Espace Membre, puis cliquez sur Actualiser.':'Scanne den obigen QR-Code mit dem Handy, um deine Playlist im Mitgliederbereich hinzuzufügen, und klicke dann auf Aktualisieren.', 'Scannez le QR Code pour ajouter votre playlist depuis votre Espace Membre (ou activez une licence pour l’ajout local).':'Scanne den QR-Code, um deine Playlist im Mitgliederbereich hinzuzufügen (oder aktiviere eine Lizenz für lokales Hinzufügen).', 'Ajoutez votre playlist M3U ou compte Xtream directement sur cet appareil.':'Füge deine M3U-Playlist oder dein Xtream-Konto direkt auf diesem Gerät hinzu.', 'Mode essai : ajoutez votre playlist M3U ou Xtream directement sur cet appareil.':'Testmodus: Füge deine M3U- oder Xtream-Playlist direkt auf diesem Gerät hinzu.', 'Loading the catalogue... The first import can take a moment.':'Katalog wird geladen... Der erste Import kann einen Moment dauern.', 'APAZPLAYER · PLAYER CONNECTED':'APAZPLAYER · PLAYER VERBUNDEN',
  'Accueil':'Start','Films':'Filme','Séries':'Serien','Ma liste':'Meine Liste','Sources':'Quellen','Paramètres':'Einstellungen','TV en direct':'Live-TV',
  'Catégories':'Kategorien','Rechercher':'Suche','Fermer':'Schließen','Annuler':'Abbrechen','Actualiser':'Aktualisieren','Retirer':'Entfernen','Réessayer':'Erneut versuchen',
  'Ajouter une source':'Quelle hinzufügen','+ Ajouter une source':'+ Quelle hinzufügen','QR Code · Smartphone / Licence':'QR-Code · Handy / Lizenz','+ Ajouter ma première source':'+ Erste Quelle hinzufügen',
  'Ajouter ma source':'Quelle hinzufügen','Gérer mes sources':'Quellen verwalten','Voir mes sources':'Quellen anzeigen','Vos sources':'Ihre Quellen',
  'Mon espace':'Mein Bereich','Votre espace':'Ihr Bereich','Aucune source':'Keine Quelle','Aucune source connectée':'Keine Quelle verbunden',
  'Playlist M3U':'M3U-Playlist','Compte Xtream':'Xtream-Konto','Nom de la source':'Quellenname','Adresse du serveur':'Serveradresse',
  'Nom d’utilisateur':'Benutzername','Mot de passe':'Passwort','Vérifier et ajouter':'Prüfen & hinzufügen','Adresse de la playlist M3U':'M3U-Playlist-URL',
  'Toutes les chaînes':'Alle Sender','Vos chaînes':'Ihre Sender','Mes chaînes favorites':'Lieblingssender','Rechercher une chaîne':'Sender suchen',
  'Rechercher un titre':'Titel suchen','Toutes les catégories':'Alle Kategorien','Catégorie':'Kategorie','Trier':'Sortieren','En direct':'Live',
  '▶ Regarder':'▶ Ansehen','▶ Lire le film':'▶ Film abspielen','Reprendre':'Fortsetzen','Reprendre la lecture':'Weitersehen','Recommencer':'Von vorn',
  'Découvrir':'Entdecken','Favoris':'Favoriten','Vos favoris':'Ihre Favoriten','+ Ma liste':'+ Meine Liste','✓ Dans Ma liste':'✓ Auf meiner Liste',
  'Personnalisez ApazPlayer':'ApazPlayer anpassen','Couleur du thème':'Designfarbe','Votre lecture':'Wiedergabe','Langue de l’application':'App-Sprache',
  'Langue audio préférée':'Bevorzugte Audiosprache','Sous-titres préférés':'Bevorzugte Untertitel','Désactivés':'Aus','Automatique':'Automatisch',
  'Enchaîner automatiquement l’épisode suivant':'Nächste Folge automatisch abspielen','Version et mises à jour':'Version & Updates','Version installée':'Installierte Version',
  'Naviguer':'Navigieren','Entrée':'OK','Choisir':'Wählen','Échap':'Zurück','Retour':'Zurück','Guide TV':'TV-Guide','Programme':'Programm',
  'Tous':'Alle','Film':'Film','Série':'Serie','SÉRIE':'SERIE','À la une':'Empfohlen','Voir la fiche':'Details','On reprend ?':'Weitersehen?',
  'Votre prochain moment est ici':'Ihr nächster Favorit ist hier','Le direct à portée de main':'Live-TV griffbereit','Toutes les chaînes →':'Alle Sender →',
  'À découvrir':'Entdecken','En cours':'Läuft','Ensuite':'Danach','Source active':'Aktive Quelle','Ordre du fournisseur':'Anbieterreihenfolge','Nom A–Z':'Name A–Z',
  '← Précédent':'← Zurück','Suivant →':'Weiter →','Confidentialité':'Datenschutz','Licences des composants':'Lizenzen',
  'Appareil suspendu':'Gerät gesperrt','Votre période d’essai gratuit est terminée':'Ihre kostenlose Testphase ist abgelaufen',
  'Activation & Portail ApazPlayer':'ApazPlayer Aktivierung & Portal',
  'LICENCE À VIE':'LEBENSLANG','LICENCE 1 AN':'1 JAHR','ESSAI 14 JOURS':'14 TAGE TEST','ACTIVATION REQUISE':'AKTIVIERUNG NÖTIG',
  'Scannez avec votre téléphone':'Mit dem Handy scannen','ADRESSE MAC':'MAC-ADRESSE','DEVICE KEY':'GERÄTESCHLÜSSEL','Portail :':'Portal:',
  'Continuer l’essai':'Test fortsetzen','Vérification…':'Prüfung…','Activer maintenant':'Jetzt aktivieren',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Aktivierungsserver nicht erreichbar. Bitte Verbindung prüfen.'
 };

 const D_IT={
  'Contrôle parental':'Controllo parentale', 'État':'Stato', 'Désactivé':'Disattivato', 'Désactivés':'Disattivati', 'Actif (verrouillé)':'Attivo (bloccato)', 'Actif (déverrouillé pour cette session)':'Attivo (sbloccato per questa sessione)', 'Masquer les contenus adultes (+18)':'Nascondi contenuti per adulti (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'Blocca automaticamente le categorie +18 / Adulti', 'Activer avec un code PIN':'Attiva con codice PIN', 'Modifier le code PIN':'Modifica codice PIN', 'Verrouiller maintenant':'Blocca ora', 'Désactiver':'Disattiva', 'Activation & Licence (MAC / QR Code)':'Attivazione e Licenza (MAC / QR)', 'Comment mettre à jour ?':'Come aggiornare?', 'Actualiser automatiquement mes sources en arrière-plan':'Aggiorna automaticamente le sorgenti in background', 'Enchaîner automatiquement l’épisode suivant':'Riproduci automaticamente il prossimo episodio', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'La lingua cambia subito; il lettore video la usa per i suoi messaggi.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'La scelta dipende dalle tracce del video. Puoi cambiarla in riproduzione.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'Nel lettore: A per audio, S per sottotitoli, N per il prossimo episodio.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'Tocca il lettore per mostrare i comandi e scegliere le tracce.', 'Couleurs classiques':'Colori classici', 'Espace Membre & Support':'Area Membri e Supporto', 'Accès membre inclus':'Accesso membri incluso', 'Code Membre':'Codice Membro', 'Ouvrir mon Espace Membre':'Apri la mia Area Membri', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'Scansiona questo QR col telefono per aprire l’Area Membri ApazPlayer: attivazione licenza, invio playlist M3U / Xtream e supporto prioritario.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'Gestisci playlist M3U / Xtream e account da un altro dispositivo col tuo Codice Membro (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'Clicca per copiare il Codice Membro', 'Langue de l’application':'Lingua dell’app', 'Langue audio préférée':'Lingua audio preferita', 'Sous-titres préférés':'Sottotitoli preferiti', 'Version et mises à jour':'Versione e aggiornamenti', 'Version installée':'Versione installata', 'Nouvelle version disponible':'Nuova versione disponibile', 'Votre lecture':'Riproduzione', 'CLASSIC COLORS':'Colori classici', 'How do I update?':'Come aggiornare?', 'The language changes immediately; the video player uses it for its messages.':'La lingua cambia subito.', 'The selection depends on the tracks in each video. You can change it during playback.':'Dipende dalle tracce del video.', 'In the player: A for audio, S for subtitles, N for the next episode.':'Nel lettore: A audio, S sottotitoli, N prossimo episodio.',
  'Gérer catégories':'Gestisci categorie', '⚙ Gérer catégories':'⚙ Gestisci categorie', 'Qualité':'Qualità', 'Catalogue trop volumineux.':'Catalogo troppo grande.', 'Catalogue trop volumineux':'Catalogo troppo grande', 'Choisir / saisir':'Scegli / digita', 'Revenir':'Indietro',
  'Accueil':'Home','Films':'Film','Séries':'Serie','Ma liste':'La mia lista','Sources':'Fonti','Paramètres':'Impostazioni','TV en direct':'TV in diretta',
  'Catégories':'Categorie','Rechercher':'Cerca','Fermer':'Chiudi','Annuler':'Annulla','Actualiser':'Aggiorna','Retirer':'Rimuovi','Réessayer':'Riprova',
  'Ajouter une source':'Aggiungi fonte','+ Ajouter une source':'+ Aggiungi fonte','QR Code · Smartphone / Licence':'QR Code · Telefono / Licenza','+ Ajouter ma première source':'+ Aggiungi prima fonte',
  'Ajouter ma source':'Aggiungi fonte','Gérer mes sources':'Gestisci fonti','Voir mes sources':'Vedi fonti','Vos sources':'Le tue fonti',
  'Mon espace':'Il mio spazio','Votre espace':'Il tuo spazio','Aucune source':'Nessuna fonte','Aucune source connectée':'Nessuna fonte collegata',
  'Playlist M3U':'Playlist M3U','Compte Xtream':'Account Xtream','Nom de la source':'Nome fonte','Adresse du serveur':'Indirizzo server',
  'Nom d’utilisateur':'Nome utente','Mot de passe':'Password','Vérifier et ajouter':'Verifica e aggiungi','Adresse de la playlist M3U':'URL playlist M3U',
  'Toutes les chaînes':'Tutti i canali','Vos chaînes':'I tuoi canali','Mes chaînes favorites':'Canali preferiti','Rechercher une chaîne':'Cerca canale',
  'Rechercher un titre':'Cerca titolo','Toutes les catégories':'Tutte le categorie','Catégorie':'Categoria','Trier':'Ordina','En direct':'In diretta',
  '▶ Regarder':'▶ Guarda','▶ Lire le film':'▶ Riproduci film','Reprendre':'Riprendi','Reprendre la lecture':'Continua a guardare','Recommencer':'Dall’inizio',
  'Découvrir':'Scopri','Favoris':'Preferiti','Vos favoris':'I tuoi preferiti','+ Ma liste':'+ La mia lista','✓ Dans Ma liste':'✓ Nella lista',
  'Personnalisez ApazPlayer':'Personalizza ApazPlayer','Couleur du thème':'Colore tema','Votre lecture':'Riproduzione','Langue de l’application':'Lingua app',
  'Langue audio préférée':'Lingua audio preferita','Sous-titres préférés':'Sottotitoli preferiti','Désactivés':'Disattivati','Automatique':'Automatico',
  'Enchaîner automatiquement l’épisode suivant':'Riproduci automaticamente il prossimo episodio','Version et mises à jour':'Versione e aggiornamenti','Version installée':'Versione installata',
  'Naviguer':'Naviga','Entrée':'OK','Choisir':'Scegli','Échap':'Indietro','Retour':'Indietro','Guide TV':'Guida TV','Programme':'Programma',
  'Tous':'Tutti','Film':'Film','Série':'Serie','SÉRIE':'SERIE','À la une':'In evidenza','Voir la fiche':'Dettagli','On reprend ?':'Riprendiamo?',
  'Votre prochain moment est ici':'Il tuo prossimo preferito è qui','Le direct à portée de main':'La diretta a portata di mano','Toutes les chaînes →':'Tutti i canali →',
  'À découvrir':'Da scoprire','En cours':'In onda','Ensuite':'Dopo','Source active':'Fonte attiva','Ordre du fournisseur':'Ordine fornitore','Nom A–Z':'Nome A–Z',
  '← Précédent':'← Precedente','Suivant →':'Successivo →','Confidentialité':'Privacy','Licences des composants':'Licenze',
  'Appareil suspendu':'Dispositivo sospeso','Votre période d’essai gratuit est terminée':'Il tuo periodo di prova è terminato',
  'Activation & Portail ApazPlayer':'Attivazione e portale ApazPlayer',
  'LICENCE À VIE':'A VITA','LICENCE 1 AN':'1 ANNO','ESSAI 14 JOURS':'PROVA 14 GIORNI','ACTIVATION REQUISE':'ATTIVAZIONE RICHIESTA',
  'Scannez avec votre téléphone':'Scansiona col telefono','ADRESSE MAC':'INDIRIZZO MAC','DEVICE KEY':'CHIAVE DISPOSITIVO','Portail :':'Portale:',
  'Continuer l’essai':'Continua prova','Vérification…':'Verifica…','Activer maintenant':'Attiva ora',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Server di attivazione non raggiungibile. Controlla la connessione.'
 };

 const D_NL={
  'Contrôle parental':'Ouderlijk toezicht', 'État':'Status', 'Désactivé':'Uitgeschakeld', 'Désactivés':'Uitgeschakeld', 'Actif (verrouillé)':'Actief (vergrendeld)', 'Actif (déverrouillé pour cette session)':'Actief (ontgrendeld voor deze sessie)', 'Masquer les contenus adultes (+18)':'Volwassen inhoud verbergen (+18)', 'Verrouiller automatiquement les catégories +18 / Adultes':'Vergrendel +18 / Volwassen categorieën automatisch', 'Activer avec un code PIN':'Activeren met pincode', 'Modifier le code PIN':'Pincode wijzigen', 'Verrouiller maintenant':'Nu vergrendelen', 'Désactiver':'Uitschakelen', 'Activation & Licence (MAC / QR Code)':'Activatie & Licentie (MAC / QR)', 'Comment mettre à jour ?':'Hoe werk ik bij?', 'Actualiser automatiquement mes sources en arrière-plan':'Mijn bronnen automatisch op de achtergrond vernieuwen', 'Enchaîner automatiquement l’épisode suivant':'Volgende aflevering automatisch afspelen', 'La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.':'De taal verandert direct; de videospeler gebruikt deze voor meldingen.', 'La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.':'De keuze hangt af van de tracks in de video. Wijzigbaar tijdens het afspelen.', 'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':'In de speler: A voor audio, S voor ondertiteling, N voor de volgende aflevering.', 'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':'Tik op de speler voor bediening en tracks.', 'Couleurs classiques':'Klassieke kleuren', 'Espace Membre & Support':'Ledenportaal & Support', 'Accès membre inclus':'Ledentoegang inbegrepen', 'Code Membre':'Ledencode', 'Ouvrir mon Espace Membre':'Open mijn Ledenportaal', 'Scannez ce QR code avec votre téléphone pour ouvrir directement votre Espace Membre ApazPlayer : activation de licence, envoi de playlists M3U / Xtream et assistance prioritaire.':'Scan deze QR-code met je telefoon om je ApazPlayer Ledenportaal direct te openen: licentie-activatie, M3U / Xtream-lijsten en prioritaire support.', 'Gérez vos playlists M3U / Xtream et votre compte depuis un navigateur sur un autre appareil avec votre Code Membre (panel.apazplayer.com/vip).':'Beheer je M3U / Xtream-lijsten en account via de browser op een ander apparaat met je Ledencode (panel.apazplayer.com/vip).', 'Cliquer pour copier votre Code Membre':'Klik om je Ledencode te kopiëren', 'Langue de l’application':'App-taal', 'Langue audio préférée':'Voorkeurstaal audio', 'Sous-titres préférés':'Voorkeur ondertiteling', 'Version et mises à jour':'Versie & updates', 'Version installée':'Geïnstalleerde versie', 'Nouvelle version disponible':'Nieuwe versie beschikbaar', 'Votre lecture':'Afspelen', 'CLASSIC COLORS':'Klassieke kleuren', 'How do I update?':'Hoe werk ik bij?', 'The language changes immediately; the video player uses it for its messages.':'De taal verandert direct.', 'The selection depends on the tracks in each video. You can change it during playback.':'Hangt af van de tracks in de video.', 'In the player: A for audio, S for subtitles, N for the next episode.':'In de speler: A audio, S ondertiteling, N volgende aflevering.',
  'Gérer catégories':'Categorieën beheren', '⚙ Gérer catégories':'⚙ Categorieën beheren', 'Qualité':'Kwaliteit', 'Catalogue trop volumineux.':'Catalogus is te groot.', 'Catalogue trop volumineux':'Catalogus is te groot', 'Choisir / saisir':'Kiezen / typen', 'Revenir':'Terug',
  'Accueil':'Home','Films':'Films','Séries':'Series','Ma liste':'Mijn lijst','Sources':'Bronnen','Paramètres':'Instellingen','TV en direct':'Live TV',
  'Catégories':'Categorieën','Rechercher':'Zoeken','Fermer':'Sluiten','Annuler':'Annuleren','Actualiser':'Vernieuwen','Retirer':'Verwijderen','Réessayer':'Opnieuw',
  'Ajouter une source':'Bron toevoegen','+ Ajouter une source':'+ Bron toevoegen','QR Code · Smartphone / Licence':'QR-code · Telefoon / Licentie','+ Ajouter ma première source':'+ Eerste bron toevoegen',
  'Ajouter ma source':'Bron toevoegen','Gérer mes sources':'Bronnen beheren','Voir mes sources':'Bronnen bekijken','Vos sources':'Uw bronnen',
  'Mon espace':'Mijn ruimte','Votre espace':'Uw ruimte','Aucune source':'Geen bron','Aucune source connectée':'Geen bron verbonden',
  'Playlist M3U':'M3U-afspeellijst','Compte Xtream':'Xtream-account','Nom de la source':'Bronnaam','Adresse du serveur':'Serveradres',
  'Nom d’utilisateur':'Gebruikersnaam','Mot de passe':'Wachtwoord','Vérifier et ajouter':'Controleren & toevoegen','Adresse de la playlist M3U':'M3U-afspeellijst-URL',
  'Toutes les chaînes':'Alle zenders','Vos chaînes':'Uw zenders','Mes chaînes favorites':'Favoriete zenders','Rechercher une chaîne':'Zender zoeken',
  'Rechercher un titre':'Titel zoeken','Toutes les catégories':'Alle categorieën','Catégorie':'Categorie','Trier':'Sorteren','En direct':'Live',
  '▶ Regarder':'▶ Kijken','▶ Lire le film':'▶ Film afspelen','Reprendre':'Hervatten','Reprendre la lecture':'Verder kijken','Recommencer':'Opnieuw',
  'Découvrir':'Ontdekken','Favoris':'Favorieten','Vos favoris':'Uw favorieten','+ Ma liste':'+ Mijn lijst','✓ Dans Ma liste':'✓ Op mijn lijst',
  'Personnalisez ApazPlayer':'ApazPlayer aanpassen','Couleur du thème':'Themakleur','Votre lecture':'Afspelen','Langue de l’application':'App-taal',
  'Langue audio préférée':'Voorkeurstaal audio','Sous-titres préférés':'Voorkeur ondertitels','Désactivés':'Uit','Automatique':'Automatisch',
  'Enchaîner automatiquement l’épisode suivant':'Volgende aflevering automatisch afspelen','Version et mises à jour':'Versie en updates','Version installée':'Geïnstalleerde versie',
  'Naviguer':'Navigeren','Entrée':'OK','Choisir':'Kiezen','Échap':'Terug','Retour':'Terug','Guide TV':'TV-gids','Programme':'Programma',
  'Tous':'Alle','Film':'Film','Série':'Serie','SÉRIE':'SERIE','À la une':'Uitgelicht','Voir la fiche':'Details','On reprend ?':'Verder kijken?',
  'Votre prochain moment est ici':'Uw volgende favoriet is hier','Le direct à portée de main':'Live TV binnen handbereik','Toutes les chaînes →':'Alle zenders →',
  'À découvrir':'Ontdekken','En cours':'Nu op TV','Ensuite':'Straks','Source active':'Actieve bron','Ordre du fournisseur':'Providervolgorde','Nom A–Z':'Naam A–Z',
  '← Précédent':'← Vorige','Suivant →':'Volgende →','Confidentialité':'Privacy','Licences des composants':'Licenties',
  'Appareil suspendu':'Apparaat geschorst','Votre période d’essai gratuit est terminée':'Uw gratis proefperiode is afgelopen',
  'Activation & Portail ApazPlayer':'ApazPlayer Activatie & Portaal',
  'LICENCE À VIE':'LEVENSLANG','LICENCE 1 AN':'1 JAAR','ESSAI 14 JOURS':'14 DAGEN PROEF','ACTIVATION REQUISE':'ACTIVATIE VEREIST',
  'Scannez avec votre téléphone':'Scan met uw telefoon','ADRESSE MAC':'MAC-ADRES','DEVICE KEY':'APPARAATSLEUTEL','Portail :':'Portaal:',
  'Continuer l’essai':'Proef voortzetten','Vérification…':'Controleren…','Activer maintenant':'Nu activeren',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Activatieserver niet bereikbaar. Controleer uw internetverbinding.'
 };

 const D_PL={
  'Accueil':'Start','Films':'Filmy','Séries':'Seriale','Ma liste':'Moja lista','Sources':'Źródła','Paramètres':'Ustawienia','TV en direct':'TV na żywo',
  'Catégories':'Kategorie','Rechercher':'Szukaj','Fermer':'Zamknij','Annuler':'Anuluj','Actualiser':'Odśwież','Retirer':'Usuń','Réessayer':'Spróbuj ponownie',
  'Ajouter une source':'Dodaj źródło','+ Ajouter une source':'+ Dodaj źródło','QR Code · Smartphone / Licence':'Kod QR · Telefon / Licencja','+ Ajouter ma première source':'+ Dodaj pierwsze źródło',
  'Ajouter ma source':'Dodaj źródło','Gérer mes sources':'Zarządzaj źródłami','Voir mes sources':'Zobacz źródła','Vos sources':'Twoje źródła',
  'Mon espace':'Moja przestrzeń','Votre espace':'Twoja przestrzeń','Aucune source':'Brak źródła','Aucune source connectée':'Brak połączonego źródła',
  'Playlist M3U':'Playlista M3U','Compte Xtream':'Konto Xtream','Nom de la source':'Nazwa źródła','Adresse du serveur':'Adres serwera',
  'Nom d’utilisateur':'Nazwa użytkownika','Mot de passe':'Hasło','Vérifier et ajouter':'Sprawdź i dodaj','Adresse de la playlist M3U':'URL playlisty M3U',
  'Toutes les chaînes':'Wszystkie kanały','Vos chaînes':'Twoje kanały','Mes chaînes favorites':'Ulubione kanały','Rechercher une chaîne':'Szukaj kanału',
  'Rechercher un titre':'Szukaj tytułu','Toutes les catégories':'Wszystkie kategorie','Catégorie':'Kategoria','Trier':'Sortuj','En direct':'Na żywo',
  'Qualité':'Jakość','Toutes':'Wszystkie','Toutes les qualités':'Wszystkie jakości','Gérer catégories':'Zarządzaj kategoriami','⚙ Gérer catégories':'⚙ Zarządzaj kategoriami',
  '▶ Regarder':'▶ Oglądaj','▶ Lire le film':'▶ Odtwórz film','▶ Lire':'▶ Odtwórz','Regarder':'Oglądaj','Reprendre':'Wznów','Reprendre la lecture':'Wznów odtwarzanie','Recommencer':'Od początku',
  'Découvrir':'Odkryj','Favoris':'Ulubione','Vos favoris':'Twoje ulubione','+ Ma liste':'+ Moja lista','✓ Dans Ma liste':'✓ Na mojej liście',
  'Personnalisez ApazPlayer':'Dostosuj ApazPlayer','Couleur du thème':'Kolor motywu','Couleurs classiques':'Klasyczne kolory','Votre lecture':'Odtwarzanie','Langue de l’application':'Język aplikacji',
  'Langue audio préférée':'Preferowany język audio','Sous-titres préférés':'Preferowane napisy','Désactivé':'Wyłączone','Désactivés':'Wyłączone','Automatique':'Automatycznie',
  'Enchaîner automatiquement l’épisode suivant':'Automatycznie odtwarzaj następny odcinek','Version et mises à jour':'Wersja i aktualizacje','Version installée':'Zainstalowana wersja',
  'Nouvelle version disponible':'Dostępna nowa wersja','Naviguer':'Nawiguj','Entrée':'OK','Choisir':'Wybierz','Échap':'Wstecz','Retour':'Wstecz','Guide TV':'Przewodnik TV','Programme':'Program',
  'Tous':'Wszystkie','Film':'Film','Série':'Serial','SÉRIE':'SERIAL','À la une':'Polecane','Voir la fiche':'Szczegóły','On reprend ?':'Oglądamy dalej?',
  'Ordre du fournisseur':'Kolejność dostawcy','Ajouts récents':'Ostatnio dodane','Nom A–Z':'Nazwa A–Z','Année récente':'Najnowsze',
  '← Précédent':'← Poprzednia','Suivant →':'Następna →','Confidentialité':'Prywatność','Licences des composants':'Licencje',
  'Contrôle parental':'Kontrola rodzicielska','Masquer les contenus adultes (+18)':'Ukryj treści dla dorosłych (+18)','Code Membre':'Kod członkowski','Ouvrir mon Espace Membre':'Otwórz strefę członka',
  'Principal':'Główny','Famille':'Rodzina','Invité':'Gość','Enfants':'Dzieci',
  'Qu’allez-vous regarder ?':'Co chcesz obejrzeć?','VOTRE ESPACE APAZPLAYER':'TWOJA PRZESTRZEŃ APAZPLAYER','Préparation de votre sélection…':'Przygotowywanie wyboru…',
  'Retrouvez votre télévision en direct et gérez vos sources.':'Oglądaj telewizję na żywo i zarządzaj źródłami.','Explorer le direct →':'Przeglądaj TV na żywo →',
  'Nouveautés':'Nowości','Des films pour votre soirée':'Filmy na wieczór','Votre prochaine série':'Twój następny serial','Votre télévision, en direct':'Twoja TV na żywo',
  'Tout voir ›':'Zobacz wszystko ›','Toutes les chaînes ›':'Wszystkie kanały ›','Chaînes récemment regardées':'Ostatnio oglądane kanały',
  '✕ Réinitialiser':'✕ Resetuj','Genres de films':'Gatunki filmów','Genres de séries':'Gatunki seriali','Catégories TV':'Kategorie TV',
  'Chargement du catalogue… Le premier import peut prendre quelques instants.':'Ładowanie katalogu… Pierwszy import może chwilę potrwać.',
  'Aucun titre ne correspond à cette sélection.':'Brak tytułów spełniających kryteria.','Chargement de la fiche…':'Ładowanie szczegółów…',
  'Synopsis non renseigné par le fournisseur.':'Brak opisu od dostawcy.','Réalisation :':'Reżyseria:','Distribution :':'Obsada:','Saison':'Sezon',
  'Voir les épisodes ↓':'Zobacz odcinki ↓','Découvrir les épisodes':'Odkryj odcinki',
  'Licence À vie':'Licencja dożywotnia','Licence 1 An':'Licencja roczna','Appareil suspendu':'Urządzenie zawieszone',
  'Votre période d’essai gratuit est terminée':'Okres próbny zakończył się','Activation & Portail ApazPlayer':'Aktywacja i portal ApazPlayer',
  'LICENCE À VIE':'DOŻYWOTNIA','LICENCE 1 AN':'1 ROK','ESSAI 14 JOURS':'14 DNI PRÓBY','ACTIVATION REQUISE':'WYMAGANA AKTYWACJA',
  'Scannez avec votre téléphone':'Zeskanuj telefonem','ADRESSE MAC':'ADRES MAC','DEVICE KEY':'KLUCZ URZĄDZENIA','Portail :':'Portal:',
  'Continuer l’essai':'Kontynuuj próbę','Vérification…':'Sprawdzanie…','Activer maintenant':'Aktywuj teraz',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Serwer aktywacji niedostępny. Sprawdź połączenie.',
  'Catalogue trop volumineux pour la mémoire de cet appareil.':'Katalog jest zbyt duży dla pamięci tego urządzenia.',
  'Filtre basé sur les libellés du fournisseur — certains titres sans tag peuvent aussi proposer cette langue en lecture.':'Filtr na podstawie etykiet dostawcy — niektóre tytuły bez tagu mogą również oferować ten język podczas odtwarzania.',
  'APAZPLAYER · VOTRE LECTEUR ANDROID':'APAZPLAYER · TWÓJ ODTWARZACZ ANDROID',
  '↑ ↓ ← → Naviguer · OK Choisir / saisir · Retour Revenir':'↑ ↓ ← → Nawiguj · OK Wybierz / wpisz · Wstecz Powrót'
 };

 const D_TR={
  'Accueil':'Ana Sayfa','Films':'Filmler','Séries':'Diziler','Ma liste':'Listem','Sources':'Kaynaklar','Paramètres':'Ayarlar','TV en direct':'Canlı TV',
  'Catégories':'Kategoriler','Rechercher':'Ara','Fermer':'Kapat','Annuler':'İptal','Actualiser':'Yenile','Retirer':'Kaldır','Réessayer':'Tekrar dene',
  'Ajouter une source':'Kaynak ekle','+ Ajouter une source':'+ Kaynak ekle','QR Code · Smartphone / Licence':'QR Kod · Telefon / Lisans','+ Ajouter ma première source':'+ İlk kaynağımı ekle',
  'Ajouter ma source':'Kaynak ekle','Gérer mes sources':'Kaynakları yönet','Voir mes sources':'Kaynakları gör','Vos sources':'Kaynaklarınız',
  'Mon espace':'Alanım','Votre espace':'Alanınız','Aucune source':'Kaynak yok','Aucune source connectée':'Bağlı kaynak yok',
  'Playlist M3U':'M3U Listesi','Compte Xtream':'Xtream Hesabı','Nom de la source':'Kaynak adı','Adresse du serveur':'Sunucu adresi',
  'Nom d’utilisateur':'Kullanıcı adı','Mot de passe':'Şifre','Vérifier et ajouter':'Kontrol et ve ekle','Adresse de la playlist M3U':'M3U listesi URL',
  'Toutes les chaînes':'Tüm kanallar','Vos chaînes':'Kanallarınız','Mes chaînes favorites':'Favori kanallarım','Rechercher une chaîne':'Kanal ara',
  'Rechercher un titre':'Başlık ara','Toutes les catégories':'Tüm kategoriler','Catégorie':'Kategori','Trier':'Sırala','En direct':'Canlı',
  'Qualité':'Kalite','Toutes':'Tümü','Toutes les qualités':'Tüm kaliteler','Gérer catégories':'Kategorileri yönet','⚙ Gérer catégories':'⚙ Kategorileri yönet',
  '▶ Regarder':'▶ İzle','▶ Lire le film':'▶ Filmi oynat','▶ Lire':'▶ Oynat','Regarder':'İzle','Reprendre':'Devam et','Reprendre la lecture':'İzlemeye devam et','Recommencer':'Baştan başlat',
  'Découvrir':'Keşfet','Favoris':'Favoriler','Vos favoris':'Favorileriniz','+ Ma liste':'+ Listem','✓ Dans Ma liste':'✓ Listemde',
  'Personnalisez ApazPlayer':'ApazPlayer’ı kişiselleştir','Couleur du thème':'Tema rengi','Couleurs classiques':'Klasik renkler','Votre lecture':'Oynatma','Langue de l’application':'Uygulama dili',
  'Langue audio préférée':'Tercih edilen ses dili','Sous-titres préférés':'Tercih edilen altyazılar','Désactivé':'Kapalı','Désactivés':'Kapalı','Automatique':'Otomatik',
  'Enchaîner automatiquement l’épisode suivant':'Sonraki bölümü otomatik oynat','Version et mises à jour':'Sürüm ve güncellemeler','Version installée':'Yüklü sürüm',
  'Nouvelle version disponible':'Yeni sürüm mevcut','Naviguer':'Gezin','Entrée':'OK','Choisir':'Seç','Échap':'Geri','Retour':'Geri','Guide TV':'TV Rehberi','Programme':'Program',
  'Tous':'Tümü','Film':'Film','Série':'Dizi','SÉRIE':'DİZİ','À la une':'Öne çıkanlar','Voir la fiche':'Detaylar','On reprend ?':'Devam edelim mi?',
  'Ordre du fournisseur':'Sağlayıcı sırası','Ajouts récents':'Yeni eklenenler','Nom A–Z':'Ad A–Z','Année récente':'En yeni yıl',
  '← Précédent':'← Önceki','Suivant →':'Sonraki →','Confidentialité':'Gizlilik','Licences des composants':'Lisanslar',
  'Contrôle parental':'Ebeveyn kontrolü','Masquer les contenus adultes (+18)':'Yetişkin içerikleri (+18) gizle','Code Membre':'Üye Kodu','Ouvrir mon Espace Membre':'Üye Alanımı aç',
  'Principal':'Ana Profil','Famille':'Aile','Invité':'Misafir','Enfants':'Çocuklar',
  'Qu’allez-vous regarder ?':'Ne izlemek istersiniz?','VOTRE ESPACE APAZPLAYER':'APAZPLAYER ALANINIZ','Préparation de votre sélection…':'Seçiminiz hazırlanıyor…',
  'Retrouvez votre télévision en direct et gérez vos sources.':'Canlı TV kanallarınızı izleyin ve kaynaklarınızı yönetin.','Explorer le direct →':'Canlı TV’yi keşfet →',
  'Nouveautés':'Yeni Eklenenler','Des films pour votre soirée':'Bu akşam için filmler','Votre prochaine série':'Sıradaki diziniz','Votre télévision, en direct':'Canlı televizyonunuz',
  'Tout voir ›':'Tümünü gör ›','Toutes les chaînes ›':'Tüm kanallar ›','Chaînes récemment regardées':'Son izlenen kanallar',
  '✕ Réinitialiser':'✕ Sıfırla','Genres de films':'Film türleri','Genres de séries':'Dizi türleri','Catégories TV':'TV kategorileri',
  'Chargement du catalogue… Le premier import peut prendre quelques instants.':'Katalog yükleniyor… İlk içe aktarma biraz zaman alabilir.',
  'Aucun titre ne correspond à cette sélection.':'Bu seçime uygun başlık bulunamadı.','Chargement de la fiche…':'Detaylar yükleniyor…',
  'Synopsis non renseigné par le fournisseur.':'Sağlayıcı tarafından özet belirtilmedi.','Réalisation :':'Yönetmen:','Distribution :':'Oyuncular:','Saison':'Sezon',
  'Voir les épisodes ↓':'Bölümleri gör ↓','Découvrir les épisodes':'Bölümleri keşfet',
  'Licence À vie':'Ömür Boyu Lisans','Licence 1 An':'1 Yıllık Lisans','Appareil suspendu':'Cihaz askıya alındı',
  'Votre période d’essai gratuit est terminée':'Ücretsiz deneme süreniz sona erdi','Activation & Portail ApazPlayer':'ApazPlayer Aktivasyon ve Portal',
  'LICENCE À VIE':'ÖMÜR BOYU','LICENCE 1 AN':'1 YIL','ESSAI 14 JOURS':'14 GÜN DENEME','ACTIVATION REQUISE':'AKTİVASYON GEREKLİ',
  'Scannez avec votre téléphone':'Telefonunuzla tarayın','ADRESSE MAC':'MAC ADRESİ','DEVICE KEY':'CİHAZ ANAHTARI','Portail :':'Portal:',
  'Continuer l’essai':'Denemeye devam et','Vérification…':'Kontrol ediliyor…','Activer maintenant':'Şimdi etkinleştir',
  'Serveur d’activation injoignable. Vérifiez votre connexion Internet.':'Aktivasyon sunucusuna ulaşılamıyor. İnternet bağlantınızı kontrol edin.',
  'Catalogue trop volumineux pour la mémoire de cet appareil.':'Katalog bu cihazın belleği için çok büyük.',
  'Filtre basé sur les libellés du fournisseur — certains titres sans tag peuvent aussi proposer cette langue en lecture.':'Sağlayıcı etiketlerine dayalı filtre — etiketi olmayan bazı içeriklerde de bu dil mevcut olabilir.',
  'APAZPLAYER · VOTRE LECTEUR ANDROID':'APAZPLAYER · ANDROID OYNATICINIZ',
  '↑ ↓ ← → Naviguer · OK Choisir / saisir · Retour Revenir':'↑ ↓ ← → Gezin · OK Seç / yaz · Geri Dön'
 };

 const PROFILE_AND_HOME={
  en:{'Principal':'Main','Famille':'Family','Invité':'Guest','Enfants':'Kids','Qu’allez-vous regarder ?':'What are you going to watch?','VOTRE ESPACE APAZPLAYER':'YOUR APAZPLAYER SPACE','Explorer le direct →':'Explore live TV →','Toutes les qualités':'All qualities','Ajouts récents':'Recently added','Année récente':'Newest year','✕ Réinitialiser':'✕ Reset','Genres de films':'Movie genres','Genres de séries':'Series genres','Catégories TV':'TV categories','Chargement du catalogue… Le premier import peut prendre quelques instants.':'Loading catalogue… The first import may take a moment.','Catalogue trop volumineux pour la mémoire de cet appareil.':'Catalogue is too large for this device memory.','Filtre basé sur les libellés du fournisseur — certains titres sans tag peuvent aussi proposer cette langue en lecture.':'Filter based on provider labels — some untagged titles may also include this audio language.'},
  de:{'Principal':'Hauptprofil','Famille':'Familie','Invité':'Gast','Enfants':'Kinder','Qu’allez-vous regarder ?':'Was möchtest du ansehen?','VOTRE ESPACE APAZPLAYER':'DEIN APAZPLAYER-BEREICH','Préparation de votre sélection…':'Deine Auswahl wird vorbereitet…','Retrouvez votre télévision en direct et gérez vos sources.':'Finde dein Live-TV und verwalte deine Quellen.','Explorer le direct →':'Live-TV entdecken →','Nouveautés':'Neuheiten','Des films pour votre soirée':'Filme für deinen Abend','Votre prochaine série':'Deine nächste Serie','Votre télévision, en direct':'Dein Live-TV','Tout voir ›':'Alle ansehen ›','Toutes les chaînes ›':'Alle Sender ›','Chaînes récemment regardées':'Zuletzt angesehene Sender','Explorer les films':'Filme entdecken','Toutes les qualités':'Alle Qualitäten','Ajouts récents':'Zuletzt hinzugefügt','Année récente':'Neuestes Jahr','✕ Réinitialiser':'✕ Zurücksetzen','Genres de films':'Filmgenres','Genres de séries':'Seriengenres','Catégories TV':'TV-Kategorien','Chargement du catalogue… Le premier import peut prendre quelques instants.':'Katalog wird geladen… Der erste Import kann einen Moment dauern.','Aucun titre ne correspond à cette sélection.':'Keine Titel entsprechen dieser Auswahl.','Chargement de la fiche…':'Details werden geladen…','Synopsis non renseigné par le fournisseur.':'Keine Beschreibung vom Anbieter.','Réalisation :':'Regie:','Distribution :':'Besetzung:','Saison':'Staffel','Voir les épisodes ↓':'Folgen ansehen ↓','Découvrir les épisodes':'Folgen entdecken','▶ Lire':'▶ Abspielen','Catalogue trop volumineux pour la mémoire de cet appareil.':'Katalog ist zu groß für den Speicher dieses Geräts.','Filtre basé sur les libellés du fournisseur — certains titres sans tag peuvent aussi proposer cette langue en lecture.':'Filter basiert auf Anbieter-Labels — manche Titel ohne Tag bieten diese Sprache dennoch beim Abspielen.'},
  nl:{'Principal':'Hoofdprofiel','Famille':'Familie','Invité':'Gast','Enfants':'Kinderen','Qu’allez-vous regarder ?':'Wat wil je kijken?','VOTRE ESPACE APAZPLAYER':'JOUW APAZPLAYER-RUIMTE','Préparation de votre sélection…':'Je selectie wordt voorbereid…','Retrouvez votre télévision en direct et gérez vos sources.':'Vind je live tv en beheer je bronnen.','Explorer le direct →':'Ontdek live tv →','Nouveautés':'Nieuw','Des films pour votre soirée':'Films voor vanavond','Votre prochaine série':'Je volgende serie','Votre télévision, en direct':'Jouw live tv','Tout voir ›':'Alles bekijken ›','Toutes les chaînes ›':'Alle zenders ›','Chaînes récemment regardées':'Recent bekeken zenders','Explorer les films':'Films ontdekken','Toutes les qualités':'Alle kwaliteiten','Ajouts récents':'Recent toegevoegd','Année récente':'Nieuwste jaar','✕ Réinitialiser':'✕ Resetten','Genres de films':'Filmgenres','Genres de séries':'Seriegenres','Catégories TV':'TV-categorieën','Chargement du catalogue… Le premier import peut prendre quelques instants.':'Catalogus laden… De eerste import kan even duren.','Aucun titre ne correspond à cette sélection.':'Geen titels gevonden voor deze selectie.','Chargement de la fiche…':'Details laden…','Synopsis non renseigné par le fournisseur.':'Geen beschrijving door provider opgegeven.','Réalisation :':'Regie:','Distribution :':'Cast:','Saison':'Seizoen','Voir les épisodes ↓':'Afleveringen bekijken ↓','Découvrir les épisodes':'Afleveringen ontdekken','▶ Lire':'▶ Afspelen','Catalogue trop volumineux pour la mémoire de cet appareil.':'Catalogus is te groot voor het geheugen van dit apparaat.','Filtre basé sur les libellés du fournisseur — certains titres sans tag peuvent aussi proposer cette langue en lecture.':'Filter op basis van providerlabels — sommige titels zonder tag bieden deze taal toch bij afspelen.'},
  es:{'Principal':'Principal','Famille':'Familia','Invité':'Invitado','Enfants':'Niños','Qu’allez-vous regarder ?':'¿Qué vas a ver?','VOTRE ESPACE APAZPLAYER':'TU ESPACIO APAZPLAYER','Explorer le direct →':'Explorar TV en vivo →'},
  pt:{'Principal':'Principal','Famille':'Família','Invité':'Convidado','Enfants':'Crianças','Qu’allez-vous regarder ?':'O que vai assistir?','VOTRE ESPACE APAZPLAYER':'SEU ESPAÇO APAZPLAYER','Explorer le direct →':'Explorar TV ao vivo →'},
  it:{'Principal':'Principale','Famille':'Famiglia','Invité':'Ospite','Enfants':'Bambini','Qu’allez-vous regarder ?':'Cosa vuoi guardare?','VOTRE ESPACE APAZPLAYER':'IL TUO SPAZIO APAZPLAYER','Explorer le direct →':'Esplora la diretta →'},
  ar:{'Principal':'الرئيسي','Famille':'العائلة','Invité':'ضيف','Enfants':'الأطفال','Qu’allez-vous regarder ?':'ماذا ستشاهد؟','VOTRE ESPACE APAZPLAYER':'مساحة APAZPLAYER الخاصة بك','Explorer le direct →':'استكشف البث المباشر ←'},
  ja:{'Principal':'メイン','Famille':'ファミリー','Invité':'ゲスト','Enfants':'キッズ','Qu’allez-vous regarder ?':'何を見ますか？','VOTRE ESPACE APAZPLAYER':'APAZPLAYER スペース','Explorer le direct →':'ライブTVを見る →'},
  zh:{'Principal':'主配置','Famille':'家庭','Invité':'访客','Enfants':'儿童','Qu’allez-vous regarder ?':'想看点什么？','VOTRE ESPACE APAZPLAYER':'您的 APAZPLAYER 空间','Explorer le direct →':'探索直播 →'},
  ru:{'Principal':'Основной','Famille':'Семья','Invité':'Гость','Enfants':'Дети','Qu’allez-vous regarder ?':'Что будем смотреть?','VOTRE ESPACE APAZPLAYER':'ВАШЕ ПРОСТРАНСТВО APAZPLAYER','Explorer le direct →':'Смотреть прямой эфир →'}
 };
 const DICTS={en:D_EN,es:D_ES,pt:D_PT,ar:D_AR,ja:D_JA,zh:D_ZH,ru:D_RU,de:D_DE,it:D_IT,nl:D_NL,pl:D_PL,tr:D_TR};
 for(const [k,extra] of Object.entries(PROFILE_AND_HOME)){if(DICTS[k])Object.assign(DICTS[k],extra);}
 const D=DICTS[lang]||null;
 const THEMES={en:{'Aurore':'Aurora','Noir OLED':'OLED Black','Obsidian Or':'Obsidian Gold','Cinéma Rouge':'Cinema Red','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropical','Zen Forêt':'Zen Forest','Vice Sunset':'Vice Sunset','Océan':'Ocean','Violet':'Purple','Coucher de soleil':'Sunset','Forêt':'Forest','Rose':'Pink'},es:{'Aurore':'Aurora','Noir OLED':'Negro OLED','Obsidian Or':'Obsidiana Oro','Cinéma Rouge':'Cine Rojo','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropical','Zen Forêt':'Bosque Zen','Vice Sunset':'Vice Sunset','Océan':'Océano','Violet':'Violeta','Coucher de soleil':'Atardecer','Forêt':'Bosque','Rose':'Rosa'},pt:{'Aurore':'Aurora','Noir OLED':'Preto OLED','Obsidian Or':'Obsidiana Ouro','Cinéma Rouge':'Cinema Vermelho','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropical','Zen Forêt':'Floresta Zen','Vice Sunset':'Vice Sunset','Océan':'Oceano','Violet':'Roxo','Coucher de soleil':'Pôr do sol','Forêt':'Floresta','Rose':'Rosa'},ar:{'Aurore':'شفق','Noir OLED':'أسود OLED','Obsidian Or':'أوبسيديان ذهبي','Cinéma Rouge':'سينما أحمر','Chill Lo-Fi':'تشييل لو-فاي','Tropical':'استوائي','Zen Forêt':'غابة زِن','Vice Sunset':'غروب فايس','Océan':'محيط','Violet':'بنفسجي','Coucher de soleil':'غروب','Forêt':'غابة','Rose':'وردي'},ja:{'Aurore':'オーロラ','Noir OLED':'OLEDブラック','Obsidian Or':'オブシディアンゴールド','Cinéma Rouge':'シネマレッド','Chill Lo-Fi':'チルLo-Fi','Tropical':'トロピカル','Zen Forêt':'ゼンフォレスト','Vice Sunset':'バイスサンセット','Océan':'オーシャン','Violet':'バイオレット','Coucher de soleil':'サンセット','Forêt':'フォレスト','Rose':'ローズ'},zh:{'Aurore':'极光','Noir OLED':'OLED 纯黑','Obsidian Or':'黑曜金','Cinéma Rouge':'影院红','Chill Lo-Fi':'惬意 Lo-Fi','Tropical':'热带','Zen Forêt':'禅意森林','Vice Sunset':'迈阿密日落','Océan':'海洋','Violet':'紫色','Coucher de soleil':'日落','Forêt':'森林','Rose':'粉色'},ru:{'Aurore':'Аврора','Noir OLED':'OLED Чёрный','Obsidian Or':'Обсидиан Золото','Cinéma Rouge':'Кино Красный','Chill Lo-Fi':'Чилл Lo-Fi','Tropical':'Тропики','Zen Forêt':'Дзен Лес','Vice Sunset':'Vice Закат','Océan':'Океан','Violet':'Фиолетовый','Coucher de soleil':'Закат','Forêt':'Лес','Rose':'Розовый'},de:{'Aurore':'Aurora','Noir OLED':'OLED Schwarz','Obsidian Or':'Obsidian Gold','Cinéma Rouge':'Kino Rot','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropisch','Zen Forêt':'Zen Wald','Vice Sunset':'Vice Sunset','Océan':'Ozean','Violet':'Violett','Coucher de soleil':'Sonnenuntergang','Forêt':'Wald','Rose':'Rosa'},it:{'Aurore':'Aurora','Noir OLED':'Nero OLED','Obsidian Or':'Ossidiana Oro','Cinéma Rouge':'Cinema Rosso','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropicale','Zen Forêt':'Foresta Zen','Vice Sunset':'Vice Sunset','Océan':'Oceano','Violet':'Viola','Coucher de soleil':'Tramonto','Forêt':'Foresta','Rose':'Rosa'},nl:{'Aurore':'Aurora','Noir OLED':'OLED Zwart','Obsidian Or':'Obsidiaan Goud','Cinéma Rouge':'Cinema Rood','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropisch','Zen Forêt':'Zen Bos','Vice Sunset':'Vice Sunset','Océan':'Oceaan','Violet':'Paars','Coucher de soleil':'Zonsondergang','Forêt':'Bos','Rose':'Roze'},pl:{'Aurore':'Zorza','Noir OLED':'Czerń OLED','Obsidian Or':'Obsydianowe Złoto','Cinéma Rouge':'Kinowa Czerwień','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropikalny','Zen Forêt':'Las Zen','Vice Sunset':'Zachód Vice','Océan':'Ocean','Violet':'Fiolet','Coucher de soleil':'Zachód słońca','Forêt':'Las','Rose':'Róż'},tr:{'Aurore':'Aurora','Noir OLED':'OLED Siyah','Obsidian Or':'Obsidyen Altın','Cinéma Rouge':'Sinema Kırmızısı','Chill Lo-Fi':'Chill Lo-Fi','Tropical':'Tropikal','Zen Forêt':'Zen Ormanı','Vice Sunset':'Vice Gün Batımı','Océan':'Okyanus','Violet':'Mor','Coucher de soleil':'Gün Batımı','Forêt':'Orman','Rose':'Pembe'}}[lang]||{};
 const plural=(n,a,b)=>one(n)?a:b;
 const R_EN=[
  [new RegExp('^('+NUM+') résultats?$'),(m,n)=>n+' '+plural(n,'result','results')],
  [new RegExp('^(.*) · ('+NUM+') titres( chargés)?$'),(m,s,n,l)=>s+' · '+n+' '+plural(n,'title','titles')+(l?' loaded':'')],
  [new RegExp('^('+NUM+') titres chargés$'),(m,n)=>n+' titles loaded'],
  [new RegExp('^('+NUM+') titres?$'),(m,n)=>n+' '+plural(n,'title','titles')],
  [new RegExp('^('+NUM+') chaînes?$'),(m,n)=>n+' '+plural(n,'channel','channels')],
  [new RegExp('^('+NUM+') catégories?$'),(m,n)=>n+' '+plural(n,'category','categories')],
  [new RegExp('^('+NUM+') épisodes?$'),(m,n)=>n+' '+plural(n,'episode','episodes')],
  [new RegExp('^Saison (.+) · ('+NUM+') épisodes?$'),(m,s,n)=>'Season '+s+' · '+n+' '+plural(n,'episode','episodes')],
  [new RegExp('^('+NUM+') chaînes / entrées importées$'),(m,n)=>n+' channels / entries imported'],
  [new RegExp('^('+NUM+') chaînes / entrées retrouvées · (.*)$'),(m,n,h)=>n+' channels / entries found · '+h],
  [new RegExp('^(.*) · ('+NUM+') chaînes / entrées importées$'),(m,s,n)=>s+' · '+n+' channels / entries imported'],
  [new RegExp('^Catalogue actualisé : ('+NUM+') chaînes / entrées\\.$'),(m,n)=>'Catalogue refreshed: '+n+' channels / entries.'],
  [new RegExp('^('+NUM+') films · ('+NUM+') séries$'),(m,a,b)=>a+' movies · '+b+' series'],
  [new RegExp('^(Films à charger|'+NUM+' films) · (Séries à charger|'+NUM+' séries)$'),(m,a,b)=>tr(a.replace(/^(\d.*) films$/,'$1 movies'))+' · '+tr(b.replace(/^(\d.*) séries$/,'$1 series'))],
  [/^Compte fournisseur jusqu’au (.*)$/,(m,d)=>'Provider account valid until '+d],
  [/^Version installée : (.*)\.$/,(m,v)=>'Installed version: '+v+'.'],
  [/^(\d+) min restantes$/,(m,n)=>n+' min left'],
  [/^Reprendre à (.*)$/,(m,t)=>'Resume at '+t],
  [/^▶ Reprendre S(.+) · E(.+)$/,(m,s,e)=>'▶ Resume S'+s+' · E'+e],
  [/^S(\d+) · E(\d+) · (\d+) min restantes$/,(m,s,e,n)=>'S'+s+' · E'+e+' · '+n+' min left'],
  [/^Découvrir (.+)$/,(m,t)=>'Discover '+t],[/^Voir la fiche : (.*)$/,(m,t)=>'View details: '+t],
  [/^Programme de (.*)$/,(m,t)=>'Guide for '+t],
  [/^Précédents : (.*)$/,(m,t)=>'Previous: '+tr(t)],[/^Suivants : (.*)$/,(m,t)=>'Next: '+tr(t)],
  [/^Informations sur (.*)$/,(m,t)=>'Information about '+t],[/^Sélection (\d+)$/,(m,n)=>'Selection '+n],
  [/^Retirer des favoris : (.*)$/,(m,t)=>'Remove from favorites: '+t],[/^Ajouter aux favoris : (.*)$/,(m,t)=>'Add to favorites: '+t],
  [/^Catégories indisponibles pour : (.*)\.$/,(m,t)=>'Categories unavailable for: '+t+'.'],
  [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'1-Year license active until '+d+'.'],
  [/^Essai gratuit actif : (\d+) jour\(s\) restant\(s\) \(fin le (.*)\)\.$/,(m,d,dt)=>'Free trial active: '+d+' day(s) left (ends '+dt+').'],
  [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>d+' day(s) left'],
  [/^Version d’essai 30 jours :$/,(m)=>'30-day free trial:']
 ];
 const R_LICENSE={
  es:[
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'Licencia 1 Año activa hasta '+d+'.'],
   [/^Essai gratuit actif : (\d+) jour\(s\) restant\(s\) \(fin le (.*)\)\.$/,(m,d,dt)=>'Prueba gratis activa: '+d+' día(s) restante(s) (termina '+dt+').'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>d+' día(s) restante(s)'],
   [/^Version d’essai 30 jours :$/,(m)=>'Prueba gratis 30 días:']
  ],
  pt:[
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'Licença 1 Ano ativa até '+d+'.'],
   [/^Essai gratuit actif : (\d+) jour\(s\) restant\(s\) \(fin le (.*)\)\.$/,(m,d,dt)=>'Teste grátis ativo: '+d+' dia(s) restante(s) (termina '+dt+').'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>d+' dia(s) restante(s)'],
   [/^Version d’essai 30 jours :$/,(m)=>'Teste grátis 30 dias:']
  ],
  ar:[
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'رخصة سنة نشطة حتى '+d+'.'],
   [/^Essai gratuit actif : (\d+) jour\(s\) restant\(s\) \(fin le (.*)\)\.$/,(m,d,dt)=>'التجربة المجانية نشطة: متبقي '+d+' يوم (تنتهي '+dt+').'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>'متبقي '+d+' يوم'],
   [/^Version d’essai 30 jours :$/,(m)=>'تجربة مجانية 30 يوماً:']
  ],
  ja:[
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'1年ライセンス有効期限：'+d+'。'],
   [/^Essai gratuit actif : (\d+) jour\(s\) restant\(s\) \(fin le (.*)\)\.$/,(m,d,dt)=>'無料トライアル中：残り'+d+'日（'+dt+'まで）。'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>'残り'+d+'日'],
   [/^Version d’essai 30 jours :$/,(m)=>'無料トライアル：']
  ],
  de:[
   [new RegExp('^('+NUM+') résultats?$'),(m,n)=>n+' '+plural(n,'Ergebnis','Ergebnisse')],
   [new RegExp('^('+NUM+') épisodes?$'),(m,n)=>n+' '+plural(n,'Folge','Folgen')],
   [new RegExp('^Saison (.+) · ('+NUM+') épisodes?$'),(m,s,n)=>'Staffel '+s+' · '+n+' '+plural(n,'Folge','Folgen')],
   [/^Version installée : (.*)\.$/,(m,v)=>'Installierte Version: '+v+'.'],
   [/^Profil actif : (.*)$/,(m,n)=>'Aktives Profil: '+tr(n)],
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'1-Jahres-Lizenz aktiv bis '+d+'.'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>d+' Tag(e) verbleibend']
  ],
  nl:[
   [new RegExp('^('+NUM+') résultats?$'),(m,n)=>n+' '+plural(n,'resultaat','resultaten')],
   [new RegExp('^('+NUM+') épisodes?$'),(m,n)=>n+' '+plural(n,'aflevering','afleveringen')],
   [new RegExp('^Saison (.+) · ('+NUM+') épisodes?$'),(m,s,n)=>'Seizoen '+s+' · '+n+' '+plural(n,'aflevering','afleveringen')],
   [/^Version installée : (.*)\.$/,(m,v)=>'Geïnstalleerde versie: '+v+'.'],
   [/^Profil actif : (.*)$/,(m,n)=>'Actief profiel: '+tr(n)],
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'1-jarig abonnement actief tot '+d+'.'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>d+' dag(en) resterend']
  ],
  pl:[
   [new RegExp('^('+NUM+') résultats?$'),(m,n)=>n+' wyników'],
   [new RegExp('^('+NUM+') épisodes?$'),(m,n)=>n+' odcinków'],
   [new RegExp('^Saison (.+) · ('+NUM+') épisodes?$'),(m,s,n)=>'Sezon '+s+' · '+n+' odc.'],
   [/^Version installée : (.*)\.$/,(m,v)=>'Zainstalowana wersja: '+v+'.'],
   [/^Profil actif : (.*)$/,(m,n)=>'Aktywny profil: '+tr(n)],
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'Licencja roczna aktywna do '+d+'.'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>d+' dni pozostało']
  ],
  tr:[
   [new RegExp('^('+NUM+') résultats?$'),(m,n)=>n+' sonuç'],
   [new RegExp('^('+NUM+') épisodes?$'),(m,n)=>n+' bölüm'],
   [new RegExp('^Saison (.+) · ('+NUM+') épisodes?$'),(m,s,n)=>'Sezon '+s+' · '+n+' bölüm'],
   [/^Version installée : (.*)\.$/,(m,v)=>'Yüklü sürüm: '+v+'.'],
   [/^Profil actif : (.*)$/,(m,n)=>'Aktif profil: '+tr(n)],
   [/^Licence 1 An active jusqu’au (.*)\.$/,(m,d)=>'1 Yıllık lisans '+d+' tarihine kadar aktif.'],
   [/^(\d+) jour\(s\) restant\(s\)$/,(m,d)=>d+' gün kaldı']
  ]
 };
 const R=lang==='en'?R_EN:(R_LICENSE[lang]||[]);

 const cache=new Map();
 function tr(text){
  if(!D)return text;
  const key=String(text).replace(/\s+/g,' ').trim();
  if(!key||!/[A-Za-zÀ-ÿ]/.test(key))return text;
  let out=cache.get(key);
  if(out===undefined){
   out=D[key];
   if(out===undefined&&lang!=='en')out=D_EN[key];
   if(out===undefined)for(const [re,fn] of R){const m=key.match(re);if(m){out=fn(...m);break;}}
   if(out===undefined&&key.includes(' · ')){const parts=key.split(' · '),mapped=parts.map(p=>tr(p));if(mapped.some((p,i)=>p!==parts[i]))out=mapped.join(' · ');}
   if(out===undefined)out=key;
   if(cache.size<2000)cache.set(key,out);
  }
  if(out===key)return text;
  const s=String(text),lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0];
  return lead+out+trail;
 }
 const ATTRS=['aria-label','placeholder','title','alt'];
 const SKIP=new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA']);
 const themeNode=node=>Boolean(node.parentElement?.closest?.('.theme-option'))&&!node.parentElement.classList.contains('theme-swatch');
 function text(node){
  const old=node.nodeValue;if(!old||!old.trim())return;
  const parent=node.parentElement;if(parent&&(SKIP.has(parent.tagName)||parent.closest('[data-no-i18n]')))return;
  const key=old.trim();
  const value=themeNode(node)&&THEMES[key]?old.replace(key,THEMES[key]):tr(old);
  if(value!==old)node.nodeValue=value;
 }
 function attrs(el){for(const a of ATTRS){const v=el.getAttribute?.(a);if(v){const t=tr(v);if(t!==v)el.setAttribute(a,t);}}}
 function tree(root){
  if(!root)return;
  if(root.nodeType===3){text(root);return;}
  if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1){if(SKIP.has(root.tagName)||root.closest?.('[data-no-i18n]'))return;attrs(root);}
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  let n=walker.nextNode();
  while(n){if(n.nodeType===3)text(n);else if(!SKIP.has(n.tagName))attrs(n);n=walker.nextNode();}
 }
 function showLanguagePicker(){
  if(typeof document==='undefined'||!document.body||document.getElementById('apaz-lang-picker'))return;
  const wrap=document.createElement('div');
  wrap.id='apaz-lang-picker';
  wrap.className='apaz-lic-overlay is-blocking';
  wrap.setAttribute('data-no-i18n','');
  wrap.setAttribute('role','dialog');
  wrap.setAttribute('aria-modal','true');
  wrap.innerHTML=`
   <div class="apaz-lic-card apaz-lang-card">
    <div class="apaz-lang-head">
     <img src="assets/apaz-bird.svg" alt="ApazPlayer" width="46" height="40">
     <span class="apaz-lic-pill">APAZPLAYER</span>
    </div>
    <h2>Choisissez votre langue · Choose your language</h2>
    <p class="apaz-lic-sub">Sélectionnez la langue de l’application. Vous pourrez la modifier à tout moment dans les Paramètres.</p>
    <div class="apaz-lang-grid">
     ${LANGUAGES.map(([code,label])=>`<button type="button" class="apaz-lang-btn ${code===lang?'is-selected':''}" data-focus data-pick-lang="${code}"><span class="apaz-lang-code">${code.toUpperCase()}</span><strong>${label}</strong></button>`).join('')}
    </div>
   </div>`;
  wrap.querySelectorAll('[data-pick-lang]').forEach(btn=>{
   btn.addEventListener('click',()=>{
    const code=btn.getAttribute('data-pick-lang');
    write(CHOSEN_KEY,'1');
    write(PROMPT_VER_KEY,PROMPT_VERSION);
    write(KEY,code);
    window.ApazI18n.needsLanguageChoice=false;
    if(code!==lang){
     location.reload();
    }else{
     wrap.remove();
     try{window.dispatchEvent(new CustomEvent('apaz:language-chosen',{detail:{lang:code}}));}catch{}
    }
   });
  });
  document.body.appendChild(wrap);
  const first=wrap.querySelector('.apaz-lang-btn.is-selected')||wrap.querySelector('.apaz-lang-btn');
  if(first&&first.focus)try{first.focus();}catch{}
 }
 function start(){
  if(document.documentElement){
   document.documentElement.lang=lang;
   document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  }
  if(lang!=='fr'){
   tree(document.documentElement);
   new MutationObserver(records=>{
    for(const r of records){
     if(r.type==='childList')r.addedNodes.forEach(tree);
     else if(r.type==='characterData')text(r.target);
     else if(r.type==='attributes')attrs(r.target);
    }
    if(document.title){const t=tr(document.title);if(t!==document.title)document.title=t;}
   }).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
   if(document.title){const t=tr(document.title);if(t!==document.title)document.title=t;}
  }
  if(needsLanguageChoice&&typeof document!=='undefined'&&document.body){
   showLanguagePicker();
  }
 }
 function set(value){
  if(!supported.includes(value)||value===lang)return;
  write(CHOSEN_KEY,'1');
  write(PROMPT_VER_KEY,PROMPT_VERSION);
  write(KEY,value);
  location.reload();
 }
 window.ApazI18n={lang,locale:LOCALES[lang]||'fr-FR',dir:lang==='ar'?'rtl':'ltr',languages:LANGUAGES,needsLanguageChoice,set,t:lang==='fr'?s=>s:tr};
 if(typeof document!=='undefined'){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
 }
})();
