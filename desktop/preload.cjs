const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('ApazDesktop',{
 info:()=>ipcRenderer.invoke('apaz:info'),
 play:item=>ipcRenderer.invoke('apaz:play',item),
 close:()=>ipcRenderer.invoke('apaz:close-player'),
 onProgress:callback=>{const listener=(_event,data)=>callback(data);ipcRenderer.on('apaz:progress',listener);return()=>ipcRenderer.removeListener('apaz:progress',listener);}
});
