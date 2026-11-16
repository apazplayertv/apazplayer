import {readFile,readdir} from 'node:fs/promises';
import {parse} from 'acorn';
for(const name of (await readdir('webos/build/app')).filter(name=>name.endsWith('.js'))){
 parse(await readFile('webos/build/app/'+name,'utf8'),{ecmaVersion:2019,sourceType:'script'});
}
parse(await readFile('webos/build/service/service.js','utf8'),{ecmaVersion:2017,sourceType:'script'});
console.log('Syntaxe compatible : scripts LG sans ES2020, service sans syntaxe postérieure à Node 8.');
