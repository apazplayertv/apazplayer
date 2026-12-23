import {readdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';

const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',timeout:30000}).trim();
if(process.platform!=='linux')throw Error('Validation requise sur Linux.');

const output=resolve('livraison/linux');
const appDir=join(output,'linux-unpacked');
const resources=join(appDir,'resources');
const backendBin=join(resources,'backend/apaz-backend');

const backend=run(backendBin,['--help']);
if(!backend.includes('--data-dir'))throw Error('Le backend ne démarre pas.');

let mpvVersion='absent';
try{mpvVersion=run('mpv',['--version']).split('\n')[0];}catch{}

const files=await readdir(output);
const artifacts=files.filter(f=>/\.(AppImage|deb)$/i.test(f));
if(!artifacts.length)throw Error('Aucun paquet AppImage ou .deb généré.');

await writeFile(join(output,'verification.json'),JSON.stringify({
 buildOS:run('uname',['-sr']),
 architecture:process.arch,
 artifacts,
 backendStarts:true,
 mpvVersion,
 playbackTested:false,
 fullscreenTested:false,
 keyringTested:false,
},null,2));

console.log('Backend Linux et paquets vérifiés :',artifacts.join(', '));
