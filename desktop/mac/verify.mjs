import {readdir,readFile,writeFile,lstat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',timeout:30000}).trim();
if(process.platform!=='darwin')throw Error('Validation requise sur macOS.');
const output=resolve('livraison/mac');
const app=join(output,'mac-arm64/ApazPlayer.app');
const resources=join(app,'Contents/Resources');
const files=[];
async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())await walk(path);else if(entry.isFile())files.push(path);}}
await walk(resources);
const binaries=[];
for(const path of files){
 // Inspect only native resources, not the UI archive or media assets.
 if(!path.includes('/backend/')&&!path.includes('/mpv/'))continue;
 if(!(await lstat(path)).isFile())continue;
 const type=run('file',['-b',path]);if(!type.includes('Mach-O'))continue;
 if(!run('lipo',['-archs',path]).includes('arm64'))throw Error('Composant sans ARM64 : '+path);
 const dependencies=run('otool',['-L',path]);
 if(/^\s+\/(?!System\/Library\/|usr\/lib\/)/m.test(dependencies))throw Error('Dépendance non embarquée : '+path+'\n'+dependencies);
 binaries.push(path.slice(app.length+1));
}
if(!binaries.length)throw Error('Aucun composant natif vérifié.');
run('codesign',['--verify','--deep','--strict',app]);
const backend=run(join(resources,'backend/apaz-backend'),['--help']);
if(!backend.includes('--data-dir'))throw Error('Le backend ne démarre pas.');
const mpv=run(join(resources,'mpv/mpv'),['--version']);
if(!mpv.includes('mpv'))throw Error('Le lecteur ne démarre pas.');
await writeFile(join(output,'verification.json'),JSON.stringify({
 buildOS:run('sw_vers',['-productVersion']),architecture:process.arch,
 nativeComponents:binaries,backendStarts:true,mpvStarts:true,
 signature:'ad-hoc test only',notarized:false,
 playbackTested:false,fullscreenTested:false,
 minimumOSValidated:false,
 components:JSON.parse(await readFile(join(resources,'mac-components.json'),'utf8'))
},null,2));
console.log('Composants ARM64, dépendances locales et démarrage des moteurs vérifiés. Lecture réelle à tester sur Mac.');
