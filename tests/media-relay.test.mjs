import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import handler,{seal,unseal,upstream,rewriteHls} from '../api/media.mjs';
process.env.MEDIA_RELAY_SECRET=randomBytes(32).toString('hex');
test('tickets encrypt provider credentials and reject modification or expiry',()=>{
 const data={url:'http://provider.example/movie/user/private-password/1.mkv',exp:Date.now()+60000};
 const token=seal(data);assert.ok(!token.includes('private-password'));assert.deepEqual(unseal(token),data);
 const changed=Buffer.from(token,'base64url');changed[15]^=1;assert.throws(()=>unseal(changed.toString('base64url')));
 assert.throws(()=>unseal(seal({...data,exp:Date.now()-1})));
});
test('HLS variants, segments and encryption keys keep the relay and resolve relative paths',()=>{
 const exp=Date.now()+60000,base='http://provider.example/private/master.m3u8';
 const result=rewriteHls('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="../key?k=secret"\nvariant/index.m3u8\nhttps://cdn.example/segment.ts',base,exp);
 assert.ok(!result.includes('provider.example'));assert.ok(!result.includes('secret'));assert.ok(!result.includes('cdn.example'));
 const tokens=[...result.matchAll(/ticket=([\w-]+)/g)].map(m=>unseal(m[1]));
 assert.deepEqual(tokens.map(x=>x.url),['http://provider.example/key?k=secret','http://provider.example/private/variant/index.m3u8','https://cdn.example/segment.ts']);assert.ok(tokens.every(x=>x.exp===exp));
});
test('private addresses and non HTTP protocols are rejected before fetching',async()=>{
 for(const url of ['http://127.0.0.1/','http://10.0.0.1/','http://169.254.169.254/','http://[::1]/','file:///etc/passwd'])await assert.rejects(()=>upstream(url));
});
test('creating a media ticket requires authentication',async()=>{
 let status,body;const response={setHeader(){},status(s){status=s;return this;},json(b){body=b;}};
 await handler({method:'POST',headers:{}},response);assert.equal(status,401);assert.ok(body.error);
});
