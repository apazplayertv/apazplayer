const {join}=require('node:path');
const {existsSync}=require('node:fs');
function runtimePaths(root,platform){
 if(platform==='darwin')return {backend:join(root,'backend','apaz-backend'),args:[],mpv:join(root,'mpv','mpv')};
 if(platform==='linux'){const bundledMpv=join(root,'mpv','mpv');return {backend:join(root,'backend','apaz-backend'),args:[],mpv:existsSync(bundledMpv)?bundledMpv:'mpv'};}
 const pyEntry=existsSync(join(root,'backend','server.pyc'))?'server.pyc':'server.py';
 return {backend:join(root,'python','python.exe'),args:['-I',join(root,'backend',pyEntry)],mpv:join(root,'mpv','mpv.exe')};
}
function ipcPath(platform,temp,id){return platform==='win32'?'\\\\.\\pipe\\apaz-player-'+id:join(temp,'apaz-'+id+'.sock');}
module.exports={runtimePaths,ipcPath};
