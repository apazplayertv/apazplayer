import {cp,mkdir,readFile,writeFile,rm,chmod,readdir,lstat,readlink,realpath} from 'node:fs/promises';
import {join,resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {transform} from 'esbuild';
import {chromium} from '@playwright/test';
const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const runtime=join(project,'desktop/runtime'),tools=join(project,'.tooling/mac');
function run(command,args){return execFileSync(command,args,{cwd:project,stdio:'inherit'});}
function output(command,args){return execFileSync(command,args,{cwd:project,encoding:'utf8'}).trim();}
if(process.platform!=='darwin'||process.arch!=='arm64')throw Error('Construire sur un Mac Apple Silicon, avec Node ARM64 (sans Rosetta).');
if(Number(output('sw_vers',['-productVersion']).split('.')[0])<14)throw Error('macOS 14 ou ultérieur requis pour ce premier paquet.');
const prefix=output('brew',['--prefix']);
const python=join(output('brew',['--prefix','python@3.13']),'bin/python3.13');
const mpv=join(prefix,'bin/mpv');
if(!output('lipo',['-archs',mpv]).includes('arm64'))throw Error('MPV doit contenir ARM64.');
await mkdir(tools,{recursive:true});
run(python,['-m','venv',join(tools,'venv')]);
const vpython=join(tools,'venv/bin/python');
run(vpython,['-m','pip','install','pyinstaller==6.16.0','certifi==2025.10.5']);
if(runtime!==resolve(project,'desktop/runtime'))throw Error('Invalid output path');
await rm(runtime,{recursive:true,force:true});await mkdir(runtime,{recursive:true});
run(vpython,['-m','PyInstaller','--noconfirm','--clean','--onedir','--name','apaz-backend','--distpath',join(tools,'dist'),'--workpath',join(tools,'work'),'--specpath',tools,'--add-data',join(project,'design')+':design','--hidden-import','certifi','--collect-data','certifi',join(project,'server.py')]);
// Use ditto on macOS to preserve framework symlinks (Node fs.cp breaks Python.framework sealing for codesign).
run('ditto',[join(tools,'dist/apaz-backend'),join(runtime,'backend')]);
const pyFw=join(runtime,'backend/_internal/Python.framework');
try{
 console.log('Python.framework layout:\n'+output('ls',['-la',pyFw]));
}catch{}
const design=join(runtime,'backend/_internal/design');
let html=await readFile(join(design,'index.html'),'utf8');
html=html.replace('  <script src="vendor/hls.min.js"></script>','  <script src="i18n.js"></script>').replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER MAC · VOS CONTENUS');
await writeFile(join(design,'index.html'),html);
await cp(join(project,'desktop/native-player.js'),join(design,'player.js'));
const pkgVersion=JSON.parse(await readFile(join(project,'package.json'),'utf8')).version;
let i18nSrc=await readFile(join(project,'desktop/i18n.js'),'utf8');
i18nSrc=i18nSrc.replace(/const PROMPT_VERSION='[^']+';/,`const PROMPT_VERSION='${pkgVersion}';`);
await writeFile(join(design,'i18n.js'),i18nSrc);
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
await mkdir(join(runtime,'mpv'),{recursive:true});
// Dereference Homebrew's mpv symlink so dylibbundler patches only our bundled copy.
const mpvBinary=join(runtime,'mpv/mpv');
run('cp',['-L',mpv,mpvBinary]);await chmod(mpvBinary,0o755);
run('dylibbundler',['-od','-b','-x',mpvBinary,'-d',join(runtime,'mpv/lib'),'-p','@executable_path/lib/']);
// dylibbundler can turn multiple Swift rpaths into duplicate '@executable_path/lib/' entries, which aborts dyld.
const rpaths=output('otool',['-l',mpvBinary]).split('cmd LC_RPATH').slice(1).map(block=>(block.match(/^\s*path\s+(.+?)\s+\(offset/m)||[])[1]).filter(Boolean);
const seenRpaths=new Set();let rpathChanged=false;
for(const rp of rpaths){
 if(seenRpaths.has(rp)){
  run('install_name_tool',['-delete_rpath',rp,mpvBinary]);
  rpathChanged=true;
 }else{seenRpaths.add(rp);}
}
if(rpathChanged){run('codesign',['--force','--sign','-',mpvBinary]);}
// Audit and fix symlinks outside .framework bundles so codesign --verify --deep --strict passes.
async function fixSymlinks(dir,root){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const full=join(dir,entry.name);
  const st=await lstat(full);
  if(st.isDirectory()){await fixSymlinks(full,root);continue;}
  if(!st.isSymbolicLink())continue;
  const target=await readlink(full);
  const rel=relative(root,full);
  const inFramework=rel.includes('.framework/');
  let resolved;
  try{resolved=await realpath(full);}catch{resolved=null;}
  const badOutside=!resolved||target.startsWith('/')||(!inFramework&&(target.includes('.framework')||target.includes('..')));
  const escapesRoot=resolved&&relative(root,resolved).startsWith('..');
  if(badOutside||escapesRoot){
   console.log(`[symlink-fix] ${rel} -> ${target}`+(resolved?` (materializing from ${resolved})`:' (broken, removing)'));
   await rm(full,{force:true});
   if(resolved){
    run('ditto',[resolved,full]);
   }
  }else{
   console.log(`[symlink-ok] ${rel} -> ${target}`);
  }
 }
}
await fixSymlinks(runtime,runtime);
await cp(join(project,'desktop/player-menu.lua'),join(runtime,'player-menu.lua'));
await cp(join(project,'desktop/apaz-osc.lua'),join(runtime,'apaz-osc.lua'));
await writeFile(join(runtime,'input.conf'),'ESC set fullscreen no\nF11 cycle fullscreen\nf cycle fullscreen\nq quit\nCLOSE_WIN quit\nMBTN_LEFT cycle pause\nMBTN_LEFT_DBL cycle fullscreen\nPGUP script-message apaz-next\nPGDWN script-message apaz-prev\nb script-message apaz-last\n');
await cp(join(project,'desktop/licenses'),join(runtime,'licenses'),{recursive:true});
const components=JSON.parse(output('brew',['info','--json=v2','--installed'])).formulae;
await writeFile(join(runtime,'mac-components.json'),JSON.stringify(components,null,2));
await writeFile(join(runtime,'THIRD-PARTY-NOTICES.txt'),'ApazPlayer macOS\nElectron: MIT, https://github.com/electron/electron\nPython: PSF, https://www.python.org\nMPV: GPL v2 or later, https://github.com/mpv-player/mpv\nFFmpeg and dependencies retain their respective licenses.\nComponent versions, source URLs and license identifiers: mac-components.json.\nLocal test build: review licenses and corresponding source distribution before public release.\n');
const browser=await chromium.launch({channel:'chromium',headless:true});
try{const page=await browser.newPage({viewport:{width:512,height:512}});await page.setContent('<style>body{margin:0}svg{width:512px;height:512px}</style>'+await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8'));await page.screenshot({path:join(runtime,'icon.png'),omitBackground:true});}finally{await browser.close();}
console.log('Ressources Mac ARM64 préparées. Compiler et vérifier sur ce Mac avant diffusion.');
