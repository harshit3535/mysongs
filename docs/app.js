'use strict';
const $=s=>document.querySelector(s),A=$('#au'),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const IC={play:'M8 5v14l11-7z',pause:'M6 19h4V5H6v14zm8-14v14h4V5h-4z',prev:'M6 6h2v12H6zm3.5 6l8.5 6V6z',next:'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',shuffle:'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',repeat:'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',search:'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',mic:'M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',vol:'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02z',mutei:'M16.5 12A4.5 4.5 0 0014 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 003.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z',plus:'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',list:'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',more:'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'};
const svg=n=>`<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="${IC[n]}"/></svg>`,ico=(e,n)=>e.innerHTML=svg(n)+(e.dataset.t||'');
document.querySelectorAll('[data-i]').forEach(e=>{e.dataset.t=e.textContent;ico(e,e.dataset.i)});
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.i);toast.i=setTimeout(()=>t.classList.remove('show'),3200)};
const mmss=t=>{t=Math.max(0,t||0);return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')};
const hue=s=>Math.abs([...s].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7))%360;
const AUD=/\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|weba|webm|mp4)$/i,KEEP=/\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|weba|webm|mp4|lrc|jpg|jpeg|png|webp)$/i;

/* ===== storage adapter: native shell (APK/EXE) if present, else browser File System Access ===== */
const idb=(m,k,v)=>new Promise((res,rej)=>{const o=indexedDB.open('sur',1);o.onupgradeneeded=()=>o.result.createObjectStore('k');o.onerror=()=>rej(o.error);o.onsuccess=()=>{const t=o.result.transaction('k',m==='get'?'readonly':'readwrite'),s=t.objectStore('k'),r=m==='get'?s.get(k):s.put(v,k);t.oncomplete=()=>res(r.result);t.onerror=()=>rej(t.error)}});
let root=null,H=new Map();
const FSA={
  async get(){try{root=await idb('get','root')}catch(e){}return root?root.name:null},
  async needsGrant(){return (await root.queryPermission({mode:'readwrite'}))!=='granted'},
  async regrant(){if(await root.requestPermission({mode:'readwrite'})!=='granted')throw new Error('Permission was not given')},
  async pick(){if(!window.showDirectoryPicker)throw new Error('This browser cannot open folders (Brave blocks it). Use the Sur app, or Edge/Chrome.');root=await showDirectoryPicker({mode:'readwrite'});await idb('put','root',root);return root.name},
  async scan(){H=new Map();const out=[],walk=async(d,pre)=>{for await(const [n,h] of d.entries()){if(n[0]==='.')continue;if(h.kind==='directory')await walk(h,pre+n+'/');else if(KEEP.test(n)){out.push(pre+n);H.set(pre+n,h)}}};await walk(root,'');return out},
  async dir(p,create){let d=root;const a=p.split('/'),f=a.pop();for(const x of a)d=await d.getDirectoryHandle(x,{create});return[d,f]},
  async read(p){let h=H.get(p);if(!h){const[d,f]=await FSA.dir(p);h=await d.getFileHandle(f)}return (await h.getFile()).text()},
  async write(p,t){const[d,f]=await FSA.dir(p,true),w=await (await d.getFileHandle(f,{create:true})).createWritable();await w.write(t);await w.close()},
  async url(p){return URL.createObjectURL(await H.get(p).getFile())}
};
/* Android app shell (APK): Java bridge window.__sur, files are served from https://sur.local/f/... */
const AND=window.__sur?{shell:'android',get:async()=>__sur.get()||null,
  pick:()=>new Promise((res,rej)=>{window.__surPicked=n=>n?res(n):rej(Object.assign(new Error('cancelled'),{name:'AbortError'}));__sur.pick()}),
  scan:async()=>JSON.parse(__sur.scan()),read:async p=>{const r=__sur.read(p);if(r==null)throw new Error('missing');return r},
  write:async(p,t)=>{const e=__sur.write(p,t);if(e)throw new Error(e)},url:p=>'https://sur.local/f/'+p.split('/').map(encodeURIComponent).join('/')}:null;
const fs=window.native||AND||FSA;

