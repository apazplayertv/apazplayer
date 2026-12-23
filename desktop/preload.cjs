const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('ApazDesktop',{
 info:()=>ipcRenderer.invoke('apaz:info'),
 play:item=>ipcRenderer.invoke('apaz:play',item),
 close:()=>ipcRenderer.invoke('apaz:close-player'),
 onProgress:callback=>{const listener=(_event,data)=>callback(data);ipcRenderer.on('apaz:progress',listener);return()=>ipcRenderer.removeListener('apaz:progress',listener);},
 checkUpdate:()=>ipcRenderer.invoke('apaz:check-update'),
 installUpdate:lang=>ipcRenderer.invoke('apaz:install-update',lang),
 onUpdateState:callback=>{const listener=(_event,data)=>callback(data);ipcRenderer.on('apaz:update-state',listener);return()=>ipcRenderer.removeListener('apaz:update-state',listener);}
});
