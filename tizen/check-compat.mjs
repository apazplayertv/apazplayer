import {readFile,readdir} from 'node:fs/promises';
import {parse} from 'acorn';

const appDir='tizen/build/app';
const jsFiles=(await readdir(appDir)).filter(name=>name.endsWith('.js'));
if(!jsFiles.length)throw new Error('Aucun script JS trouvé dans '+appDir);
for(const name of jsFiles){
 parse(await readFile(appDir+'/'+name,'utf8'),{ecmaVersion:2019,sourceType:'script'});
}

const config=await readFile(appDir+'/config.xml','utf8');
const required=[
 'id="frApazPlay.ApazPlayer"',
 'package="frApazPlay"',
 '<tizen:profile name="tv-samsung"/>',
 '<access origin="*" subdomains="true"/>',
 'http://tizen.org/privilege/internet',
 'http://tizen.org/privilege/tv.inputdevice',
 '<icon src="icon.png"/>'
];
for(const token of required){
 if(!config.includes(token))throw new Error('config.xml incomplet : manque '+token);
}

console.log('Syntaxe compatible : '+jsFiles.length+' scripts Tizen sans ES2019+ (Chromium 69+) et config.xml valide.');