/* ===== lyrics parser: LRC / enhanced LRC (word tags ignored: line-level) / SRT ===== */
const pt=s=>{const m=/^\s*(\d+):(\d{1,2}(?:\.\d+)?)\s*$/.exec(s);return m?+m[1]*60+parseFloat(m[2]):null};
const clean=t=>t.replace(/<[^>]*>/g,'').replace(/[♪♫]/g,'').replace(/\s+/g,' ').trim()||'♪';
function parse(txt){const L=[];txt=txt.replace(/^\uFEFF/,'').replace(/\r/g,'');
  if(/\d\d:\d\d:\d\d[,.]\d{3}\s*-->/.test(txt)){for(const b of txt.split(/\n\s*\n/)){const p=b.split('\n').map(x=>x.trim()).filter(Boolean),i=p.findIndex(x=>x.includes('-->')),m=/(\d+):(\d+):(\d+)[,.](\d+)/.exec(p[i]||'');if(m&&p.length>i+1)L.push({t:+m[1]*3600+ +m[2]*60+ +m[3]+ +m[4]/1000,text:clean(p.slice(i+1).join(' '))})}return L}
  for(const r of txt.split('\n')){const m=/^\s*((?:\[\d+:\d{1,2}(?:\.\d+)?\])+)(.*)$/.exec(r);if(!m)continue;const text=clean(m[2]);[...m[1].matchAll(/\[(.+?)\]/g)].forEach(x=>L.push({t:pt(x[1]),text}))}
  return L.sort((a,b)=>a.t-b.t)}

/* ===== state ===== */
const S={songs:[],map:new Map(),pls:[],view:'all',queue:[],cur:null,shuffle:false,rep:0,L:[],idx:-2,drag:false,follow:true,raf:0,last:0,tok:0,obj:null,dur:{}},lines=[];
const plOf=()=>S.pls.find(p=>p.id===S.view);
const vlist=()=>{const q=$('#q').value.trim().toLowerCase(),a=S.view==='all'?S.songs:plOf().songs.map(p=>S.map.get(p)).filter(Boolean);return q?a.filter(s=>(s.title+' '+s.artist).toLowerCase().includes(q)):a};
const art=async(e,s)=>{e.style.backgroundColor=`hsl(${hue(s.title)} 40% 28%)`;e.style.backgroundImage='none';e.textContent='♪';if(s.cover){try{const u=await fs.url(s.cover);e.style.backgroundImage=`url("${u}")`;e.textContent=''}catch(x){}}};

/* ===== boot / folder ===== */
let gmode='pick';
const gate=(msg,btn,mode)=>{gmode=mode;$('#gmsg').textContent=msg;$('#pick').textContent=btn;$('#gate').hidden=false};
async function boot(){const n=await fs.get();if(!n)return gate('Choose the folder where your songs are. Your songs stay on this device.','Choose songs folder','pick');
  if(fs.needsGrant&&await fs.needsGrant())return gate('Allow Sur to open “'+n+'” again.','Allow access','grant');await load()}
$('#pick').onclick=async()=>{try{gmode==='grant'?await fs.regrant():await fs.pick();await load()}catch(e){if(e.name!=='AbortError')toast(e.message||String(e))}};
$('#chg').onclick=()=>gate('Choose the folder where your songs are.','Choose songs folder','pick');$('#rescan').onclick=()=>load().then(()=>toast('Library refreshed'));
async function load(){
  const files=await fs.scan(),set=new Set(files),dc={};files.forEach(p=>{const m=/^(.*\/)?(cover|folder)\.(jpe?g|png|webp)$/i.exec(p);if(m)dc[m[1]||'']=p});
  S.songs=files.filter(p=>AUD.test(p)).map(p=>{const b=p.replace(/\.[^./]+$/,''),dir=p.slice(0,p.lastIndexOf('/')+1),nm=b.split('/').pop().replace(/_/g,' '),m=/^(.+?)\s+-\s+(.+)$/.exec(nm);
    return{id:p,path:p,title:m?m[2]:nm,artist:m?m[1]:'',lrc:set.has(b+'.lrc')?b+'.lrc':null,cover:['jpg','jpeg','png','webp'].map(x=>b+'.'+x).find(x=>set.has(x))||dc[dir]||null}}).sort((a,b)=>a.title.localeCompare(b.title));
  S.map=new Map(S.songs.map(s=>[s.id,s]));
  try{const j=JSON.parse(await fs.read('playlists.json'));S.pls=(j.playlists||[]).map(p=>({id:p.id,name:p.name,songs:p.songs||[]}))}catch(e){S.pls=[]}
  if(S.view!=='all'&&!plOf())S.view='all';$('#fname').textContent='📁 '+(await fs.get());$('#gate').hidden=true;render();durs()}
