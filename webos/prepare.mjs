import {readFile,writeFile,mkdir,cp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {transform,build} from 'esbuild';
import {chromium} from '@playwright/test';
const project=resolve(fileURLToPath(new URL('..',import.meta.url))),out=join(project,'webos/build'),app=join(out,'app'),service=join(out,'service');
if(out!==resolve(project,'webos/build'))throw Error('Invalid build directory');
await rm(out,{recursive:true,force:true});await mkdir(app,{recursive:true});await mkdir(service,{recursive:true});await mkdir(join(app,'assets'));
const js=['app','sources','library','experience','categories','comfort','navigation-motion','license'];
const css=['styles','sources','library','player','cinema','brand','mobile','navigation-motion','browse','license'];
for(const name of css)await cp(join(project,'design',name+'.css'),join(app,name+'.css'));
for(const name of js){
 let code=await readFile(join(project,'design',name+'.js'),'utf8');
 if(name==='sources'){
  code=code.replace(/if\(location.protocol==='file:'\)throw new Error\([^;]+;/,'').replace(/if\(location.protocol==='file:'\)\{const notice=[\s\S]*?document.body.prepend\(notice\);\}/,'');
  code=code.replace('state.initializing=false;paint();',"state.initializing=false;paint();hooks.setPage(active()?'accueil':'sources');").replace('par le service local, puis sauvegardées chiffrées sur ce PC.','par le service local de cette TV, puis sauvegardées dans le stockage privé webOS.').replace('avec votre compte Windows','dans le stockage privé de cette TV').replaceAll('sur cet ordinateur','sur cette TV').replaceAll('de cet ordinateur','de cette TV');
 }
 if(name==='comfort')code=code.replace('Sous Android, la mise à jour doit utiliser la même signature que la version installée.','Sur LG, réinstallez le nouveau paquet .ipk avec le même identifiant. Une installation Developer Mode dépend de la session développeur de la TV.');
 const compiled=await transform(code,{target:'chrome79',minify:true,legalComments:'none'});await writeFile(join(app,name+'.js'),compiled.code);
}
for(const name of ['bootstrap','player']){
 const code=await readFile(join(project,'webos',name+'.js'),'utf8'),compiled=await transform(code,{target:'chrome79',minify:true,legalComments:'none'});await writeFile(join(app,name+'.js'),compiled.code);
}
await writeFile(join(app,'i18n.js'),(await transform(await readFile(join(project,'desktop/i18n.js'),'utf8'),{target:'chrome79',minify:true,legalComments:'none'})).code);
let remote=await readFile(join(project,'android/android-tv.js'),'utf8');
remote=remote.replace("if(window.ApazPlayer?.isOpen())return false;","if(window.ApazPlayer?.isOpen()||window.ApazWebOS.keyboard())return false;");
await writeFile(join(app,'remote.js'),(await transform(remote,{target:'chrome79',minify:true,legalComments:'none'})).code);
await cp(join(project,'android/android-tv.css'),join(app,'android-tv.css'));await cp(join(project,'webos/webos.css'),join(app,'webos.css'));
await cp(join(project,'design/assets/apaz-bird.svg'),join(app,'assets/apaz-bird.svg'));
await cp(join(project,'webos/vendor/webOSTV.js'),join(app,'webOSTV.js'));await cp(join(project,'webos/vendor/LICENSE-2.0.txt'),join(app,'LG-SDK-LICENSE.txt'));
let html=await readFile(join(project,'design/index.html'),'utf8');
html=html.replace('</head>','<link rel="stylesheet" href="android-tv.css"><link rel="stylesheet" href="webos.css"></head>').replace('<script src="vendor/hls.min.js"></script>','<script src="webOSTV.js"></script><script src="bootstrap.js"></script><script src="i18n.js"></script>').replace('</body>','<script src="remote.js"></script></body>').replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER · LG WEBOS');
await writeFile(join(app,'index.html'),html);await cp(join(project,'webos/app/appinfo.json'),join(app,'appinfo.json'));
await build({entryPoints:[join(project,'webos/service/service.cjs')],bundle:true,platform:'node',target:'node8',external:['webos-service'],outfile:join(service,'service.js'),minify:true,legalComments:'none'});
await writeFile(join(service,'package.json'),JSON.stringify({name:'fr.apaz.player.service',version:'1.0.0',main:'service.js'},null,2));await cp(join(project,'webos/service/services.json'),join(service,'services.json'));
const browser=await chromium.launch({channel:'msedge',headless:true});
try{const page=await browser.newPage({viewport:{width:130,height:130},deviceScaleFactor:1});const svg=await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8');await page.setContent('<style>body{margin:0;background:#081423;width:130px;height:130px;display:grid;place-items:center}svg{width:100px;height:100px}</style>'+svg);await page.screenshot({path:join(app,'largeIcon.png')});await page.setViewportSize({width:80,height:80});await page.addStyleTag({content:'body{width:80px;height:80px}svg{width:68px;height:68px}'});await page.screenshot({path:join(app,'icon.png')});await page.setViewportSize({width:1920,height:1080});await page.setContent('<style>body{margin:0;width:1920px;height:1080px;background:radial-gradient(circle at 50% 42%,#10253d 0%,#081423 58%,#040a14 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;color:#eef6ff}svg{width:190px;height:190px;margin-bottom:28px}h1{margin:0;font-size:64px;font-weight:700;letter-spacing:-1px}h1 span{font-weight:300;color:#7ec8ff}p{margin:14px 0 0;font-size:22px;letter-spacing:4px;text-transform:uppercase;color:#8aa8c7}</style>'+svg+'<h1>apaz<span>player</span></h1><p>Donnez des ailes à vos envies</p>');await page.screenshot({path:join(app,'splashBackground.png')});}finally{await browser.close();}
console.log('LG webOS 6 : interface Chromium 79, service Node 8 et ressources publiques préparés.');
