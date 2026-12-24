import {cp,mkdir,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {transform} from 'esbuild';
import {chromium} from '@playwright/test';

const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const runtime=join(project,'desktop/runtime');
const tools=join(project,'.tooling/linux');

function run(command,args){return execFileSync(command,args,{cwd:project,stdio:'inherit'});}
function output(command,args){return execFileSync(command,args,{cwd:project,encoding:'utf8'}).trim();}

if(process.platform!=='linux'||process.arch!=='x64'){
 throw Error('Construire sur Linux x86_64 (ex. Ubuntu 22.04/24.04 x64).');
}

const python=process.env.PYTHON||'python3';
console.log('Python:',output(python,['--version']));

await mkdir(tools,{recursive:true});
run(python,['-m','venv',join(tools,'venv')]);
const vpython=join(tools,'venv/bin/python');
run(vpython,['-m','pip','install','--upgrade','pip']);
run(vpython,['-m','pip','install','pyinstaller==6.16.0','certifi==2025.10.5']);

if(runtime!==resolve(project,'desktop/runtime'))throw Error('Invalid output path');
await rm(runtime,{recursive:true,force:true});
await mkdir(runtime,{recursive:true});

run(vpython,[
 '-m','PyInstaller','--noconfirm','--clean','--onedir',
 '--name','apaz-backend',
 '--distpath',join(tools,'dist'),
 '--workpath',join(tools,'work'),
 '--specpath',tools,
 '--add-data',join(project,'design')+':design',
 '--hidden-import','certifi',
 '--collect-data','certifi',
 join(project,'server.py')
]);

await cp(join(tools,'dist/apaz-backend'),join(runtime,'backend'),{recursive:true});

const design=join(runtime,'backend/_internal/design');
let html=await readFile(join(design,'index.html'),'utf8');
html=html
 .replace('  <script src="vendor/hls.min.js"></script>','  <script src="i18n.js"></script>')
 .replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER LINUX · VOS CONTENUS');
await writeFile(join(design,'index.html'),html);

await cp(join(project,'desktop/native-player.js'),join(design,'player.js'));
await cp(join(project,'desktop/i18n.js'),join(design,'i18n.js'));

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
await cp(join(project,'desktop/player-menu.lua'),join(runtime,'player-menu.lua'));
await cp(join(project,'desktop/apaz-osc.lua'),join(runtime,'apaz-osc.lua'));
await writeFile(join(runtime,'input.conf'),'ESC set fullscreen no\nF11 cycle fullscreen\nf cycle fullscreen\nq quit\nCLOSE_WIN quit\n');
await cp(join(project,'desktop/licenses'),join(runtime,'licenses'),{recursive:true});
await writeFile(
 join(runtime,'THIRD-PARTY-NOTICES.txt'),
 'ApazPlayer Linux\n'
 +'Electron: MIT, https://github.com/electron/electron\n'
 +'Python: PSF, https://www.python.org\n'
 +'MPV: GPL v2 or later, https://github.com/mpv-player/mpv (system package dependency on Linux)\n'
 +'FFmpeg and dependencies retain their respective licenses.\n'
);

const browser=await chromium.launch({channel:'chromium',headless:true});
try{
 const page=await browser.newPage({viewport:{width:512,height:512}});
 await page.setContent('<style>body{margin:0}svg{width:512px;height:512px}</style>'+await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8'));
 await page.screenshot({path:join(runtime,'icon.png'),omitBackground:true});
}finally{
 await browser.close();
}

console.log('Ressources Linux x64 préparées dans desktop/runtime.');
