import {cp,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const destination=join(project,'livraison/mac/ApazPlayer-Mac-Sources');
await mkdir(destination,{recursive:true});
// Explicit allowlist: never copy .local, signing material or developer runtime.
for(const file of ['package.json','package-lock.json','server.py','catalogues.py','playback.py','guide.py','mobile_access.py','licensing.py',
 'desktop/main.cjs','desktop/preload.cjs','desktop/platform.cjs','desktop/mac-storage.cjs','desktop/native-player.js','desktop/i18n.js','desktop/player-menu.lua','desktop/apaz-osc.lua',
 'desktop/mac/prepare.mjs','desktop/mac/verify.mjs','desktop/mac/electron-builder.yml','desktop/mac/README.md','tests/mac-desktop.test.mjs',
 '.github/workflows/mac-test-build.yml']){
 await mkdir(resolve(destination,file,'..'),{recursive:true});await cp(join(project,file),join(destination,file));
}
for(const directory of ['design','desktop/licenses'])await cp(join(project,directory),join(destination,directory),{recursive:true,filter:path=>!(/\.(png|jpe?g)$/i.test(path)&&!path.includes('assets'))});
await cp(join(project,'desktop/mac/README.md'),join(destination,'LIRE-EN-PREMIER.md'));
await writeFile(join(destination,'.gitignore'),'node_modules/\n.tooling/\n.local/\ndesktop/runtime/\nlivraison/\n__pycache__/\n*.log\n.env*\n.DS_Store\n');
await writeFile(join(destination,'Construire-sur-Mac.command'),'#!/bin/bash\nset -euo pipefail\ncd "$(dirname "$0")"\nif [ "$(uname -s)" != Darwin ] || [ "$(uname -m)" != arm64 ]; then echo "Un Mac Apple Silicon est requis."; exit 1; fi\nnpm ci\nnpx playwright install chromium\nnpm run test:mac\nnpm run mac:build\n',{mode:0o755});
console.log(destination);
