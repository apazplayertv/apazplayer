'use strict';
const http=require('http'),https=require('https'),zlib=require('zlib'),URL=require('url').URL;
function fault(code,message){const error=new Error(message);error.code=code;return error;}
function address(value){
 let url;try{if(typeof value!=='string'||value.length>16384||/[\x00-\x20]/.test(value))throw Error();url=new URL(value);if(!/^https?:$/.test(url.protocol)||!url.hostname||url.username||url.password)throw Error();}catch(e){throw fault('address','Indiquez une adresse HTTP ou HTTPS valide.');}
 url.hash='';return url;
}
function download(value,limit,redirects){
 return new Promise((resolve,reject)=>{
  let url;try{url=address(value);}catch(e){reject(e);return;}
  let done=false,request,response,stream;
  const timer=setTimeout(()=>finish(fault('timeout','Le fournisseur met trop de temps à répondre.')),60000);
  function finish(error,data){if(done)return;done=true;clearTimeout(timer);if(error){if(stream)stream.destroy();if(response)response.destroy();if(request)request.destroy();reject(error);}else resolve(data);}
  request=(url.protocol==='https:'?https:http).get({protocol:url.protocol,hostname:url.hostname.replace(/^\[|\]$/g,''),port:url.port||undefined,path:url.pathname+url.search,headers:{'User-Agent':'ApazPlayer/0.1 webOS','Accept-Encoding':'gzip'}},reply=>{
   response=reply;
   if(reply.statusCode>=300&&reply.statusCode<400){reply.resume();if((redirects||0)>=5||!reply.headers.location)return finish(fault('redirect','Trop de redirections.'));let next;try{next=address(new URL(reply.headers.location,url).href).href;}catch(e){return finish(e);}download(next,limit,(redirects||0)+1).then(data=>finish(null,data),finish);return;}
   if(reply.statusCode<200||reply.statusCode>=300){reply.resume();return finish(fault(String(reply.statusCode),'Le fournisseur refuse cette requête (HTTP '+reply.statusCode+').'));}
   stream=reply.headers['content-encoding']==='gzip'?reply.pipe(zlib.createGunzip()):reply;
   const chunks=[];let size=0;
   stream.on('data',chunk=>{size+=chunk.length;if(size>limit)return finish(fault('too_large','Cette réponse fournisseur dépasse la taille autorisée.'));chunks.push(chunk);});
   stream.on('end',()=>finish(null,{bytes:Buffer.concat(chunks),url:url.href}));
   stream.on('error',()=>finish(fault('network','La réponse du fournisseur est interrompue.')));
   reply.on('aborted',()=>finish(fault('network','Connexion interrompue.')));
  });
  request.setTimeout(20000,()=>finish(fault('timeout','Le fournisseur ne répond plus.')));
  request.on('error',()=>finish(fault('network','Connexion au fournisseur impossible.')));
 });
}
class Network{
 constructor(){this.active=0;this.queue=[];}
 async get(url,limit){if(this.active>=2)await new Promise(resolve=>this.queue.push(resolve));this.active++;try{return await download(url,limit||32*1024*1024);}finally{this.active--;const next=this.queue.shift();if(next)next();}}
 async json(url){const result=await this.get(url);try{return JSON.parse(result.bytes.toString('utf8'));}catch(e){throw fault('catalogue','Le fournisseur renvoie un catalogue invalide.');}}
}
module.exports={Network,address,fault};
