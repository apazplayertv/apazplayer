"""Copie seulement l'interface publique. Aucun compte, APK tiers ou fichier .local."""
from pathlib import Path
import re
import shutil
import html
import subprocess

project=Path(__file__).resolve().parent
design=project.parent/'design'
out=project/'app/src/main/assets/web'
out.mkdir(parents=True,exist_ok=True)
for retired in ('auth.js','auth.css','admin.html','admin.js','admin.css','cloud.js','cloud-config.js','device-player.js'):
    (out/retired).unlink(missing_ok=True)
names=['browse.css','categories.js','comfort.js','index.html','styles.css','sources.css','library.css','player.css','cinema.css','brand.css','mobile.css','navigation-motion.css','license.css','app.js','sources.js','library.js','experience.js','navigation-motion.js','license.js','library-sync.js']
for name in names:
    text=(design/name).read_text(encoding='utf-8')
    if name=='index.html':
        text=text.replace('</head>','  <link rel="stylesheet" href="android-tv.css">\n</head>').replace('</body>','  <script src="android-tv.js"></script>\n</body>')
        text=text.replace('  <script src="vendor/hls.min.js"></script>','  <script src="native-bootstrap.js"></script>\n  <script src="i18n.js"></script>')
        text=text.replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER · VOTRE LECTEUR ANDROID')
    if name=='sources.js':
        text=text.replace('Collez le lien complet, avec ses paramètres éventuels.','Collez le lien complet d’une source que vous êtes autorisé à utiliser. Préférez HTTPS : HTTP ne protège pas vos données sur le réseau.')
        text=text.replace('Incluez le port si votre fournisseur en indique un.','Incluez le port si votre fournisseur en indique un. Préférez HTTPS : avec HTTP, vos identifiants circulent sans chiffrement.')
        for old,new in [('Vos sources sont sauvegardées sur cet ordinateur, chiffrées avec votre compte Windows.','Vos sources sont sauvegardées uniquement sur cet appareil et chiffrées avec Android Keystore.'),('par le service local, puis sauvegardées chiffrées sur ce PC.','directement depuis cet appareil, puis sauvegardées chiffrées dans l’application.'),('sur cet ordinateur','sur cet appareil'),('de cet ordinateur','de cet appareil'),('Le service local est injoignable. Vérifie qu’ApazPlayer est bien démarré puis recharge cette page.','Connexion impossible. Vérifiez Internet et les informations du fournisseur.')]:text=text.replace(old,new)
        text=re.sub(r'<button class="text-button" data-focus data-zone="content" data-source-action="demo">.*?</button>','',text)
        text=text.replace('state.initializing=false;paint();','state.initializing=false;paint();hooks.setPage(active()?\'accueil\':\'sources\');')
        text=text.replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER · VOTRE LECTEUR ANDROID')
    if name=='app.js':
        text=text.replace("page:'accueil',channel:","page:'sources',channel:")
        text=text.replace("const sourcePage=window.ApazSources?.renderPage(state.page);","const sourcePage=window.ApazSources?.renderPage(state.page)??(state.page!=='reglages'?window.ApazSources?.renderPage('sources'):null);")
        text=text.replace('Gérer mes sources</button></section>', 'Gérer mes sources</button><p><a data-focus data-zone="content" href="privacy.html">Confidentialité</a> · <a data-focus data-zone="content" href="licenses.html">Licences des composants</a></p></section>')
    (out/name).write_text(text,encoding='utf-8')
for name in ('android-tv.js','android-tv.css'):shutil.copyfile(project/name,out/name)
for source,target in [('native-bootstrap.js','native-bootstrap.js'),('native-player.js','player.js')]:shutil.copyfile(project/source,out/target)
shutil.copyfile(project.parent/'desktop/i18n.js',out/'i18n.js')
(out/'assets').mkdir(exist_ok=True)
shutil.copyfile(design/'assets/apaz-bird.svg',out/'assets/apaz-bird.svg')
(out/'licenses.html').write_text('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Licences ApazPlayer</title><style>body{background:#00050d;color:#dcebf5;font:16px/1.7 system-ui;padding:24px}a{color:#8edaff}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><a href="index.html">Retour à ApazPlayer</a><h1>Licences</h1><pre>'+html.escape((project/'THIRD-PARTY-NOTICES.txt').read_text(encoding='utf-8'))+'</pre></html>',encoding='utf-8')
policy=(project/'play-store/CONFIDENTIALITE.md').read_text(encoding='utf-8')
policy_body=''.join('<h'+str(min(3,len(line)-len(line.lstrip('#'))))+'>'+html.escape(line.lstrip('#').strip())+'</h'+str(min(3,len(line)-len(line.lstrip('#'))))+'>' if line.startswith('#') else '<p>'+html.escape(line.replace('**',''))+'</p>' for line in policy.splitlines() if line.strip())
(out/'privacy.html').write_text('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confidentialité ApazPlayer</title><style>body{background:#00050d;color:#dcebf5;font:16px/1.7 system-ui;max-width:820px;margin:auto;padding:24px}a{color:#8edaff}h1,h2{line-height:1.2}</style><a href="index.html">Retour à ApazPlayer</a>'+policy_body+'</html>',encoding='utf-8')
# Minify JS/CSS assets with local esbuild when available
esbuild_candidates=[project.parent/'node_modules'/'.bin'/'esbuild.cmd',project.parent/'node_modules'/'.bin'/'esbuild']
esbuild=next((p for p in esbuild_candidates if p.exists()),None)
if esbuild:
    targets=[str(p) for p in out.iterdir() if p.is_file() and p.suffix in ('.js','.css')]
    if targets:
        subprocess.run([str(esbuild),*targets,'--minify','--legal-comments=none','--allow-overwrite','--outdir='+str(out)],check=True)
    print(f'Interface Android préparée et minifiée ({len(targets)} fichiers JS/CSS) : aucun secret du PC copié.')
else:
    print('Interface Android préparée (esbuild absent, minification ignorée) : aucun secret du PC copié.')
