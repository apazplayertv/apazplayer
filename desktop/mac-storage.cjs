const http=require('node:http');
const {timingSafeEqual}=require('node:crypto');
// Only the private Python service receives the capability token. No renderer route.
async function startStorage(safeStorage,token){
 if(!safeStorage.isEncryptionAvailable())throw Error('Le trousseau système est indisponible.');
 const server=http.createServer(async(req,res)=>{
  const supplied=Buffer.from(String(req.headers['x-apaz-desktop']||'')),expected=Buffer.from(token);
  if(req.method!=='POST'||!['/encrypt','/decrypt'].includes(req.url)||supplied.length!==expected.length||!timingSafeEqual(supplied,expected)){res.writeHead(403);res.end();return;}
  try{
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>256*1024*1024)throw Error('Too large');chunks.push(chunk);}
   const input=Buffer.concat(chunks);
   const output=req.url==='/encrypt'?safeStorage.encryptString(input.toString('utf8')):Buffer.from(safeStorage.decryptString(input),'utf8');
   res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store'});res.end(output);
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>server.close()};
}
module.exports={startStorage};
