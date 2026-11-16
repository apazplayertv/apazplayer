import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{Repository}=require('../webos/service/repository.cjs');
test('the public Luna service rejects foreign callers and ignores sender values inside payloads',async()=>{
 const handlers=new Map(),called=[];
 class Service{constructor(){}register(name,handler){handlers.set(name,handler);}call(){}}
 class Vault{constructor(){}}
 class Repo{constructor(){this.ready=Promise.resolve();}async call(...args){called.push(args);return {sources:[]};}}
 const code=await readFile('webos/service/service.cjs','utf8');
 vm.runInNewContext(code,{require:name=>name==='webos-service'?Service:name==='./vault.cjs'?{Vault}:{Repository:Repo},Promise,console});
 let answer;
 const foreign={sender:'other.app',payload:{sender:'fr.apaz.player',path:'/api/sources',method:'GET'},respond:result=>answer=result};
 handlers.get('request')(foreign);assert.equal(answer.returnValue,false);assert.equal(called.length,0);
 handlers.get('request')({...foreign,sender:'fr.apaz.player'});await new Promise(setImmediate);assert.equal(answer.returnValue,true);assert.equal(called.length,1);
 handlers.get('session')(foreign);assert.equal(answer.returnValue,false);
});
test('a failed persistence write does not remove an existing source',async()=>{
 const source={id:'a'.repeat(32),name:'Local',type:'m3u',credentials:{url:'http://example.test/list.m3u'}};
 const repo=new Repository({load:async()=>[source],save:async()=>{const e=new Error('Storage full');e.code='storage';throw e;}});
 await assert.rejects(repo.call('/api/sources/'+source.id+'/remove','POST',{}),{code:'storage'});
 assert.equal((await repo.call('/api/sources','GET')).sources.length,1);
});
