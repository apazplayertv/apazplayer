"""Copie seulement l'interface publique. Aucun compte, APK tiers ou fichier .local."""
from pathlib import Path
import re
import shutil
import html

project=Path(__file__).resolve().parent
design=project.parent/'design'
out=project/'app/src/main/assets/web'
out.mkdir(parents=True,exist_ok=True)
names=['browse.css','categories.js','index.html','styles.css','sources.css','library.css','player.css','cinema.css','brand.css','auth.css','mobile.css','navigation-motion.css','app.js','sources.js','library.js','experience.js','navigation-motion.js','auth.js']
for name in names:
    text=(design/name).read_text(encoding='utf-8')
    if name=='index.html':
        text=text.replace('  <script src="vendor/hls.min.js"></script>','  <script src="native-bootstrap.js"></script>')
        text=text.replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER · VOTRE LECTEUR ANDROID')
    if name=='sources.js':
        for old,new in [('Vos sources sont sauvegardées sur cet ordinateur, chiffrées avec votre compte Windows.','Vos sources sont sauvegardées uniquement sur ce téléphone et chiffrées avec Android Keystore.'),('par le service local, puis sauvegardées chiffrées sur ce PC.','directement depuis ce téléphone, puis sauvegardées chiffrées dans l’application.'),('sur cet ordinateur','sur ce téléphone'),('de cet ordinateur','de ce téléphone'),('Le service local est injoignable. Vérifie qu’ApazPlayer est bien démarré puis recharge cette page.','Connexion impossible. Vérifiez Internet et les informations du fournisseur.')]:text=text.replace(old,new)
        text=re.sub(r'<button class="text-button" data-focus data-zone="content" data-source-action="demo">.*?</button>','',text)
        text=text.replace('state.initializing=false;paint();','state.initializing=false;paint();hooks.setPage(active()?\'accueil\':\'sources\');')
        text=text.replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER · VOTRE LECTEUR ANDROID')
    if name=='app.js':
        text=text.replace("page:'accueil',channel:","page:'sources',channel:")
        text=text.replace("function search() { if(window.ApazSources?.isActive())", "function search() { if(!window.ApazSources?.isActive()){setPage('sources');toast('Ajoutez d’abord votre source.');return;}if(window.ApazSources?.isActive())")
        start=text.index('  function settings()')
        end=text.index('  function render()',start)
        text=text[:start]+'''  function settings(){return `<h1 class="page-title">Votre ApazPlayer</h1><p class="page-intro">Version Android autonome · 0.1.0-test</p><div class="settings-panel"><h2>Votre téléphone, vos sources</h2><p>Lecture directe avec Android Media3. Aucun ordinateur ni serveur ApazPlayer n’est nécessaire.</p><p>Les sources sont chiffrées dans le stockage privé de cette installation. Chaque personne ajoute son propre compte.</p><p>Le volume se règle avec les touches du téléphone. Les codecs disponibles dépendent de l’appareil.</p><button class="primary" data-focus data-action="page" data-id="sources">Gérer mes sources</button></div>`;}
'''+text[end:]
        text=text.replace("const sourcePage=window.ApazSources?.renderPage(state.page);","const sourcePage=window.ApazSources?.renderPage(state.page)??(state.page!=='reglages'?window.ApazSources?.renderPage('sources'):null);")
        text=text.replace('Gérer mes sources</button></div>`;}', 'Gérer mes sources</button><p><a href="licenses.html">Licences des composants</a></p></div>`;}')
    (out/name).write_text(text,encoding='utf-8')
for source,target in [('native-bootstrap.js','native-bootstrap.js'),('native-player.js','player.js')]:shutil.copyfile(project/source,out/target)
(out/'assets').mkdir(exist_ok=True)
shutil.copyfile(design/'assets/apaz-bird.svg',out/'assets/apaz-bird.svg')
(out/'licenses.html').write_text('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Licences ApazPlayer</title><style>body{background:#00050d;color:#dcebf5;font:16px/1.7 system-ui;padding:24px}a{color:#8edaff}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><a href="index.html">Retour à ApazPlayer</a><h1>Licences</h1><pre>'+html.escape((project/'THIRD-PARTY-NOTICES.txt').read_text(encoding='utf-8'))+'</pre></html>',encoding='utf-8')
print('Interface Android préparée : aucun secret du PC copié.')