async function durs(){for(const s of S.songs){if(S.dur[s.id])continue;try{const a=new Audio();a.preload='metadata';a.src=await fs.url(s.path);await new Promise(r=>{a.onloadedmetadata=a.onerror=r});S.dur[s.id]=a.duration||0;if(!(Object.keys(S.dur).length%8))renderRows()}catch(e){}}renderRows()}
let st;const savePls=()=>{clearTimeout(st);st=setTimeout(()=>fs.write('playlists.json',JSON.stringify({version:1,playlists:S.pls},null,1)).catch(e=>toast('Could not save playlists: '+(e.message||e))),250)};

/* ===== UI render ===== */
function render(){renderSide();renderList()}
function renderSide(){$('#cAll').textContent=S.songs.length;document.querySelector('.nav').classList.toggle('on',S.view==='all');const b=$('#pls');b.innerHTML='';
  S.pls.forEach(p=>{const d=el('button','nav'+(S.view===p.id?' on':''));d.append(el('span',0,p.name),el('em',0,p.songs.filter(x=>S.map.has(x)).length));d.onclick=()=>setView(p.id);b.append(d)})}
const setView=v=>{S.view=v;$('#q').value='';$('#app').classList.remove('open');lyricsView(false);render()};
document.querySelector('.nav').onclick=()=>setView('all');
function renderList(){const p=S.view==='all'?null:plOf(),a=vlist();$('#kind').textContent=p?'Playlist':'Library';$('#vt').textContent=p?p.name:'All songs';$('#vc').textContent=a.length+' songs';$('#ren').hidden=$('#del').hidden=!p;renderRows()}
function renderRows(){const b=$('#rows'),a=vlist(),p=S.view==='all'?null:plOf();b.innerHTML='';
  if(!a.length)return b.append(el('div','empty',S.songs.length?(p?'This playlist is empty. Use ⋯ on any song in All songs → Add to playlist.':'No matching songs'):'No audio files found in this folder'));
  a.forEach((s,k)=>{const r=el('div','row'+(S.cur&&S.cur.id===s.id?' on':'')),ar=el('div','art'),m=el('div','m'),t=el('div'),mb=el('button','ic');art(ar,s);t.append(el('b',0,s.title),el('small',0,s.artist||'Unknown artist'));m.append(ar,t);
    ico(mb,'more');mb.onclick=e=>{e.stopPropagation();songMenu(mb,s,p)};r.append(el('div','n',S.cur&&S.cur.id===s.id&&!A.paused?'▶':k+1),m,el('div','d',S.dur[s.id]?mmss(S.dur[s.id]):''),mb);r.onclick=()=>play(s,a);b.append(r)})}
$('#q').oninput=renderList;$('#playAll').onclick=()=>{const a=vlist();if(a.length)play(S.shuffle?a[Math.floor(Math.random()*a.length)]:a[0],a)};

/* ===== playlists (saved as playlists.json inside the songs folder) ===== */
function ask(title,val,ok,input=true){return new Promise(res=>{const m=$('#modal'),i=$('#mi');$('#mh').textContent=title;i.hidden=!input;i.value=val||'';$('#mo').textContent=ok||'OK';m.hidden=false;if(input)setTimeout(()=>i.focus(),30);
  const done=v=>{m.hidden=true;$('#mo').onclick=$('#mx').onclick=i.onkeydown=null;res(v)};$('#mo').onclick=()=>done(input?i.value.trim()||null:true);$('#mx').onclick=()=>done(null);i.onkeydown=e=>{if(e.key==='Enter')done(i.value.trim()||null);if(e.key==='Escape')done(null)}})}
