import {readFile,writeFile,readdir,mkdir,stat} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {deflateRawSync} from 'node:zlib';

const project=resolve(fileURLToPath(new URL('..',import.meta.url)));
const appDir=join(project,'tizen/build/app');
const outDir=join(project,'livraison/samsung');
const version='1.0.1';
const wgtName=`ApazPlayer-Samsung-Tizen-${version}.wgt`;
const wgtPath=join(outDir,wgtName);

const crcTable=new Uint32Array(256);
for(let i=0;i<256;i++){
 let c=i;
 for(let j=0;j<8;j++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
 crcTable[i]=c>>>0;
}
function crc32(buf){
 let c=0xffffffff;
 for(let i=0;i<buf.length;i++)c=crcTable[(c^buf[i])&0xff]^(c>>>8);
 return (c^0xffffffff)>>>0;
}

async function collectFiles(dir){
 const entries=await readdir(dir,{withFileTypes:true});
 const files=[];
 for(const entry of entries){
  const full=join(dir,entry.name);
  if(entry.isDirectory())files.push(...await collectFiles(full));
  else if(entry.isFile())files.push(full);
 }
 return files.sort();
}

function buildZip(items){
 const locals=[],centrals=[];
 let offset=0;
 const dosTime=0,dosDate=(2026-1980)<<9|(12<<5)|8;

 for(const {name,data} of items){
  const nameBuf=Buffer.from(name,'utf8');
  const compressed=deflateRawSync(data,{level:9});
  const useDeflate=compressed.length<data.length;
  const payload=useDeflate?compressed:data;
  const method=useDeflate?8:0;
  const crc=crc32(data);

  const local=Buffer.alloc(30+nameBuf.length);
  local.writeUInt32LE(0x04034b50,0);
  local.writeUInt16LE(20,4);
  local.writeUInt16LE(0x0800,6);
  local.writeUInt16LE(method,8);
  local.writeUInt16LE(dosTime,10);
  local.writeUInt16LE(dosDate,12);
  local.writeUInt32LE(crc,14);
  local.writeUInt32LE(payload.length,18);
  local.writeUInt32LE(data.length,22);
  local.writeUInt16LE(nameBuf.length,26);
  local.writeUInt16LE(0,28);
  nameBuf.copy(local,30);

  const central=Buffer.alloc(46+nameBuf.length);
  central.writeUInt32LE(0x02014b50,0);
  central.writeUInt16LE(20,4);
  central.writeUInt16LE(20,6);
  central.writeUInt16LE(0x0800,8);
  central.writeUInt16LE(method,10);
  central.writeUInt16LE(dosTime,12);
  central.writeUInt16LE(dosDate,14);
  central.writeUInt32LE(crc,16);
  central.writeUInt32LE(payload.length,20);
  central.writeUInt32LE(data.length,24);
  central.writeUInt16LE(nameBuf.length,28);
  central.writeUInt16LE(0,30);
  central.writeUInt16LE(0,32);
  central.writeUInt16LE(0,34);
  central.writeUInt16LE(0,36);
  central.writeUInt32LE(0,38);
  central.writeUInt32LE(offset,42);
  nameBuf.copy(central,46);

  locals.push(local,payload);
  centrals.push(central);
  offset+=local.length+payload.length;
 }

 const centralBuf=Buffer.concat(centrals);
 const end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);
 end.writeUInt16LE(0,4);
 end.writeUInt16LE(0,6);
 end.writeUInt16LE(items.length,8);
 end.writeUInt16LE(items.length,10);
 end.writeUInt32LE(centralBuf.length,12);
 end.writeUInt32LE(offset,16);
 end.writeUInt16LE(0,20);

 return Buffer.concat([...locals,centralBuf,end]);
}

await stat(join(appDir,'config.xml'));
const paths=await collectFiles(appDir);
const items=[];
for(const full of paths){
 const rel=relative(appDir,full).replaceAll('\\','/');
 items.push({name:rel,data:await readFile(full)});
}

await mkdir(outDir,{recursive:true});
const archive=buildZip(items);
await writeFile(wgtPath,archive);

const sha256=createHash('sha256').update(archive).digest('hex');
await writeFile(join(outDir,`SHA256-${version}.txt`),`${sha256}  ${wgtName}\n`);
console.log(`Paquet .wgt généré : livraison/samsung/${wgtName} (${archive.length} octets, ${items.length} fichiers)`);
console.log(`SHA-256 : ${sha256}`);
