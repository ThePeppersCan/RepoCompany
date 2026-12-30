'use strict';
// Preserve the reviewed 0.1.42 and Studio assets for open sessions. This
// release also handles the phone entry and authenticated Craftydd playtime.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const [portalDir,playerDir,previous,destination,refresh,scenic,quality,ambient,clean,dock,align,winter,lookup,themeRelease,newYearRelease] = process.argv.slice(2).map(p=>path.resolve(p));
if (!destination || [portalDir,playerDir,previous,refresh,scenic,quality,ambient,clean,dock,align,winter,lookup,themeRelease,newYearRelease].includes(destination)) throw Error('Usage: node studio-build.cjs <portal-optimized> <reparty-publish> <previous Studio release> <new directory> [Studio refresh] [scenic release] [quality release] [ambient release] [clean release] [dock release] [align release] [winter release] [lookup release] [theme release] [New Year release]');
const roomSrc=path.resolve(__dirname,'../../reparty/tools');
const read=file=>fs.readFileSync(file,'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
function write(name,text){
 const file=path.join(destination,name);
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);
}
const source=(dir,file)=>read(path.join(dir,file)).replace(/\r\n/g,'\n');
function once(s,a,b) {
 assert.equal(s.split(a).length,2,'Missing or duplicate marker '+a.slice(0,80));
 return s.replace(a,()=>b);
}
function data(s,id){
 const prefix='const '+id+'=';
 return JSON.parse(s.split('\n').find(row=>row.startsWith(prefix)).trim().slice(prefix.length,-1));
}
function edit(s,id,value) {
 const line=s.split('\n').find(row=>row.startsWith('const '+id+'='));
 return once(s,line,'const '+id+'='+JSON.stringify(value)+';');
}
const portal=read(path.join(portalDir,'site.mjs')),player=read(path.join(playerDir,'room-worker.mjs'));
assert.equal(hash(portal),'89227f7c0eed87b0efad8b47220bc7589155b0f438e79978b2dfb887f5951808');
assert.equal(hash(player),'ff3baebc7b5aa4f60896a01404ee605f9f44251cbecec22e83b4a4c35a128639');
const documents=data(portal,'documents'),assets=data(portal,'assets'),scripts=data(player,'lowPowerAssets');
// Cached Studio pages still need the exact files their entry points reference.
// Merge just those immutable assets. Rebuild the current entry points from source.
function retain(file,field,digest,target,dir=previous) {
 const worker=read(path.join(dir,file));
 assert.equal(hash(worker),digest,'Previous Studio release has changed: '+file);
 for(const [name,content] of Object.entries(data(worker,field))){
  if(!name.startsWith('/rc041-studio-')&&!name.startsWith('/reparty/studio-'))continue;
  assert(name.includes('-'+hash(content).slice(0,16)+'-'));
  target[name]=content;
 }
}
retain('portal/site.mjs','assets','503aaae99631e6b63c744892c17fec720a9b38caeb5fd9e9a48267d50a746029',assets);
retain('player/room-worker.mjs','lowPowerAssets','584e64a286f1b5ba06d2dc53562956dd93973b66063f2d782f9290b85f64f8be',scripts);
if(refresh){
 retain('portal/site.mjs','assets','d6ebcbd5a7954047d3837ffad5fe113287d8883dc0d8a7295d8875a51bf38430',assets,refresh);
 retain('player/room-worker.mjs','lowPowerAssets','fe06d4a1aa33bb84f9a0c378cef15adfbd132e8726ffa5bc382a05eff9391b3b',scripts,refresh);
}
if(scenic)retain('player/room-worker.mjs','lowPowerAssets','a05109bd5cd8c386a1d030bdf15540fabf9ce15f1f8b3cd9305c49af355afe33',scripts,scenic);
if(quality)retain('player/room-worker.mjs','lowPowerAssets','a191b0417ce2f4561582f02bfb23d38e6e21f67dfc179c290cbb1f2351a00cbf',scripts,quality);
if(ambient)retain('player/room-worker.mjs','lowPowerAssets','ded4b7f446d7e64827925328ceac273055986bd23ad64e4be2da121160cc5f20',scripts,ambient);
if(clean)retain('player/room-worker.mjs','lowPowerAssets','492bde3b7f50976609a14ff6008f7cc00bf669ee89dca0d12592b2dc6f063e37',scripts,clean);
if(dock)retain('player/room-worker.mjs','lowPowerAssets','ce83b00f3a655ee20fe70665ed71f729d18a6a377b9c1040dcbea3cf6d780e54',scripts,dock);
if(align){
 retain('portal/site.mjs','assets','ec411404d14ba1762a792a92529b3cfdfffc32262f08d6f807c95b2434f0b4f4',assets,align);
 retain('player/room-worker.mjs','lowPowerAssets','dff6d828c1ad4a0b929c97e88d90ec9321ca9296db86358b24cb290524875e7b',scripts,align);
}
if(winter)retain('player/room-worker.mjs','lowPowerAssets','608f240c971e89d509a676068e386b17e67d4ac15c6bce8325ce769c0b6de806',scripts,winter);
if(lookup){
 retain('portal/site.mjs','assets','aba55b7d3ec805f40a3cf023a46837a3edfd42a3643c1de8a1b03c6ec8c1d5ee',assets,lookup);
 retain('player/room-worker.mjs','lowPowerAssets','feb0564b282e110159e7d20bb02bb0b8327e8d812c3c9963ed1b17c2a2eac179',scripts,lookup);
}
if(themeRelease)retain('portal/site.mjs','assets','839ac2d2e273454dafc2619129c712c25f1f9b2c1c042bf669d07a5fbff68951',assets,themeRelease);
if(newYearRelease)retain('portal/site.mjs','assets','456e72559bb1f5682a05bd21448c246ed7a8733833cf09f5de43b8f3f954d175',assets,newYearRelease);
const report={portal:{},reparty:{}};
function asset(side,file,contents) {
 const digest=hash(contents);
 const key=(side==='portal'?'/rc041-':'/reparty/')+'studio-'+digest.slice(0,16)+'-'+file;
 (side==='portal'?assets:scripts)[key]=contents;
 report[side][key]=digest;
 return key;
}
// Replace the intro inside the workspace bundle before it is hashed. The
// independent TV hover rig still uses createMotion from the same source.
function updateWorkspace(bundle) {
 const from=bundle.indexOf('// repo-reparty-intro.js\n'),to=bundle.indexOf('// repo-reparty.js\n',from);
 assert(from>=0 && to>from,'Missing workspace intro');
 return once(bundle,bundle.slice(from,to),'// repo-reparty-intro.js\n'+source(__dirname,'../../repo-reparty-intro.js')+'\n;\n');
}
require('./no-frames.cjs')({documents,assets,asset,once,updateWorkspace});
const css=asset('portal','collection.css',['studio.css','studio-room.css','winter.css','winter-settings.css','newyear.css'].map(file=>source(__dirname,file)).join('\n'));
const themeCode=['fireworks.js','winter.js','winter-settings.js','newyear.js'].map(file=>source(__dirname,file)).join('\n;\n');
const snowTiles=require('./snow-tiles.cjs')({hash,write});
const js=asset('portal','collection.js',source(__dirname,'studio.js')+'\n;(() => {\n'+once(themeCode,'/* snow-tiles */ []',JSON.stringify(snowTiles))+'\n})();\n');
for(const doc of documents){
 doc.after=once(doc.after,'</head>','<link rel="stylesheet" href="'+css+'"></head>');
 doc.after=once(doc.after,'</body>','<script defer src="'+js+'"></script></body>');
}
require('./phone-profile.cjs')({documents,assets,asset,once});
const config=JSON.parse(read(path.join(portalDir,'wrangler.json')));
config.routes.push({pattern:'https://repocompany.uk/app/',zone_name:'repocompany.uk'});
const gallery=require('./craftydd-scenes.cjs')({portal,documents,assets,asset,hash,once,write});
// Publish the recording through the static binding. Use the same dashboard
// mixer source as the unpacked launcher, without inlining audio in JS.
let mixer=source(__dirname,'../../dashboard-audio.js');
const musicUrls=[];
for(const [recording,name] of [['audio/atlasaudio-winter-ambience-625744.mp3','winter-ambience'],['audio/new-years-day.mp3','newyear']]){
 const bytes=fs.readFileSync(path.join(__dirname,'../..',recording));
 const musicUrl='/rc041-'+hash(bytes).slice(0,16)+'-shelf-'+name+'.mp3';
 write('portal/shelf'+musicUrl,bytes);
 musicUrls.push(musicUrl);
 mixer=once(mixer,recording,musicUrl);
}
const marker='].includes(url.pathname)) {\n      const image=await env.SHELF.fetch(request);';
const withAudio=once(gallery,marker,','+[...musicUrls,...snowTiles.map(tile=>tile.url)].map(url=>JSON.stringify(url)).join(',')+marker);
const shell=Object.keys(assets).find(key=>key.endsWith('-portal-shell.js') && documents[0].after.includes(key));
const oldMixer=assets[shell].split('// dashboard-audio.js\n')[1]?.split('\n;\n// repo-game-loader.js')[0];
assert(oldMixer && !oldMixer.includes('// repo-game-loader.js'),'Missing dashboard mixer');
const updated=asset('portal','portal-shell.js',once(assets[shell],oldMixer,mixer));
for(const doc of documents.slice(0,2)) doc.after=once(doc.after,shell,updated);
require('./startup-build.cjs')({documents:documents.slice(0,2),assets,asset,once});
const nextPortal=require('./craftydd-playtime.cjs')(edit(edit(withAudio,'assets',assets),'documents',documents),config,once);
write('portal/site.mjs',nextPortal);
write('portal/wrangler.json',JSON.stringify(config,null,2)+'\n');
fs.cpSync(path.join(portalDir,'shelf'),path.join(destination,'portal','shelf'),{recursive:true});
let html=data(player,'guestEntry');
const baseline=Object.keys(scripts).find(s=>s.startsWith('/reparty/low-power-')&&s.endsWith('-app.js'));
let app=scripts[baseline];
const fullscreen=asset('reparty','fullscreen.js',source(roomSrc,'../fullscreen.mjs'));
app=once(app,'./fullscreen.mjs?v=8a3541de0c90',fullscreen);
const levels=asset('reparty','watch-levels.mjs',source(roomSrc,'../watch-levels.mjs'));
app=once(app,'./watch-levels.mjs?v=8a3541de0c90',levels);
app=once(app,'const meter = levelMeter();','const meter = levelMeter(portrait);');
app=once(app,'paintLevel(meter, memberTimes.get(m.user_id) || 0, m.name);',
  'if (memberTimes.has(m.user_id)) paintLevel(meter, memberTimes.get(m.user_id), m.name);');
