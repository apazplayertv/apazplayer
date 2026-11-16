import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {runtimePaths,ipcPath}=require('../desktop/platform.cjs');
const {startStorage}=require('../desktop/mac-storage.cjs');
test('Mac and Windows select their native backend and MPV transports',()=>{
 assert.equal(runtimePaths('/runtime','darwin').mpv,join('/runtime','mpv/mpv'));
 assert.deepEqual(runtimePaths('/runtime','darwin').args,[]);
 assert.ok(runtimePaths('/runtime','win32').backend.endsWith('python.exe'));
 assert.equal(ipcPath('win32','unused','abc'),'\\\\.\\pipe\\apaz-player-abc');
 assert.ok(ipcPath('darwin','/tmp','abc').endsWith('.sock'));
});
test('storage capability rejects unauthorized requests and preserves UTF-8 roundtrip',async()=>{
 // Transport test only: real Keychain encryption must be exercised on macOS.
 const fake={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from('sealed:'+s),decryptString:b=>b.toString().slice(7)};
 const storage=await startStorage(fake,'test-token');
 try{
  assert.equal((await fetch(storage.url+'/encrypt',{method:'POST',body:'secret'})).status,403);
  const headers={'X-Apaz-Desktop':'test-token'};
  assert.equal((await fetch(storage.url+'/other',{method:'POST',headers})).status,403);
  const encrypted=await fetch(storage.url+'/encrypt',{method:'POST',headers,body:'{"source":"Télé cinéma"}'});
  const ciphertext=await encrypted.arrayBuffer();
  const decrypted=await fetch(storage.url+'/decrypt',{method:'POST',headers,body:ciphertext});
  assert.equal(await decrypted.text(),'{"source":"Télé cinéma"}');
 }finally{storage.close();}
});
test('storage fails closed when Keychain is unavailable',async()=>{
 await assert.rejects(startStorage({isEncryptionAvailable:()=>false},'token'),/trousseau/);
});
