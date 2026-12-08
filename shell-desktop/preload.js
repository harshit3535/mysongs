const {contextBridge,ipcRenderer}=require('electron');const i=(c,...a)=>ipcRenderer.invoke(c,...a);
contextBridge.exposeInMainWorld('native',{shell:'desktop',get:()=>i('fs:get'),pick:()=>i('fs:pick'),scan:()=>i('fs:scan'),read:p=>i('fs:read',p),write:(p,t)=>i('fs:write',p,t),
  url:p=>'surfile://f/'+p.split('/').map(encodeURIComponent).join('/'),getLink:()=>i('cfg:get'),setLink:u=>i('cfg:set',u)});
