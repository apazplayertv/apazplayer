'use strict';
const Service=require('webos-service'),{Vault}=require('./vault.cjs'),{Repository}=require('./repository.cjs');
const APP='fr.apaz.player',service=new Service(APP+'.service');
const bus=(uri,payload)=>new Promise((resolve,reject)=>service.call(uri,payload,message=>{const result=message.payload;if(result&&result.returnValue)resolve(result);else{const error=new Error('Stockage local webOS indisponible.');error.code='storage';reject(error);}}));
const repository=new Repository(new Vault(bus));
function trusted(message){return String(message.sender||'').split(' ')[0]===APP;}
function register(name,action){service.register(name,message=>{if(!trusted(message))return message.respond({returnValue:false,errorText:'Accès refusé.',errorCode:'auth'});Promise.resolve().then(()=>action(message.payload)).then(data=>message.respond({returnValue:true,data}),error=>message.respond({returnValue:false,errorCode:error.code||'unknown',errorText:error.code?error.message:'Action indisponible. Réessayez.'}));});}
register('request',p=>repository.call(p.path,p.method,p.body));
register('resolve',p=>repository.ready.then(()=>repository.resolve(p)));
register('image',p=>repository.ready.then(()=>repository.image(p)));
service.register('session',message=>{if(!trusted(message))return message.respond({returnValue:false,errorText:'Accès refusé.'});message.respond({returnValue:true,subscribed:message.isSubscription});},()=>{});
