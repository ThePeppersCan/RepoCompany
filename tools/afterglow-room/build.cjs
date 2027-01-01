'use strict';
// Patch the reviewed Studio worker on an offline machine. Retain immutable
// historical assets, entry paths, guest login and all provider integrations.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {hash,constant,save}=require('../build-afterglow-room.cjs');
const removal=require('./patch.cjs');
const pin='03df70dba6c16c5a25db597415ca0227615d76c52d9a1ce1eacd8f18a803c4b0';
const entry='1ca6ac088b8018e6c1e5af786a82cd0d6a1bcc1c0362763368c5d8fd2694ac7f';
const login='104910a3cdd639f4dd113b40eea9638c371482caa4cac608e2a038c639dcf057';
const bytes=file=>fs.readFileSync(path.join(__dirname,file));
const css=file=>bytes(file).toString('utf8').replaceAll('\r','').trim();
function once(text,old,next){
 const start=text.indexOf(old);
 assert(start>=0 && start===text.lastIndexOf(old),'Unexpected number of anchors for '+old.slice(0,44));
 return text.slice(0,start)+next+text.slice(start+old.length);
}
function build(source) {
 assert.equal(hash(source),pin,'Rebase against the latest reviewed player before publishing');
 const old=constant(source,'lowPowerAssets'),original=constant(source,'guestEntry');
 assert.equal(Object.keys(old).length,47);
 assert.equal(hash(original),entry);
 assert.equal(hash(constant(source,'guestLogin')),login);
 const additions={},files=[],changes=[];
 function add(kind,body){
  const sha256=hash(body),file='/reparty/studio-'+sha256.slice(0,16)+'-'+kind;
  assert(!Object.hasOwn(old,file)&&!Object.hasOwn(additions,file));
  additions[file]=Buffer.isBuffer(body)?body.toString('base64'):body;
  files.push({file,sha256,bytes:Buffer.byteLength(body)});
  return file;
 }
 function active(kind){
  const hits=Object.keys(old).filter(k=>k.endsWith('-'+kind)&&original.includes(k));
  assert.equal(hits.length,1);
  return hits[0];
 }
 const appFile=active('app.js'),roomFile=active('room.js'),styleFile=active('room.css');
 let {app,room}=removal(old[appFile],old[roomFile]);
 app=once(app,'Add a YouTube, Suno or VDO.Ninja link to the room playlist.','Add or play a video to get started.');
 app=once(app,'Use Add link to share a YouTube, Suno or VDO.Ninja link.','Select Add link to queue a video.');
 app=once(app,'Paste a YouTube, Suno or VDO.Ninja stream link.','Paste a supported video or stream link.');
 app=once(app,"$('startRoom').textContent = first ? 'Play first track' : 'Add link';",
  `$('startRoom').textContent = first ? 'Play first track' : 'Add link';
  $('startRoom').dataset.action = first ? 'play' : 'add';`);
 for(const label of ['Join shared room','Retry connection']){
  const token="$('startRoom').textContent='"+label+"';";
  app=once(app,token,`delete $('startRoom').dataset.action;${token}`);
 }
 room=once(room,"'YouTube, Suno or VDO.Ninja link'","'Video or stream link'");
 // Background resync can set hidden=true again. Only a real change of
 // playback state should bring the title and controls back over the video.
 room=once(room,` attr(play,['data-playing','disabled'],wake);
 attr($('enablePlayback'),['hidden'],wake);
 attr($('emptyScreen'),['hidden'],wake);`,` function wakeOnChange(node,attributeFilter){
  watch(node,{attributes:true,attributeFilter,attributeOldValue:true},records=>{
   if(records.some(r=>r.oldValue!==node.getAttribute(r.attributeName)))wake();
  });
 }
 wakeOnChange(play,['data-playing','disabled']);
 wakeOnChange($('enablePlayback'),['hidden']);
 wakeOnChange($('emptyScreen'),['hidden']);`);
 // The new panel is a static, opaque gradient. No cover blur or colour sampling.
 const scene=room.match(/  \/\/ The desktop drawer sits beside the player\.[\s\S]+?(?=  const externalPlayer=)/);
 assert(scene&&scene[0].length<600&&scene[0].includes('--scene'));
 room=once(room,scene[0],'');
 let html=once(original,'YouTube, Suno or VDO.Ninja link</label>','Video or stream link</label>');
 html=once(html,'Paste a YouTube, Suno or VDO.Ninja link…','Paste a link…');
 let flow=css('flow.css');
 for(const file of ['haze.webp','silk.webp']){
  const art=bytes(file);
  assert.equal(art.subarray(8,12).toString(),'WEBP');
  flow=once(flow,"url('"+file+"')","url('"+add(file,art)+"')");
 }
 const style=[old[styleFile],css('theme.css'),flow,css('removal.css'),css('transitions.css'),''].join('\n');
 for(const [from,kind,value] of [[styleFile,'room.css',style],[appFile,'app.js',app],[roomFile,'room.js',room]]){
  const to=add(kind,value);
  html=once(html,from,to);changes.push({from,to});
 }
 const oldMap='const lowPowerAssets='+JSON.stringify(old);
 const newMap=oldMap.slice(0,-1)+','+JSON.stringify(additions).slice(1);
 const newHTML='const guestEntry='+JSON.stringify(html),oldHTML='const guestEntry='+JSON.stringify(original);
 const hook=' if(Object.hasOwn(lowPowerAssets,url.pathname)){';
 const image=`
  if(url.pathname.endsWith(".webp")){
   return new Response(head?null:Uint8Array.from(atob(lowPowerAssets[url.pathname]),c=>c.charCodeAt(0)),{headers:{"Content-Type":"image/webp","Cache-Control":"public,max-age=31536000,immutable","X-Content-Type-Options":"nosniff"}});
  }`;
 assert(!Object.keys(old).some(k=>k.endsWith('.webp')));
 const worker=once(once(once(source,oldMap,newMap),oldHTML,newHTML),hook,hook+image);
 assert.equal(hash(once(once(once(worker,hook+image,hook),newHTML,oldHTML),newMap,oldMap)),pin);
 assert.equal(hash(constant(worker,'guestLogin')),login);
 assert.equal(constant(worker,'guestEntry'),html);
 assert.deepEqual(constant(worker,'lowPowerAssets'),{...old,...additions});
 const manifest={previous:pin,worker:hash(worker),bytes:Buffer.byteLength(worker),entry:hash(html),guestLogin:login,preserved:Object.keys(old).length,changes,files};
 return {worker,manifest,html,additions,original,assets:old};
}
module.exports={build,pin,login};
if(require.main===module){
 const [priorFile,dir]=process.argv.slice(2);
 assert(priorFile&&dir,'Supply the reviewed previous player module and a private output directory.');
 const result=build(fs.readFileSync(priorFile,'utf8'));
 save(result,dir);
 console.log(result.manifest.worker);
}
