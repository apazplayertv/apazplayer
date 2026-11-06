import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const source=join(root,'design');
const output=join(root,'dist');
const files=[
  'admin.html','admin.css','admin.js',
  'browse.css','categories.js','index.html','styles.css','sources.css','library.css','player.css','cinema.css','brand.css','mobile.css','navigation-motion.css',
  'app.js','sources.js','library.js','experience.js','player.js','navigation-motion.js',
  'assets/apaz-bird.svg','vendor/hls.min.js','vendor/hls.LICENSE','vendor/VERSIONS.txt'
];

await rm(output,{recursive:true,force:true});
for(const name of files){
  const target=join(output,name);
  await mkdir(dirname(target),{recursive:true});
  await cp(join(source,name),target);
}
let html=await readFile(join(output,'index.html'),'utf8');
html=html.replace('MAQUETTE INTERACTIVE · CONTENUS FICTIFS','APAZPLAYER · SERVICE EN LIGNE');
await writeFile(join(output,'index.html'),html);
const publicConfig={
  url:process.env.SUPABASE_URL||'',
  publishableKey:process.env.SUPABASE_PUBLISHABLE_KEY||''
};
await writeFile(join(output,'cloud-config.js'),`window.ApazCloudConfig=${JSON.stringify(publicConfig).replaceAll('<','\\u003c')};\n`);
await build({entryPoints:[join(root,'web/cloud-entry.js')],bundle:true,minify:true,format:'iife',platform:'browser',target:['es2020'],outfile:join(output,'cloud.js')});
await build({entryPoints:[join(root,'web/device-player.js')],bundle:true,minify:true,format:'iife',platform:'browser',target:['es2022'],outfile:join(output,'device-player.js')});
html=await readFile(join(output,'index.html'),'utf8');
html=html.replace('  <script src="vendor/hls.min.js"></script>','  <script src="cloud-config.js"></script>\n  <script src="cloud.js"></script>\n  <script src="device-player.js"></script>\n  <script src="vendor/hls.min.js"></script>');
await writeFile(join(output,'index.html'),html);
console.log(`Build web prêt : ${files.length} fichiers publics, aucun secret local copié.`);
