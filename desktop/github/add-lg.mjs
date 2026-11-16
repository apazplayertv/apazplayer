import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,writeFile,cp,mkdir,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const staging=join(project,'livraison/mac/ApazPlayer-Mac-Sources');
await cp(join(project,'desktop/github/README.md'),join(staging,'README.md'));
await cp(join(project,'webos'),join(staging,'webos'),{recursive:true,filter:p=>!p.split(/[\\/]/).some(s=>['build','.git','node_modules','.local'].includes(s))});
const install=join(staging,'webos/install.ps1');
await writeFile(install,(await readFile(install,'utf8')).replace("[string]$TvAddress='192.168.1.80'","[Parameter(Mandatory=$true)][string]$TvAddress"));
const guide=join(staging,'webos/README.md');
await writeFile(guide,(await readFile(guide,'utf8')).replace('`192.168.1.80:9922`','`ADRESSE_IP_TV:9922`').replace('`.\\webos\\install.ps1`','`.\\webos\\install.ps1 -TvAddress ADRESSE_IP_TV`'));
const directory=join(project,'livraison/github-2026-11-11');await mkdir(directory,{recursive:true});
const file=join(project,'livraison/lg/fr.apaz.player_0.1.0_all.ipk');
const bytes=await readFile(file);const digest=createHash('sha256').update(bytes).digest('hex');
if(digest!=='f419791dbdec9c3ec7ba273f820bbc1b296cb1f9f380c1d8090c117df89f0128')throw Error('Paquet LG différent de la livraison initiale.');
const sums=join(directory,'SHA256-LG-0.1.0.txt');await writeFile(sums,digest+'  fr.apaz.player_0.1.0_all.ipk\n');
const assets=[{name:'fr.apaz.player_0.1.0_all.ipk',bytes},{name:'INSTALLATION-LG-webOS-0.1.0.txt',bytes:await readFile(join(project,'desktop/github/INSTALLATION-LG-webOS-0.1.0.txt'))},{name:'SHA256-LG-0.1.0.txt',bytes:await readFile(sums)}];
if(process.argv[2]!=='publish'){console.log('Sources LG préparées ; IPK vérifié : '+digest);process.exit(0);}
const credentials=execFileSync('git',['-c','credential.interactive=false','credential','fill'],{input:'protocol=https\nhost=github.com\nusername=ApazStudio\n\n',encoding:'utf8',stdio:['pipe','pipe','pipe']});
const token=credentials.split(/\r?\n/).find(s=>s.startsWith('password='))?.slice(9);if(!token)throw Error('Connexion ApazStudio requise.');
const base='https://api.github.com/repos/ApazStudio/apazplayer';
const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
async function api(path,method='GET',body){const r=await fetch(base+path,{method,headers:{...headers,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});if(!r.ok)throw Error('GitHub HTTP '+r.status);return r.json();}
if(!(await api('')).private)throw Error('Le dépôt doit rester privé.');
const release=await api('/releases/tags/livraisons-2026-11-11');
for(const a of assets){
 const expected=createHash('sha256').update(a.bytes).digest('hex');
 const existing=(await api('/releases/'+release.id+'/assets?per_page=100')).find(x=>x.name===a.name);
 if(existing){if(existing.size!==a.bytes.length||(existing.digest&&existing.digest!=='sha256:'+expected))throw Error('Asset différent : '+a.name);continue;}
 const response=await fetch(release.upload_url.replace(/\{.*$/,'')+'?name='+encodeURIComponent(a.name),{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:a.bytes});
 if(!response.ok)throw Error('Upload HTTP '+response.status);
 const uploaded=await response.json();if(uploaded.size!==a.bytes.length||(uploaded.digest&&uploaded.digest!=='sha256:'+expected))throw Error('Upload non vérifié');
 console.log('Envoyé : '+a.name);
}
const addition='\n\n### LG webOS 0.1.0 — expérimental\nPaquet IPK ciblant la LG C1/webOS 6. Installation via Developer Mode uniquement. Installation et lecture sur TV réelle non validées. Guide et empreinte SHA-256 LG joints. Sources disponibles dans webos/.\n';
const updated=await api('/releases/'+release.id,'PATCH',{name:'ApazPlayer — Windows, Android / Android TV, PS5 et LG webOS',body:release.body.includes('### LG webOS 0.1.0')?release.body:release.body+addition});
const remote=await api('/releases/'+release.id+'/assets?per_page=100');
for(const a of assets)if(!remote.some(x=>x.name===a.name&&x.size===a.bytes.length&&x.state==='uploaded'))throw Error('Fichier absent : '+a.name);
console.log('Version LG ajoutée et vérifiée : '+updated.html_url);