async function newPl(add){const n=await ask('New playlist','','Create');if(!n)return null;const p={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:n,songs:add?[add]:[]};S.pls.push(p);savePls();if(!add)S.view=p.id;render();return p}
$('#newPl').onclick=()=>newPl();
$('#ren').onclick=async()=>{const p=plOf(),n=await ask('Rename playlist',p.name,'Save');if(n){p.name=n;savePls();render()}};
$('#del').onclick=async()=>{const p=plOf();if(await ask('Delete “'+p.name+'”? Songs stay in your folder.',null,'Delete',false)){S.pls=S.pls.filter(x=>x!==p);savePls();S.view='all';render()}};
function menu(anchor,items){const m=$('#menu');m.innerHTML='';items.forEach(([t,f])=>{const b=el('button',0,t);b.onclick=e=>{e.stopPropagation();m.hidden=true;f()};m.append(b)});m.hidden=false;const r=anchor.getBoundingClientRect();m.style.left=clamp(r.right-m.offsetWidth,8,innerWidth-m.offsetWidth-8)+'px';m.style.top=clamp(r.bottom+4,8,innerHeight-m.offsetHeight-8)+'px'}
function songMenu(a,s,p){const pick=(title,skip,fn)=>menu(a,[...S.pls.filter(x=>x!==skip).map(x=>[x.name,()=>fn(x)]),['＋ New playlist…',async()=>{const x=await newPl(s.id);if(x)toast('Added to “'+x.name+'”')}]]);
  const items=[['Add to playlist ▸',()=>pick('',null,x=>{if(!x.songs.includes(s.id))x.songs.push(s.id);savePls();render();toast('Added to “'+x.name+'”')})]];
  if(p){items.push(['Move to playlist ▸',()=>pick('',p,x=>{if(!x.songs.includes(s.id))x.songs.push(s.id);p.songs=p.songs.filter(i=>i!==s.id);savePls();render();toast('Moved to “'+x.name+'”')})],['Remove from this playlist',()=>{p.songs=p.songs.filter(i=>i!==s.id);savePls();render()}])}
  menu(a,items)}
document.addEventListener('click',()=>$('#menu').hidden=true);

/* ===== player ===== */
async function play(s,list){const tk=++S.tok;if(list)S.queue=list.map(x=>x.id);S.cur=s;S.L=[];S.idx=-2;
  $('#mt').textContent=s.title;$('#ma').textContent=s.artist;art($('#mc'),s);document.documentElement.style.setProperty('--h',hue(s.title));
  try{const u=await fs.url(s.path);if(tk!==S.tok)return;if(S.obj)URL.revokeObjectURL(S.obj);S.obj=u.startsWith('blob:')?u:null;A.src=u;A.play().catch(()=>toast('This file cannot be played in this browser'))}catch(e){return toast('Could not open song: '+(e.message||e))}
  if(s.lrc)try{const L=parse(await fs.read(s.lrc));if(tk===S.tok)S.L=L}catch(e){}renderLyrics();renderRows();
  if('mediaSession'in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:s.title,artist:s.artist});[['play',()=>A.play()],['pause',()=>A.pause()],['previoustrack',()=>step(-1)],['nexttrack',()=>step(1)],['seekto',e=>seekPlay(e.seekTime)]].forEach(([a,f])=>{try{navigator.mediaSession.setActionHandler(a,f)}catch(e){}})}}
function step(d,auto){const q=S.queue;if(!q.length)return;const i=q.indexOf(S.cur&&S.cur.id);let n;
  if(S.shuffle&&q.length>1){do n=Math.floor(Math.random()*q.length);while(n===i)}else{n=i+d;if(n>=q.length||n<0){if(S.rep===1||!auto)n=(n+q.length)%q.length;else{A.pause();return}}}
  const s=S.map.get(q[n]);if(s)play(s)}
