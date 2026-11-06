import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {transform} from 'esbuild';

const source=await readFile(new URL('../supabase/functions/admin-api/index.ts',import.meta.url),'utf8');
const compiled=await transform(source.replace(/^import .*?;\r?\n/,'const createClient=mockClient;\n'),{loader:'ts',format:'esm',target:'es2022'});
async function call(body,{user=null,valid=false,origin='https://apazplayer.vercel.app'}={}){
 let handler,mutations=0;
 const context={Request,Response,atob,Date,Set,JSON,Number,String,Error,
  mockClient:()=>({auth:{getUser:async()=>({data:{user},error:null}),admin:{updateUserById:async()=>{mutations++;throw Error('Unexpected mutation');},createUser:async()=>{mutations++;throw Error('Unexpected mutation');}}},
   rpc:async(name)=>({data:name==='admin_session_valid'?valid:null,error:null}),
   from:()=>{mutations++;throw Error('Unexpected table access');}}),
  Deno:{env:{get:name=>name==='SUPABASE_SECRET_KEYS'?'{}':'test'},serve:fn=>{handler=fn;}}
 };
 vm.runInNewContext(compiled.code,context);
 const token='header.'+btoa(JSON.stringify({session_id:'test-session'}))+'.signature';
 const response=await handler(new Request('https://example.test',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {status:response.status,body:await response.json(),mutations};
}
const admin={id:'11111111-1111-4111-8111-111111111111',email_confirmed_at:'2026-11-06'};
test('anonymous requests cannot read overview',async()=>{const r=await call({action:'overview'});assert.equal(r.status,401);assert.equal(r.mutations,0);});
test('ordinary users cannot invoke admin actions',async()=>{const r=await call({action:'create',email:'test@example.test'},{user:admin});assert.equal(r.status,403);assert.equal(r.mutations,0);});
test('unconfirmed users cannot access admin',async()=>{const r=await call({action:'overview'},{user:{id:admin.id},valid:true});assert.equal(r.status,401);});
test('foreign origins are rejected before accessing data',async()=>{const r=await call({action:'overview'},{user:admin,valid:true,origin:'https://evil.example'});assert.equal(r.status,403);assert.equal(r.mutations,0);});
test('administrator cannot suspend own account',async()=>{const r=await call({action:'suspend',id:admin.id},{user:admin,valid:true});assert.equal(r.status,400);assert.equal(r.mutations,0);});
test('invalid creation does not write data',async()=>{const r=await call({action:'create',email:'invalid',username:'x',password:'123'},{user:admin,valid:true});assert.equal(r.status,400);assert.equal(r.mutations,0);});
test('unknown actions fail closed',async()=>{const r=await call({action:'grant-admin'},{user:admin,valid:true});assert.equal(r.status,404);assert.equal(r.mutations,0);});
