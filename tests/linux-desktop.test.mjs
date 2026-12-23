import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {runtimePaths,ipcPath}=require('../desktop/platform.cjs');
const {startStorage}=require('../desktop/mac-storage.cjs');

test('Linux selects bundled backend and system mpv fallback when not bundled',()=>{
 const paths=runtimePaths('/nonexistent-apaz-runtime','linux');
 assert.equal(paths.backend,join('/nonexistent-apaz-runtime','backend','apaz-backend'));
 assert.deepEqual(paths.args,[]);
 assert.equal(paths.mpv,'mpv');
 assert.ok(ipcPath('linux','/tmp','abc').endsWith('.sock'));
});

test('storage bridge works with Linux keyring mock and fails closed when unavailable',async()=>{
 const fake={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from('lin:'+s),decryptString:b=>b.toString().slice(4)};
 const storage=await startStorage(fake,'lin-token');
 try{
  const headers={'X-Apaz-Desktop':'lin-token'};
  const enc=await fetch(storage.url+'/encrypt',{method:'POST',headers,body:'{"source":"Chaîne HD"}'});
  assert.equal(enc.status,200);
  const dec=await fetch(storage.url+'/decrypt',{method:'POST',headers,body:await enc.arrayBuffer()});
  assert.equal(await dec.text(),'{"source":"Chaîne HD"}');
 }finally{storage.close();}
 await assert.rejects(startStorage({isEncryptionAvailable:()=>false},'token'),/trousseau/);
});
