const {join}=require('node:path');
function runtimePaths(root,platform){
 if(platform==='darwin')return {backend:join(root,'backend','apaz-backend'),args:[],mpv:join(root,'mpv','mpv')};
 return {backend:join(root,'python','python.exe'),args:['-I',join(root,'backend','server.py')],mpv:join(root,'mpv','mpv.exe')};
}
function ipcPath(platform,temp,id){return platform==='win32'?'\\\\.\\pipe\\apaz-player-'+id:join(temp,'apaz-'+id+'.sock');}
module.exports={runtimePaths,ipcPath};
