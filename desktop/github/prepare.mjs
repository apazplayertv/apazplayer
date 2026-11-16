import {cp,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,join,relative} from 'node:path';
const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const destination=join(project,'livraison/mac/ApazPlayer-Mac-Sources');
async function copy(file,to=file){await mkdir(resolve(destination,to,'..'),{recursive:true});await cp(join(project,file),join(destination,to));}
for(const file of ['desktop/README.md','desktop/prepare.mjs','desktop/electron-builder.yml','desktop/tools.lock.json','.github/workflows/mac-test-build.yml'])await copy(file);
await copy('desktop/github/README.md','README.md');
await cp(join(project,'tests'),join(destination,'tests'),{recursive:true,filter:path=>!path.split(/[\\/]/).includes('__pycache__')});
await cp(join(project,'android'),join(destination,'android'),{recursive:true,filter:path=>{
 const parts=relative(join(project,'android'),path).split(/[\\/]/);
 if(parts.some(p=>['.git','.signing','.gradle','build','__pycache__'].includes(p)))return false;
 if(parts[0]==='play-store'&&parts[1]==='site')return false;
 if(parts.at(-1)==='local.properties'||/\.(jks|keystore|p12|log|pyc)$/.test(path))return false;
 if(parts.join('/').includes('app/src/main/assets/web'))return false;
 return true;
}});
await copy('livraison/ps5/0.3.1/LIRE-MOI.txt','docs/ps5/INSTALLATION.txt');
await copy('livraison/ps5/0.3.1/VERIFICATION.json','docs/ps5/VERIFICATION.json');
for(const file of ['LICENSE','THIRD_PARTY_NOTICES.md']){
 await mkdir(join(destination,'docs/ps5'),{recursive:true});await cp(resolve(project,'../ApazPlayer-PS5',file),join(destination,'docs/ps5',file));
}
await writeFile(join(destination,'.gitignore'),'node_modules/\n.tooling/\n.local/\ndesktop/runtime/\nlivraison/\n__pycache__/\n*.log\n.env*\n.DS_Store\nandroid/.gradle/\nandroid/.signing/\nandroid/build/\nandroid/app/build/\nandroid/local.properties\nandroid/app/src/main/assets/web/\nandroid/play-store/site/\ndesign/*.png\ndesign/*.jpg\ndesign/assets/apaz-brand-preview.png\n');
console.log('Sources Windows/Android et documentation PS5 préparées dans '+destination);
