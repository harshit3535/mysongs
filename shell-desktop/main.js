// Sur desktop shell: opens your GitHub Pages link in an app window and gives the web page
// safe access to ONE songs folder (read audio/lyrics/covers, write playlists.json only).
const {app,BrowserWindow,ipcMain,dialog,protocol,Menu}=require('electron');
const path=require('path'),fs=require('fs'),fsp=fs.promises,{Readable}=require('stream');
protocol.registerSchemesAsPrivileged([{scheme:'surfile',privileges:{standard:true,secure:true,stream:true,supportFetchAPI:true,bypassCSP:true}}]);
let cfg={url:'',folder:''},win;
const cfgPath=()=>path.join(app.getPath('userData'),'config.json');
const loadCfg=()=>{try{cfg={...cfg,...JSON.parse(fs.readFileSync(cfgPath(),'utf8'))}}catch(e){}};
const saveCfg=()=>fs.writeFileSync(cfgPath(),JSON.stringify(cfg));
const KEEP=/\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|weba|webm|mp4|lrc|jpe?g|png|webp)$/i;
const MIME={mp3:'audio/mpeg',m4a:'audio/mp4',mp4:'audio/mp4',aac:'audio/aac',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',weba:'audio/webm',webm:'audio/webm',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
const inFolder=rel=>{if(!cfg.folder)throw new Error('No folder chosen');const root=path.resolve(cfg.folder),abs=path.resolve(root,rel);if(!abs.startsWith(root+path.sep))throw new Error('Bad path');return abs};
const isLocalPage=u=>u.startsWith('file://');
const allowed=e=>{const u=e.senderFrame.url;if(isLocalPage(u))return true;try{return !!cfg.url&&new URL(u).origin===new URL(cfg.url).origin}catch(x){return false}};
const h=(ch,fn)=>ipcMain.handle(ch,(e,...a)=>{if(!allowed(e))throw new Error('This page is not allowed to use files');return fn(...a,e)});
async function walk(dir,pre,out){for(const d of await fsp.readdir(dir,{withFileTypes:true})){if(d.name[0]==='.')continue;if(d.isDirectory())await walk(path.join(dir,d.name),pre+d.name+'/',out);else if(KEEP.test(d.name))out.push(pre+d.name)}return out}
h('fs:get',()=>cfg.folder?path.basename(cfg.folder):null);
h('fs:pick',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory'],title:'Choose your songs folder'});if(r.canceled||!r.filePaths[0])throw Object.assign(new Error('cancelled'),{name:'AbortError'});cfg.folder=r.filePaths[0];saveCfg();return path.basename(cfg.folder)});
h('fs:scan',()=>walk(path.resolve(cfg.folder),'',[]));
h('fs:read',rel=>fsp.readFile(inFolder(rel),'utf8'));
h('fs:write',(rel,text)=>{if(rel!=='playlists.json')throw new Error('Only playlists.json can be written');return fsp.writeFile(inFolder(rel),text,'utf8')});
h('cfg:get',()=>cfg.url);
h('cfg:set',(url,e)=>{if(!isLocalPage(e.senderFrame.url))throw new Error('Only the setup page can change the link');if(!/^https:\/\/[^\s]+$/i.test(url))throw new Error('Link must start with https://');cfg.url=url.trim();saveCfg();openApp()});
function openApp(){if(!cfg.url)return win.loadFile(path.join(__dirname,'setup.html'));win.loadURL(cfg.url)}
function createWindow(){win=new BrowserWindow({width:1280,height:820,backgroundColor:'#0d0d12',title:'Sur',autoHideMenuBar:false,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.webContents.on('did-fail-load',(e,code,desc,url,isMain)=>{if(!isMain||isLocalPage(url)||code===-3)return;const local=path.join(__dirname,'web','index.html');fs.existsSync(local)?win.loadFile(local):win.loadFile(path.join(__dirname,'setup.html'),{query:{err:'Could not open the link ('+desc+')'}})});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Sur',submenu:[{label:'Change app link…',click:()=>win.loadFile(path.join(__dirname,'setup.html'))},{label:'Reload',accelerator:'CmdOrCtrl+R',click:()=>openApp()},{type:'separator'},{role:'quit'}]},{label:'View',submenu:[{role:'togglefullscreen'},{role:'toggleDevTools'}]}]));
  openApp()}
app.whenReady().then(()=>{loadCfg();
  protocol.handle('surfile',async req=>{try{const rel=decodeURIComponent(new URL(req.url).pathname.slice(1)),abs=inFolder(rel),size=(await fsp.stat(abs)).size,rg=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');
    let s=0,e=size-1,code=200;if(rg){if(rg[1]){s=+rg[1];if(rg[2])e=Math.min(+rg[2],size-1)}else if(rg[2])s=Math.max(0,size-+rg[2]);code=206}
    const hd={'Content-Type':MIME[path.extname(abs).slice(1).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Content-Length':String(e-s+1)};if(code===206)hd['Content-Range']=`bytes ${s}-${e}/${size}`;
    return new Response(Readable.toWeb(fs.createReadStream(abs,{start:s,end:e})),{status:code,headers:hd})}catch(err){return new Response('Not found',{status:404})}});
  createWindow()});
app.on('window-all-closed',()=>app.quit());
