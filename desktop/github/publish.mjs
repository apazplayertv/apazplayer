import {execFileSync} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const repo='ApazStudio/apazplayer',tag='livraisons-2026-11-11';
const directory=join(project,'livraison/github-2026-11-11');
const entries=[
 ['livraison/windows/ApazPlayer-Setup-0.8.0-Windows-x64.exe'],
 ['livraison/ApazPlayer-Android-TV-0.4.0-test.apk'],
 ['livraison/android-play/ApazPlayer-Android-0.5.0-Play.aab'],
 ['livraison/ps5/0.3.1/ApazPlayer-PS5-0.3.1-test.zip'],
 ['livraison/ps5/0.3.1/ApazPlayer-PS5-0.3.1-sources.zip'],
 ['livraison/LIRE-MOI-Android-TV-0.4.0.txt'],
 ['livraison/ps5/0.3.1/LIRE-MOI.txt','INSTALLATION-PS5-0.3.1.txt'],
 ['livraison/ps5/0.3.1/VERIFICATION.json','VERIFICATION-PS5-0.3.1.json']
];
async function hash(path){const h=createHash('sha256');for await(const chunk of createReadStream(path))h.update(chunk);return h.digest('hex');}
await mkdir(directory,{recursive:true});
const assets=[];
for(const [relative,name] of entries){const path=join(project,relative);assets.push({path,name:name||relative.split('/').at(-1),size:(await stat(path)).size,sha256:await hash(path)});}
const expected={
 'ApazPlayer-Setup-0.8.0-Windows-x64.exe':'ee169f1bd9d375bf2ee398741e4da88176231904780c26d13428bd47276f4835',
 'ApazPlayer-Android-TV-0.4.0-test.apk':'f8f5c891db2ca4b0105b8a7fc6337ecb3cc390882112b968a8f4b17c58c00d00',
 'ApazPlayer-PS5-0.3.1-test.zip':'7be17cef343826f353efb89e6ac7f84abe44a1db978500d9e4a6fcfab6503eae',
 'ApazPlayer-PS5-0.3.1-sources.zip':'28305dd594f19c0221fb76dc712b91c6ab0d09e6a335caf45b63135e6103677a'
};
for(const asset of assets)if(expected[asset.name]&&expected[asset.name]!==asset.sha256)throw Error('Empreinte différente de la livraison initiale : '+asset.name);
const sums=join(directory,'SHA256SUMS.txt');
await writeFile(sums,assets.map(a=>a.sha256+'  '+a.name).join('\n')+'\n');
assets.push({path:sums,name:'SHA256SUMS.txt',size:(await stat(sums)).size,sha256:await hash(sums)});
await writeFile(join(directory,'manifest.json'),JSON.stringify(assets.map(({path,...a})=>a),null,2));
if(process.argv[2]==='prepare'){console.log(JSON.stringify(assets.map(({name,size,sha256})=>({name,size,sha256})),null,2));process.exit(0);}
const credentials=execFileSync('git',['-c','credential.interactive=false','credential','fill'],{input:'protocol=https\nhost=github.com\nusername=ApazStudio\n\n',encoding:'utf8',stdio:['pipe','pipe','pipe']});
const token=credentials.split(/\r?\n/).find(line=>line.startsWith('password='))?.slice(9);if(!token)throw Error('Connexion ApazStudio requise.');
const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
async function api(path,method='GET',body){const response=await fetch('https://api.github.com/repos/'+repo+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});if(response.status===404&&method==='GET')return null;if(!response.ok)throw Error('GitHub HTTP '+response.status+' '+path);return response.json();}
const repository=await api('');if(!repository?.private)throw Error('Le dépôt doit rester privé.');
let release=await api('/releases/tags/'+tag);
const body=`# Livraisons ApazPlayer — 11 novembre 2026\n\n- Windows : installateur 0.8.0 x64.\n- Android / Android TV : APK 0.4.0-test, Android 8 minimum.\n- Android Play : AAB signé 0.5.0 pour préparation Play Store, pas une installation directe. Signature distincte du canal APK de test.\n- PS5 : paquet homebrew 0.3.1-test (PPSA88127) et sources correspondantes GPL-3.0-or-later.\n\nVersions déjà compilées : aucun nouveau build n'est annoncé ici. Les vérifications et limites matérielles sont documentées dans les guides joints et le README. Aucun compte fournisseur ni clé de signature n'est inclus.\n\nLe portage Mac reste en préparation : aucun DMG disponible dans cette livraison. Les sommes SHA-256 sont dans SHA256SUMS.txt.\n\nDépôt privé : téléchargement réservé aux comptes autorisés.\n`;
if(!release)release=await api('/releases','POST',{tag_name:tag,target_commitish:'main',name:'ApazPlayer — Windows, Android / Android TV et PS5',body,draft:true,prerelease:true});
if(!release.draft)throw Error('La release existe déjà et est publiée ; aucune modification automatique.');
for(const asset of assets){
 const existing=(await api('/releases/'+release.id+'/assets?per_page=100')).find(a=>a.name===asset.name);
 if(existing){if(existing.size!==asset.size||(existing.digest&&existing.digest!=='sha256:'+asset.sha256))throw Error('Asset existant différent : '+asset.name);console.log('Déjà présent : '+asset.name);continue;}
 const url=release.upload_url.replace(/\{.*$/,'')+'?name='+encodeURIComponent(asset.name);
 const response=await fetch(url,{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream','Content-Length':String(asset.size)},body:createReadStream(asset.path),duplex:'half'});
 if(!response.ok)throw Error('Upload HTTP '+response.status+' : '+asset.name);
 const uploaded=await response.json();if(uploaded.size!==asset.size||(uploaded.digest&&uploaded.digest!=='sha256:'+asset.sha256))throw Error('Upload non vérifié : '+asset.name);
 console.log('Envoyé : '+asset.name);
}
const remote=await api('/releases/'+release.id+'/assets?per_page=100');
for(const asset of assets)if(!remote.some(a=>a.name===asset.name&&a.size===asset.size&&a.state==='uploaded'))throw Error('Fichier manquant : '+asset.name);
const published=await api('/releases/'+release.id,'PATCH',{draft:false,prerelease:true,body});
await writeFile(join(directory,'published.json'),JSON.stringify({url:published.html_url,tag,assets:remote.map(a=>({name:a.name,size:a.size,digest:a.digest,url:a.browser_download_url}))},null,2));
console.log('Livraison publiée : '+published.html_url);
