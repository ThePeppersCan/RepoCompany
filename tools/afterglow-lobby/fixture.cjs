'use strict';
// Static room application + synthetic members, rooms and services. Every request is intercepted.
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const {constant,hash}=require('../build-afterglow-room.cjs');
const clips=[
 ['neon','Spectrum','Mira',266],
 ['summit','Afterglow','Ellis',514],
 ['tide','Undertow','Kai',356],
 ['orbit','Orbit','Liv',429],
 ['forest','Still','Mira',381]
].map(([art,title,added_by,duration],i)=>({id:'clip'+i,video_id:'preview00'+String(i).padStart(2,'0'),title,added_by,duration,art}));
function mock(clips){
 const guest=new URL(location.href).searchParams.get('guest')==='1';
 const id='123456789abc',user={id:'viewer',user_metadata:{username:'Ellis'}};
 const members=['Ellis','Mira','Kai','Liv'].map((name,i)=>({user_id:i?'member'+i:user.id,name}));
 const snapshot={room:{id,name:'Movie Night',revision:1,settings:{},playback:{item_id:null,video_id:null,playing:false,position:0,updated_at:new Date().toISOString()},playlists:[{id:'p',name:'Watch together',items:[]}]},members,messages:[]};
 let refresh;
 const channel={on(_,filter,fn){refresh=fn;return this},subscribe(){return this}};
 window.setScreening=active=>{
  const {room}=snapshot;
  if(room.playback.playing===active)return;
  room.playlists[0].items=active?clips:[];
  const current=active?clips[1]:null;
  room.playback={item_id:current?.id||null,video_id:current?.video_id||null,playing:active,position:active?197:0,updated_at:new Date().toISOString()};
  room.revision++;
  // Guests rely on the application's 2.5s poll, signed-in users have a channel callback.
  if(!guest)refresh();
 };
 window.supabase={createClient(){return {
  auth:{onAuthStateChange(){},async getSession(){return {data:{session:guest?null:{user,access_token:'fixture'}}}}},
  channel:()=>channel,async removeChannel(){},
  rpc(name,params){
   if(name==='reparty_start_guest')return Promise.resolve({data:{id:'visitor',name:'Guest',token:'fixture'}});
   if(name==='reparty_watch_tick')return {abortSignal:async()=>({data:members.map(({user_id:member_id},i)=>({member_id,watched_ms:[1200000,2400000,600000,4200000][i]}))})};
   if(name==='reparty_lobby_action'||params?.p_action==='default')return Promise.resolve({data:params.p_action==='default'?{id}:{rooms:[],has_more:false}});
   return Promise.resolve({data:structuredClone(snapshot)});
  }
 }}};
 window.YT={Player:class {
  constructor(id,config){
   this.events=config.events;this.playing=false;
   this.host=document.getElementById(id);
   this.still=new Image();this.still.id='previewStill';this.still.alt='';
   // The simulated provider only paints pixels inside the player slot.
   this.still.style.cssText='display:block;width:100%;height:100%;object-fit:contain;object-position:center';
   this.host.replaceChildren(this.still);
   setTimeout(()=>this.events.onReady({target:this}),0);
  }
  getVideoData(){return {video_id:this.clip?.video_id}}
  getDuration(){return this.clip?.duration||514}
  getCurrentTime(){return 197}
  getPlayerState(){return this.playing?1:2}
  getPlaybackQuality(){return 'hd1080'}
  loadVideoById({videoId}){
   this.clip=clips.find(c=>c.video_id===videoId);
   this.still.src='/preview/'+this.clip.art+'.jpg';
   this.playing=true;
   this.events.onApiChange?.({target:this});
   this.events.onPlaybackQualityChange?.({data:'hd1080',target:this});
  }
  cueVideoById(v){this.loadVideoById(v);this.playing=false}
  playVideo(){this.playing=true}
  pauseVideo(){this.playing=false}
  stopVideo(){this.playing=false;this.clip=null;this.still.removeAttribute('src')}
  setVolume(){} mute(){} unMute(){} seekTo(){} setPlaybackRate(){} loadModule(){} unloadModule(){}
 }};
}
const repo=path.resolve(__dirname,'../..');
const origin='https://screening.invalid';
const art={contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"></svg>'};
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const ids={shared:'123456789abc',list:'aabbccddeeff',code:'fdf0aa5500bb',extra:'aabbccddeefa',created:'987abc987abc',gone:'123000fffeee'};
function load(directory,routes){
 const src=fs.readFileSync(path.join(directory,'room-worker.mjs'),'utf8');
 const build=JSON.parse(fs.readFileSync(path.join(directory,'build.json'),'utf8'));
 const html=constant(src,'guestEntry'),assets=constant(src,'lowPowerAssets');
 assert.equal(hash(src),build.worker,'Worker does not match build.json');
 assert.equal(hash(html),build.entry,'Room does not match build.json');
 assert(html.includes('id="lobby"')&&html.includes('id="workspaceRooms"'));
 const files=new Map();
 for(const [name,value] of Object.entries(assets)){
   assert(/^\/reparty\/[\w.-]+$/.test(name));
   const bytes=Buffer.from(value,/\.(?:woff2|webp|png|jpg)$/.test(name)?'base64':'utf8');
   files.set(name,bytes);
 }
 for(const item of build.files)assert.equal(hash(files.get(item.file)),item.sha256,item.file);
 for(const script of ['-app.js','-room.js','-room.css']){
   const matches=[...files.keys()].filter(f=>f.endsWith(script)&&html.includes(f));
   assert.equal(matches.length,1,'Expected current '+script);
 }
 return {routes,build,html,files};
}
function simulate(ids){
 const guest=new URL(location.href).searchParams.get('guest')==='1';
 const added=Date.now(),members=['Ellis','Mira','Kai','Liv'].map((name,i)=>({user_id:i?'member'+i:guest?'visitor':'viewer',name}));
 const make=(id,name,people,age)=>({id,name,people,last_used:new Date(added-age*60000).toISOString(),is_default:id===ids.shared});
 const rooms=[
   make(ids.shared,'Movie Night',4,0),make(ids.list,'Indie Weekend',2,12),
   make(ids.code,'Late show',0,780),make('012345670055','Friends & family <Sunday> 🎬',0,3720),
   make('012345670066','NightShiftScreeningWithAVeryLongUnbrokenRoomNameForWrapChecks',1,4),
   make('012345670077','Sunday matinée',0,2),make(ids.extra,'Extra screening',0,1)
 ];
 const state=window.qaLobby={calls:[],clipboard:[],blockCopy:false,fail:null,empty:false,delay:null,rooms};
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{async writeText(text){
  if(state.blockCopy)throw new DOMException('Fixture clipboard disabled','NotAllowedError');
  state.clipboard.push(text);
 }}});
 const create=window.supabase.createClient;
 const copyRoom=r=>({
   room:{id:r.id,name:r.name,revision:1,settings:{},playback:{item_id:null,video_id:null,playing:false,position:0,updated_at:new Date().toISOString()},playlists:[{id:'p',name:'Watch together',items:[]}]},
   members,messages:[],server_time:new Date().toISOString()
 });
 window.supabase.createClient=(...args)=>{
  const client=create(...args),original=client.rpc;
  client.rpc=(name,params={})=>{
   const {p_action:action,p_data:data={},p_room:room}=params;
   if(!['reparty_lobby_action','reparty_action','reparty_guest'].includes(name))return original(name,params);
   state.calls.push({name,action,room,offset:data.offset,mode:data.mode,title:data.name});
   return (async()=>{
    if(state.delay?.action===action){
      const ms=state.delay.ms;state.delay=null;await new Promise(r=>setTimeout(r,ms));
    }
    if(state.fail?.action===action){
      const message=state.fail.message;state.fail=null;return {error:{message}};
    }
    if(action==='default')return {data:{id:ids.shared}};
    if(action==='list'){
     const available=state.empty?[]:rooms;
     // A duplicate at the next page boundary exercises deduplication while
     // activity shifts the order of rooms during a directory refresh.
     const result=data.offset===0?available.slice(0,4):available.slice(data.offset-1);
     return {data:{rooms:structuredClone(result),has_more:data.offset===0&&available.length>4,server_time:new Date().toISOString()}};
    }
    if(action==='create'){
     if(guest)return {error:{message:'Please log in to create a room.'}};
     const title=(data.name||'').trim();
     if(!title)return {error:{message:'Choose a room name.'}};
     rooms.unshift(make(ids.created,title,1,0));
     return {data:{id:ids.created}};
    }
    if(action==='leave')return {data:{ok:true}};
    if(action==='join'||action==='snapshot'){
     const entry=rooms.find(r=>r.id===room);
     if(!entry)return {error:{message:'Room not found.'}};
     if(room===ids.shared&&!guest)return original(name,params);
     return {data:structuredClone(copyRoom(entry))};
    }
    return original(name,params);
   })();
  };
  return client;
 };
}
const vendor='('+mock.toString()+')('+JSON.stringify(clips)+');('+simulate.toString()+')('+JSON.stringify(ids)+');';
const shell='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}dialog{inset:0;border:0;padding:0;max-width:none;max-height:none}iframe{display:block;width:100vw;height:100dvh;border:0}</style><dialog id="repo-reparty" open><nav class="repo-section-nav" hidden><button data-nav="collection"></button></nav><iframe allow="autoplay;fullscreen" src="/reparty/?embedded=1"></iframe></dialog><script>window.posts=[];addEventListener("message",e=>{if(e.origin===location.origin&&e.data?.type==="repo-reparty-rooms")posts.push(e.data.rooms)})</script>';
async function open(browser,app,{width,height,guest,embed,reduced}){
 const mobile=width<=600||height<=450;
 const ctx=await browser.newContext({serviceWorkers:'block',offline:true,viewport:{width,height},deviceScaleFactor:1,
  isMobile:mobile,hasTouch:mobile,reducedMotion:reduced?'reduce':'no-preference'});
 const page=await ctx.newPage(),errors=[];
 page.setDefaultTimeout(4500);page.on('pageerror',e=>errors.push(e.message.slice(0,140)));
 await ctx.routeWebSocket('**/*',socket=>socket.close());
 await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),p=url.pathname;
   if(p.startsWith('/rest/v1/rpc/'))return route.abort();
   if(req.method()==='GET'){
    if(url.origin===origin){
      if(p==='/shell')return route.fulfill({contentType:'text/html',body:shell});
      if(p==='/reparty/'||p==='/reparty/index.html')return route.fulfill({contentType:'text/html',body:app.html});
      if(p==='/reparty/config.js')return route.fulfill({contentType:'text/javascript',body:'export const config={url:location.origin,key:"offline-only"}'});
      if(p==='/vendor/supabase.js')return route.fulfill({contentType:'text/javascript',body:vendor});
      if(p==='/account-assets/avatar-v2/catalog.json')return route.fulfill({path:path.join(repo,p)});
      if(p==='/api/reparty-profiles')return route.fulfill({json:{profiles:[]}});
      if(p==='/reparty/search')return route.fulfill({json:{ok:true,results:[],items:[]}});
      if(p==='/preview/summit.jpg')return route.fulfill(art);
      if(app.files.has(p))return route.fulfill({contentType:types[path.extname(p)],body:app.files.get(p)});
      if(/^\/(?:reparty\/)?[\w.-]+\.(?:m?js|css)$/.test(p)){
       const source=path.join(app.routes,p);
       if(fs.existsSync(source))return route.fulfill({path:source});
      }
    }
    if(url.hostname==='i.ytimg.com'){
     const clip=clips.find(c=>p==='/vi/'+c.video_id+'/mqdefault.jpg');
     if(clip)return route.fulfill(art);
    }
   }
   errors.push('Unmocked '+req.method()+' '+p.slice(0,110));return route.abort();
 });
 try{
  await page.goto(origin+(embed?'/shell':guest?'/reparty/?guest=1&room='+ids.shared:'/reparty/?embedded=1'));
  const frame=embed?page.frames()[1]:page.mainFrame();
  if(guest){
   await frame.locator('#auth[open] #guestName').fill('Guest');
   await frame.locator('#guestForm button').click();
  }
  await frame.waitForFunction(()=>window.repoRepartyPlayer?.getState().room==='Movie Night'&&document.querySelectorAll('#participants .person').length===4);
  await frame.evaluate(()=>document.fonts.ready);
  return {ctx,page,frame,errors};
 }catch(e){await ctx.close();throw e;}
}
module.exports={load,open,ids,origin};
