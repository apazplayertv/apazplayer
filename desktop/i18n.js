/* Langue de l'interface Windows : français (par défaut) ou anglais.
   Le français est le texte d'origine ; en anglais, les textes affichés sont traduits à l'affichage. */
(()=>{
 'use strict';
 const KEY='apaz-ui-language';
 const supported=['fr','en'];
 const read=()=>{try{return localStorage.getItem(KEY);}catch{return null;}};
 const system=()=>String((typeof navigator!=='undefined'&&navigator.language)||'fr').toLowerCase().startsWith('fr')?'fr':'en';
 const stored=read();
 const lang=supported.includes(stored)?stored:system();
 const NUM='[\\d\\s.,\\u202f\\u00a0]+';
 const one=n=>String(n).replace(/[^\d]/g,'')==='1';
 const D={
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
  '+ Ajouter ma première source':'+ Add my first source','Aucun contenu n’est fourni par ApazPlayer.':'ApazPlayer does not provide any content.',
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
  'Plus : sources et paramètres':'More: sources and settings','Rechercher un contenu':'Search for content','Heure de Paris':'Paris time',
  'APAZPLAYER WINDOWS · VOS CONTENUS':'APAZPLAYER WINDOWS · YOUR CONTENT','Application Windows · données conservées sur cet ordinateur':'Windows app · data kept on this computer',
  'TV en direct':'Live TV','● DIRECT':'● LIVE','PROGRAMME FICTIF':'SAMPLE PROGRAM','APAZPLAYER · VOTRE ESPACE PERSONNEL':'APAZPLAYER · YOUR PERSONAL SPACE','VOTRE CATALOGUE':'YOUR CATALOGUE','ACTUALISATION':'REFRESH',
  'BIENVENUE SUR APAZPLAYER':'WELCOME TO APAZPLAYER','EXPLOREZ VOTRE CATALOGUE':'EXPLORE YOUR CATALOGUE','VOTRE ESPACE APAZPLAYER':'YOUR APAZPLAYER SPACE','Qu’allez-vous regarder ?':'What are you going to watch?',
  'VOTRE SALON, VOS ENVIES':'YOUR LIVING ROOM, YOUR WISHES','MAQUETTE INTERACTIVE · CONTENUS FICTIFS':'INTERACTIVE MOCKUP · SAMPLE CONTENT','ApazPlayer, accueil':'ApazPlayer, home','▶ Regarder':'▶ Watch','Recommencer':'Restart',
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
 // Libellés des thèmes : uniquement dans les boutons de thème, pour ne pas toucher aux titres du catalogue.
 const THEMES={'Océan':'Ocean','Violet':'Purple','Coucher de soleil':'Sunset','Forêt':'Forest','Rose':'Pink'};
 const plural=(n,a,b)=>one(n)?a:b;
 const R=[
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
  [/^Catégories indisponibles pour : (.*)\.$/,(m,t)=>'Categories unavailable for: '+t+'.']
 ];
 const cache=new Map();
 function tr(text){
  const key=String(text).replace(/\s+/g,' ').trim();
  if(!key||!/[A-Za-zÀ-ÿ]/.test(key))return text;
  let out=cache.get(key);
  if(out===undefined){
   out=D[key];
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
 function start(){
  document.documentElement.lang=lang;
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
 function set(value){
  if(!supported.includes(value)||value===lang)return;
  try{localStorage.setItem(KEY,value);}catch{}
  location.reload();
 }
 window.ApazI18n={lang,locale:lang==='en'?'en-GB':'fr-FR',languages:[['fr','Français'],['en','English']],set,t:lang==='en'?tr:s=>s};
 if(lang==='en'){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 }else if(document.documentElement)document.documentElement.lang='fr';
})();
