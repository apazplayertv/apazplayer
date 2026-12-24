import {cp,mkdir,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {transform} from 'esbuild';
import {chromium} from '@playwright/test';
const project=resolve(fileURLToPath(new URL('..',import.meta.url))),runtime=join(project,'desktop','runtime');
if(runtime!==resolve(project,'desktop/runtime'))throw Error('Invalid runtime directory');
await rm(runtime,{recursive:true,force:true});await mkdir(join(runtime,'backend','design'),{recursive:true});
for(const name of ['server.py','catalogues.py','playback.py','mobile_access.py','guide.py','licensing.py'])await cp(join(project,name),join(runtime,'backend',name));
await cp(join(project,'design'),join(runtime,'backend','design'),{recursive:true});
const design=join(runtime,'backend','design');let html=await readFile(join(design,'index.html'),'utf8');
html=html.replace('  <script src="vendor/hls.min.js"></script>','  <script src="i18n.js"></script>').replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER WINDOWS · VOS CONTENUS');
await writeFile(join(design,'index.html'),html);await cp(join(project,'desktop','native-player.js'),join(design,'player.js'));
const pkgVersion=JSON.parse(await readFile(join(project,'package.json'),'utf8')).version;
let i18nSrc=await readFile(join(project,'desktop','i18n.js'),'utf8');
i18nSrc=i18nSrc.replace(/const PROMPT_VERSION='[^']+';/,`const PROMPT_VERSION='${pkgVersion}';`);
await writeFile(join(design,'i18n.js'),i18nSrc);
let ui=await readFile(join(design,'app.js'),'utf8');ui=ui.replace('Profil local · vos données restent sur cet appareil','Application Windows · données conservées sur cet ordinateur');await writeFile(join(design,'app.js'),ui);
async function minifyDir(dir){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const full=join(dir,entry.name);
  if(entry.isDirectory()){if(entry.name!=='vendor')await minifyDir(full);continue;}
  const loader=entry.name.endsWith('.js')?'js':entry.name.endsWith('.css')?'css':null;
  if(!loader)continue;
  const src=await readFile(full,'utf8');
  const out=await transform(src,{loader,minify:true,legalComments:'none'});
  await writeFile(full,out.code,'utf8');
 }
}
await minifyDir(design);
await cp(join(project,'.tooling','desktop','python'),join(runtime,'python'),{recursive:true});
await writeFile(join(runtime,'python','python314._pth'),'python314.zip\n.\n../backend\n');
const bundledPy=join(runtime,'python','python.exe');
const backendDir=join(runtime,'backend');
const pyModules=['server.py','catalogues.py','playback.py','mobile_access.py','guide.py','licensing.py'];
execFileSync(bundledPy,['-I','-c',`import os,py_compile,sys;d=sys.argv[1];[py_compile.compile(os.path.join(d,f),cfile=os.path.join(d,f+'c'),dfile=f,doraise=True,optimize=2) and os.remove(os.path.join(d,f)) for f in sys.argv[2:]]`,backendDir,...pyModules],{stdio:'inherit'});
await mkdir(join(runtime,'mpv'),{recursive:true});for(const name of ['mpv.exe','d3dcompiler_43.dll','doc','mpv'])await cp(join(project,'.tooling','desktop','mpv',name),join(runtime,'mpv',name),{recursive:true});
await cp(join(project,'desktop','licenses'),join(runtime,'licenses'),{recursive:true});
await writeFile(join(runtime,'input.conf'),'ESC set fullscreen no\nF11 cycle fullscreen\nf cycle fullscreen\nq quit\nCLOSE_WIN quit\nMBTN_LEFT cycle pause\nMBTN_LEFT_DBL cycle fullscreen\nPGUP script-message apaz-next\nPGDWN script-message apaz-prev\nb script-message apaz-last\n');
await cp(join(project,'desktop','player-menu.lua'),join(runtime,'player-menu.lua'));
await cp(join(project,'desktop','apaz-osc.lua'),join(runtime,'apaz-osc.lua'));
const svg=await readFile(join(project,'design','assets','apaz-bird.svg'),'utf8');const browser=await chromium.launch({channel:'msedge',headless:true});try{const page=await browser.newPage({viewport:{width:256,height:256}});await page.setContent('<style>body{margin:0;background:transparent}svg{width:256px;height:256px}</style>'+svg);await page.screenshot({path:join(runtime,'icon.png'),omitBackground:true});}finally{await browser.close();}
const pngBuf=await readFile(join(runtime,'icon.png'));
const icoHeader=Buffer.alloc(22);
icoHeader.writeUInt16LE(0,0);icoHeader.writeUInt16LE(1,2);icoHeader.writeUInt16LE(1,4);
icoHeader.writeUInt8(0,6);icoHeader.writeUInt8(0,7);icoHeader.writeUInt8(0,8);icoHeader.writeUInt8(0,9);
icoHeader.writeUInt16LE(1,10);icoHeader.writeUInt16LE(32,12);icoHeader.writeUInt32LE(pngBuf.length,14);icoHeader.writeUInt32LE(22,18);
const icoPath=join(runtime,'icon.ico');
await writeFile(icoPath,Buffer.concat([icoHeader,pngBuf]));
const rcedit=join(project,'node_modules','electron-winstaller','vendor','rcedit.exe');
try{execFileSync(rcedit,[join(runtime,'mpv','mpv.exe'),'--set-icon',icoPath],{stdio:'ignore'});}catch(e){console.warn('Warning: could not patch mpv.exe icon:',e.message);}
await writeFile(join(runtime,'THIRD-PARTY-NOTICES.txt'),`ApazPlayer Windows\n\nElectron ${JSON.parse(await readFile(join(project,'node_modules/electron/package.json'),'utf8')).version}: MIT, https://github.com/electron/electron\nPython 3.14.10: PSF License, license included in python/LICENSE.txt, https://www.python.org/downloads/release/python-31410/\nMPV build 20261106, commit 9028187538: GPL v2 or later; FFmpeg and bundled components have their respective licences.\nMPV source and licence: https://github.com/mpv-player/mpv/tree/9028187538\nReproducible Windows build scripts and component sources: https://github.com/shinchiro/mpv-winbuild-cmake/tree/20261106\nMPV manual: mpv/doc/manual.pdf\nElectron licence and Chromium notices are included in the application installation directory.\n`);
console.log('Windows resources prepared: public UI, Python and MPV only. No account or private PC data copied.');