const sk=$('#sk'),vol=$('#vol');
function setSeek(t,d){d=d||0;sk.max=d||1;sk.value=t;sk.style.setProperty('--v',(d?t/d*100:0)+'%');$('#tc').textContent=mmss(t);$('#td').textContent=mmss(d)}
const seekPlay=t=>{A.currentTime=clamp(t,0,A.duration||t);A.play().catch(()=>{});tick()},toggle=()=>A.paused?(S.cur?A.play().catch(()=>{}):$('#playAll').click()):A.pause();
const sync=()=>{ico($('#play'),A.paused?'play':'pause');if(window.__sur)__sur.setPlaying(!A.paused);renderRows();tick()};
A.onplay=A.onpause=sync;A.onended=()=>{sync();if(!A.loop)step(1,true)};A.onloadedmetadata=()=>{setSeek(A.currentTime,A.duration);if(S.cur)S.dur[S.cur.id]=A.duration;tick()};A.onseeked=()=>tick();A.ontimeupdate=()=>{if(A.paused)tick()};A.onerror=()=>S.cur&&toast('Cannot play this file (format not supported here)');
sk.oninput=()=>{S.drag=true;sk.style.setProperty('--v',(+sk.value/(A.duration||1)*100)+'%');$('#tc').textContent=mmss(+sk.value)};sk.onchange=()=>{S.drag=false;seekPlay(+sk.value)};
$('#play').onclick=toggle;$('#next').onclick=()=>step(1);$('#prev').onclick=()=>A.currentTime>3?seekPlay(0):step(-1);
$('#shuf').onclick=function(){S.shuffle=!S.shuffle;this.classList.toggle('on',S.shuffle)};
$('#rep').onclick=function(){S.rep=(S.rep+1)%3;A.loop=S.rep===2;this.classList.toggle('on',S.rep>0);S.rep===2?this.dataset.n='1':delete this.dataset.n};
const setVol=()=>{A.volume=+vol.value;vol.style.setProperty('--v',vol.value*100+'%');ico($('#mute'),A.volume?'vol':'mutei')};vol.oninput=setVol;setVol();$('#mute').onclick=()=>{vol.value=A.volume?0:.85;setVol()};
$('#burger').onclick=e=>{e.stopPropagation();$('#app').classList.toggle('open')};document.querySelector('main').addEventListener('click',()=>$('#app').classList.remove('open'));

/* ===== lyrics view: whole current line lights up ===== */
const lyricsView=on=>{document.querySelector('main').classList.toggle('lyrics',on);$('#mic').classList.toggle('on',on);if(on)setTimeout(()=>scrollTo2(true),30)};
$('#mic').onclick=()=>lyricsView(!document.querySelector('main').classList.contains('lyrics'));
function renderLyrics(){const b=$('#lyr');b.innerHTML='';lines.length=0;S.idx=-2;if(!S.L.length){b.append(el('p','empty',S.cur?'No lyrics for this song. Put a .lrc file with the same name next to it.':'Play a song'));return}
  S.L.forEach((l,i)=>{const d=el('div','ln',l.text);d.dataset.i=i;b.append(d);lines.push(d)});tick();scrollTo2(true)}
$('#lyr').onclick=e=>{const d=e.target.closest('.ln');if(d){S.follow=true;seekPlay(S.L[+d.dataset.i].t)}};
['wheel','touchmove'].forEach(v=>$('#lyr').addEventListener(v,()=>{S.follow=false;clearTimeout(S.ft);S.ft=setTimeout(()=>S.follow=true,3500)},{passive:true}));
function activeIdx(t){if(A.ended)return -1;let lo=0,hi=S.L.length-1,f=-1;while(lo<=hi){const m=(lo+hi)>>1;if(S.L[m].t<=t+.1){f=m;lo=m+1}else hi=m-1}return f}
function scrollTo2(instant){const d=lines[S.idx],b=$('#lyr');if(!d||!b.clientHeight)return;b.scrollTo({top:d.offsetTop-b.clientHeight*.38+d.offsetHeight/2,behavior:instant?'auto':'smooth'})}
function tick(){cancelAnimationFrame(S.raf);const t=A.currentTime||0;if(!S.drag)setSeek(t,A.duration);
  const i=activeIdx(t);if(i!==S.idx){const jump=Math.abs(t-S.last)>1.5;S.idx=i;lines.forEach((e,k)=>e.classList.toggle('on',k===i));if(i>=0&&S.follow)scrollTo2(jump||A.paused)}
  S.last=t;if(!A.paused&&!A.ended)S.raf=requestAnimationFrame(tick)}
document.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test(e.target.tagName)&&e.target.type!=='range')return;if(e.code==='Space'){e.preventDefault();toggle()}else if(e.code==='ArrowLeft'){e.preventDefault();seekPlay(A.currentTime-5)}else if(e.code==='ArrowRight'){e.preventDefault();seekPlay(A.currentTime+5)}});
if(window.__sur){const b=$('#lnk');b.hidden=false;b.onclick=async()=>{const v=await ask('App link (https://…). Type - to use the built-in copy',__sur.getLink(),'Save');if(v!==null)__sur.setLink(v==='-'?'':v)}}
sync();boot();
