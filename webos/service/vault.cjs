'use strict';
const crypto=require('crypto');
const KIND='fr.apaz.player.service.vault:1';
class Vault{
 constructor(call){this.call=call;this.record=null;}
 async load(){
  await this.call('luna://com.palm.db/putKind',{id:KIND,owner:'fr.apaz.player.service',indexes:[]});
  const result=await this.call('luna://com.palm.db/find',{query:{from:KIND,limit:1}});
  this.record=result.results&&result.results[0]||null;
  if(!this.record)return [];
  try{const record=this.record,decipher=crypto.createDecipheriv('aes-256-gcm',Buffer.from(record.key,'base64'),Buffer.from(record.iv,'base64'));decipher.setAuthTag(Buffer.from(record.tag,'base64'));const value=JSON.parse(Buffer.concat([decipher.update(Buffer.from(record.data,'base64')),decipher.final()]).toString('utf8'));if(!Array.isArray(value))throw Error();return value;}catch(e){const error=new Error('Les sources enregistrées ne peuvent pas être déchiffrées. Aucune donnée n’a été remplacée.');error.code='storage';throw error;}
 }
 async save(sources){
  const old=this.record,key=old?Buffer.from(old.key,'base64'):crypto.randomBytes(32),iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
  const data=Buffer.concat([cipher.update(JSON.stringify(sources),'utf8'),cipher.final()]);
  const record={_kind:KIND,key:key.toString('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:data.toString('base64')};
  if(old){record._id=old._id;record._rev=old._rev;}
  const result=await this.call('luna://com.palm.db/put',{objects:[record]});
  record._id=result.results[0].id;record._rev=result.results[0].rev;this.record=record;
 }
}
module.exports={Vault};