// Retain versioned assets for open sessions. New rooms render the original
// profile pictures and characters with no cosmetic frame layer.
const profileName='low-power-382303bf47a0878d-profiles.js';
const profiles=scripts['/reparty/'+profileName];
const frameCode=profiles.match(/    element\.classList\.toggle\('has-avatar-frame',[\s\S]*?    frame\?\.querySelector\('canvas'\)\?\.remove\(\);\n/);
assert(frameCode,'Missing frame render block');
app=once(app,'./'+profileName,asset('reparty','profiles.js',once(profiles,frameCode[0],'')));
html=once(html,'  <link rel="stylesheet" href="../avatar-frames.css?v=73a4bc00ddbc">','');
html=once(html,'  <script src="../avatar-frames.js?v=0011f9b6614d"></script>','');
app=once(app,'li.append(cover, copy, options);','li.append(cover, copy, options);\n    window.repoStudio?.item(li,item);');
app=once(app,'if (playbackChanged) applyPlayback().catch(error => notify(friendly(error)));','if (playbackChanged) applyPlayback().catch(error => notify(friendly(error)));\n  window.repoStudio?.sync(room);');
app=once(app,'roomId = null; room = null; playerVideo = null; blocked = false;','roomId = null; room = null; playerVideo = null; blocked = false;\n  window.repoStudio?.sync(null);');
app=require(path.join(roomSrc,'viewer-controls.cjs'))(app);
const search=asset('reparty','video-search.mjs',source(roomSrc,'video-search.mjs'));
app="import { installVideoSearch } from '"+search+"';\n"+app;
// Use the room's current session and existing add path, including room
// permissions, active playlist selection and server-side queue validation.
app=once(app,"onForm('addVideo', async () => {",`
const videoSearch = installVideoSearch({
  token: () => accessToken, parseVideo,
  add: item => addToQueue(item), error: e => notify(friendly(e))
});
onForm('addVideo', () => addToQueue());
async function addToQueue(selection) {`);
app=once(app,"const input = $('videoUrl').value.trim();",`const input = selection?.id || $('videoUrl').value.trim();
  if (!selection && await videoSearch.submit(input)) return;`);
app=once(app,'} else title = await metadata(id);','} else title = selection?.title || await metadata(id);');
app=once(app,"notify('Added to your shared playlist.');\n});","notify('Added to your shared playlist.');\n}");
app=once(app,'window.repoStudio?.sync(null);','window.repoStudio?.sync(null);\n  videoSearch.reset();');
const theme=asset('reparty','room.css',['studio.css','home.css','levels.css','viewer-controls.css','video-search.css'].map(file=>source(roomSrc,file)).join('\n'));
const behavior=asset('reparty','room.js',source(roomSrc,'studio.js')+'\n'+source(roomSrc,'home.js'));
app=require(path.join(roomSrc,'queue-filter.cjs'))(app);
const moduleName=asset('reparty','app.js',app);
html=once(html,'</head>','  <link rel="stylesheet" href="'+theme+'">\n</head>');
html=once(html,'<script type="module" src="'+path.basename(baseline)+'">','<script defer src="'+behavior+'"></script><script type="module" src="'+moduleName+'">');
const {url,key}=JSON.parse(source(__dirname,'../../dashboard-config.json'));
const nextPlayer=once(edit(edit(player,'guestEntry',html),'lowPowerAssets',scripts),
 'export default {fetch:guestPlayer};',source(roomSrc,'search-api.mjs')+`
export default { fetch(request,env) {
 if (new URL(request.url).pathname === '/reparty/search') {
   return searchYouTube(request,env,${JSON.stringify({url,key})});
 }
 return guestPlayer(request);
} };`);
write('player/room-worker.mjs',nextPlayer);
write('player/wrangler.json',read(path.join(playerDir,'wrangler.json')));
write('optimized/reparty/index.html',html);
for (const [file,text] of Object.entries(scripts))write('optimized'+file,text);
report.pages=documents.map(d=>hash(d.after));report.entry=hash(html);report.workers=[hash(nextPortal),hash(nextPlayer)];
write('manifest.json',JSON.stringify(report,null,2)+'\n');
console.log('Portal + Reparty Studio',Object.keys(report.portal),Object.keys(report.reparty));
