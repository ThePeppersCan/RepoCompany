'use strict';
// Build a successor to the reviewed Afterglow room without replacing its
// player, public asset URLs, login or Worker request handler.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {hash,constant,save}=require('../build-afterglow-room.cjs');
const pin='3f5b9178ea0b361a183a707814168b77ff1fc0e33070dd32aada60f5581fdd43';
const entry='6d64c29cfe5c9890378e4b5817cc0180fd7d0dfd2b71016998be2ab6be7a87d1';
const login='104910a3cdd639f4dd113b40eea9638c371482caa4cac608e2a038c639dcf057';
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replaceAll('\r','').trim();
function once(src,target,replacement){
 const i=src.indexOf(target);
 assert(i>=0&&i===src.lastIndexOf(target),'Unexpected source around '+target.slice(0,50));
 return src.slice(0,i)+replacement+src.slice(i+target.length);
}
function build(source){
 assert.equal(hash(source),pin,'Review and rebase onto current Studio version first');
 const assets=constant(source,'lowPowerAssets'),original=constant(source,'guestEntry');
 assert.equal(Object.keys(assets).length,52);
 assert.equal(hash(original),entry);
 assert.equal(hash(constant(source,'guestLogin')),login);
 const additions={},files=[],changes=[];
 const slice=original.match(/<dialog id="lobby"[\s\S]+?<\/dialog>/)?.[0];
 const template=read('lobby.html');
 const ids=s=>Array.from(s.matchAll(/\bid="([^"]+)"/g),m=>m[1]).sort();
 assert.deepEqual(ids(template),ids(slice));
 let html=once(original,slice,template);
 function change(kind,edit){
  const current=Object.keys(assets).filter(p=>p.endsWith('-'+kind)&&original.includes(p));
  assert.equal(current.length,1);
  const from=current[0],body=edit(assets[from]),sha256=hash(body);
  const to='/reparty/studio-'+sha256.slice(0,16)+'-'+kind;
  assert(!Object.hasOwn(assets,to));
  html=once(html,from,to);
  files.push({file:to,sha256,bytes:Buffer.byteLength(body)});
  changes.push({from,to});
  additions[to]=body;
 }
 change('room.css',source=>{
  const css=read('lobby.css');
  for(const match of (template+css).matchAll(/\/reparty\/studio-[\w.-]+/g))assert(Object.hasOwn(assets,match[0]));
  return source+'\n'+css+'\n';
 });
 change('app.js',source=>{
  // Mark the active listing independently of the transient disabled state
  // during Join. Preserve the full directory for pagination and the host.
  let app=once(source,"if(r.id===roomId){button.textContent='Current room';","if(r.id===roomId){item.classList.add('in-room');button.textContent='Current room';");
  app=once(app,"node('button','Join room')","node('button','Join')");
  app=once(app,"'No rooms open yet. Start one below and invite your friends.'","'No rooms open yet.'");
  app=once(app,"'Join another room or create one.'","''");
  for(const label of ['r.people','data.members.length','latestMembers.length']){
   const start='${'+label+'} ';
   app=once(app,start+'listening',start+'watching');
  }
  // Clear an obsolete list error without clearing an unrelated form error.
  app=once(app,'async function loadRooms(more=false) {',
   "let directoryError='';\nasync function loadRooms(more=false) {");
  app=once(app,'    lobbyOffset+=data.rooms.length;',`    if(directoryError && $('lobbyError').textContent===directoryError) $('lobbyError').textContent='';
    directoryError='';
    lobbyOffset+=data.rooms.length;`);
  app=once(app,"if(request===lobbyRequest){$('lobbyError').textContent=friendly(error);",
   "if(request===lobbyRequest){$('lobbyError').textContent=directoryError=friendly(error);");
  // A rejected join leaves the previous membership. Offer that room again
  // immediately, instead of waiting for the next directory refresh.
  app=once(app,"  const data = await rpc('join', {}, code);",`  let data;
  try { data = await rpc('join', {}, code); }
  catch (error) {
    if(ticket===generation && !roomId){
      setConnected(false,'Not connected');
      const row=$('roomDirectory').querySelector('.in-room');
      if(row){
        row.classList.remove('in-room');
        const button=row.querySelector('button');
        button.textContent='Join';
        button.disabled=false;
      }
    }
    throw error;
  }`);
  return app;
 });
 const before='const lowPowerAssets='+JSON.stringify(assets);
 const after=before.slice(0,-1)+','+JSON.stringify(additions).slice(1);
 const prior='const guestEntry='+JSON.stringify(original);
 const next='const guestEntry='+JSON.stringify(html);
 const worker=once(once(source,before,after),prior,next);
 assert.equal(hash(once(once(worker,after,before),next,prior)),pin);
 assert.equal(hash(constant(worker,'guestLogin')),login);
 assert.equal(constant(worker,'guestEntry'),html);
 assert.deepEqual(constant(worker,'lowPowerAssets'),{...assets,...additions});
 const manifest={previous:pin,worker:hash(worker),bytes:Buffer.byteLength(worker),entry:hash(html),guestLogin:login,preserved:Object.keys(assets).length,changes,files};
 return {worker,manifest,html,additions};
}
module.exports={build,pin,login};
if(require.main===module){
 const [file,dir]=process.argv.slice(2);
 assert(file&&dir,'Supply the previous player module and a private destination directory');
 const result=build(fs.readFileSync(file,'utf8'));
 save(result,dir);
 console.log(result.manifest.worker);
}
