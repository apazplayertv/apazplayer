import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';

export const config = { maxDuration: 300 };
const key = () => {
  if (!process.env.MEDIA_RELAY_SECRET) throw Error('Le relais vidéo n’est pas configuré.');
  return createHash('sha256').update(process.env.MEDIA_RELAY_SECRET).digest();
};
export function seal(data) {
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);
  return Buffer.concat([iv,cipher.update(JSON.stringify(data)),cipher.final(),cipher.getAuthTag()]).toString('base64url');
}
export function unseal(ticket) {
  const data=Buffer.from(ticket||'','base64url');
  if(data.length<29||data.length>24000)throw Error('Lien vidéo invalide.');
  const decipher=createDecipheriv('aes-256-gcm',key(),data.subarray(0,12));decipher.setAuthTag(data.subarray(-16));
  const result=JSON.parse(Buffer.concat([decipher.update(data.subarray(12,-16)),decipher.final()]).toString());
  if(!result.exp||result.exp<Date.now())throw Error('Lien vidéo expiré. Relance le contenu.');
  return result;
}
function publicIp(ip) {
  if(isIP(ip)===6){const v=ip.toLowerCase();return !v.includes('.')&&!v.startsWith('::')&&!v.startsWith('fc')&&!v.startsWith('fd')&&!v.startsWith('fe')&&v!=='::1';}
  const [a,b]=ip.split('.').map(Number);
  return isIP(ip)===4&&a!==0&&a!==10&&a!==127&&a<224&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&b===168)&&!(a===100&&b>=64&&b<=127);
}
export async function upstream(raw,headers={},redirects=0) {
  const url=new URL(raw),host=url.hostname.replace(/^\[|\]$/g,'');
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||redirects>5)throw Error('Adresse vidéo refusée.');
  const addresses=await lookup(host,{all:true});
  if(!addresses.length||addresses.some(x=>!publicIp(x.address)))throw Error('Adresse vidéo privée refusée.');
  const address=addresses[0];
  const response=await new Promise((resolve,reject)=>{
    const request=(url.protocol==='https:'?https:http).request(url,{headers:{'User-Agent':'ApazPlayer/0.6','Accept-Encoding':'identity',...headers},lookup:(_host,opts,cb)=>opts.all?cb(null,[address]):cb(null,address.address,address.family)},resolve);
    request.setTimeout(25000,()=>request.destroy(Error('Le fournisseur ne répond pas.')));request.on('error',reject);request.end();
  });
  if(response.statusCode>=300&&response.statusCode<400&&response.headers.location){response.resume();return upstream(new URL(response.headers.location,url).href,headers,redirects+1);}
  return {response,url};
}
const relayUrl=(url,exp)=>'/api/media?ticket='+encodeURIComponent(seal({url,exp}));
export function rewriteHls(text,url,exp){
  if(!text.trimStart().startsWith('#EXTM3U'))throw Error('Playlist HLS invalide.');
  return text.split(/\r?\n/).map(line=>line.startsWith('#')?line.replace(/URI="([^"]+)"/g,(_,uri)=>'URI="'+relayUrl(new URL(uri,url).href,exp)+'"'):line.trim()?relayUrl(new URL(line.trim(),url).href,exp):line).join('\n');
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');
  try {
    if(req.method==='POST'){
      const bearer=req.headers.authorization||'';
      if(!bearer.startsWith('Bearer '))return res.status(401).json({error:'Connexion requise.'});
      const body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
      const result=await fetch(process.env.SUPABASE_URL+'/functions/v1/iptv-api',{method:'POST',headers:{Authorization:bearer,apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({path:'/api/playback/resolve',method:'POST',body:{source:body.source,id:body.id,episode:body.episode}}),signal:AbortSignal.timeout(45000)});
      const media=await result.json();
      if(!result.ok)return res.status(result.status).json({error:media.error||'Lecture refusée.'});
      const ext=new URL(media.url).pathname.split('.').pop().toLowerCase();
      return res.json({url:relayUrl(media.url,Date.now()+6*3600000),directUrl:media.url.startsWith('https:')?media.url:null,format:ext,item:media.item});
    }
    if(!['GET','HEAD'].includes(req.method))return res.status(405).end();
    const ticket=unseal(req.query.ticket),headers={};
    if(req.headers.range){if(!/^bytes=\d+-\d*$/.test(req.headers.range))return res.status(416).end();headers.Range=req.headers.range;}
    const {response,url}=await upstream(ticket.url,headers);
    req.on('aborted',()=>response.destroy());res.on('close',()=>response.destroy());
    if(![200,206].includes(response.statusCode)){response.resume();return res.status(response.statusCode===416?416:502).json({error:'Le fournisseur refuse ce flux vidéo (HTTP '+response.statusCode+').',providerStatus:response.statusCode});}
    const type=String(response.headers['content-type']||'');
    if(/\.m3u8(?:$|[?#])/i.test(url.href)||/mpegurl/i.test(type)){
      let text='';for await(const chunk of response){text+=chunk.toString();if(text.length>2*1024*1024)throw Error('Playlist vidéo trop volumineuse.');}
      if(!text.trimStart().startsWith('#EXTM3U'))throw Error('Le fournisseur ne renvoie pas une playlist vidéo HLS.');
      text=rewriteHls(text,url,ticket.exp);
      res.setHeader('Content-Type','application/vnd.apple.mpegurl');return res.send(text);
    }
    for(const name of ['content-type','content-length','content-range','accept-ranges'])if(response.headers[name])res.setHeader(name,response.headers[name]);
    if(!/^(video\/|audio\/|application\/octet-stream|binary\/octet-stream)/i.test(type))res.setHeader('Content-Type','application/octet-stream');
    res.statusCode=response.statusCode;
    if(req.method==='HEAD'){response.destroy();return res.end();}
    response.on('error',()=>res.destroy());response.pipe(res);
  } catch {
    if(res.headersSent)return res.destroy();
    return res.status(502).json({error:'Le relais vidéo ne peut pas ouvrir ce flux. Relance la lecture ou vérifie la disponibilité du fournisseur.'});
  }
}
