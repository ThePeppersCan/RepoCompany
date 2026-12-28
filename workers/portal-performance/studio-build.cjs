'use strict';
// Build from the reviewed 0.1.42 worker pair. Older browser sessions keep all
// their versioned dependencies, and neither the route list nor the bindings change.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const [portalDir,playerDir,previous,destination] = process.argv.slice(2).map(p=>path.resolve(p));
if (!destination || [portalDir,playerDir,previous].includes(destination)) throw Error('Usage: node studio-build.cjs <portal-optimized> <reparty-publish> <previous Studio release> <new directory>');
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
function retain(file,field,digest,target) {
 const worker=read(path.join(previous,file));
 assert.equal(hash(worker),digest,'Previous Studio release has changed: '+file);
 for(const [name,content] of Object.entries(data(worker,field))){
  if(!name.startsWith('/rc041-studio-')&&!name.startsWith('/reparty/studio-'))continue;
  assert(name.includes('-'+hash(content).slice(0,16)+'-'));
  target[name]=content;
 }
}
retain('portal/site.mjs','assets','503aaae99631e6b63c744892c17fec720a9b38caeb5fd9e9a48267d50a746029',assets);
retain('player/room-worker.mjs','lowPowerAssets','584e64a286f1b5ba06d2dc53562956dd93973b66063f2d782f9290b85f64f8be',scripts);
const report={portal:{},reparty:{}};
function asset(side,file,contents) {
 const digest=hash(contents);
 const key=(side==='portal'?'/rc041-':'/reparty/')+'studio-'+digest.slice(0,16)+'-'+file;
 (side==='portal'?assets:scripts)[key]=contents;
 report[side][key]=digest;
 return key;
}
const css=asset('portal','collection.css',source(__dirname,'studio.css')+'\n'+source(__dirname,'studio-room.css'));
const js=asset('portal','collection.js',source(__dirname,'studio.js'));
for(const doc of documents){
 doc.after=once(doc.after,'</head>','<link rel="stylesheet" href="'+css+'"></head>');
 doc.after=once(doc.after,'</body>','<script defer src="'+js+'"></script></body>');
}
const nextPortal=edit(edit(portal,'assets',assets),'documents',documents);
write('portal/site.mjs',nextPortal);
write('portal/wrangler.json',read(path.join(portalDir,'wrangler.json')));
fs.cpSync(path.join(portalDir,'shelf'),path.join(destination,'portal','shelf'),{recursive:true});
let html=data(player,'guestEntry');
const baseline=Object.keys(scripts).find(s=>s.startsWith('/reparty/low-power-')&&s.endsWith('-app.js'));
let app=scripts[baseline];
const fullscreen=asset('reparty','fullscreen.js',source(roomSrc,'../fullscreen.mjs'));
app=once(app,'./fullscreen.mjs?v=8a3541de0c90',fullscreen);
app=once(app,'li.append(cover, copy, options);','li.append(cover, copy, options);\n    window.repoStudio?.item(li,item);');
app=once(app,'if (playbackChanged) applyPlayback().catch(error => notify(friendly(error)));','if (playbackChanged) applyPlayback().catch(error => notify(friendly(error)));\n  window.repoStudio?.sync(room);');
app=once(app,'roomId = null; room = null; playerVideo = null; blocked = false;','roomId = null; room = null; playerVideo = null; blocked = false;\n  window.repoStudio?.sync(null);');
const theme=asset('reparty','room.css',source(roomSrc,'studio.css'));
const behavior=asset('reparty','room.js',source(roomSrc,'studio.js'));
const moduleName=asset('reparty','app.js',app);
html=once(html,'</head>','  <link rel="stylesheet" href="'+theme+'">\n</head>');
html=once(html,'<script type="module" src="'+path.basename(baseline)+'">','<script defer src="'+behavior+'"></script><script type="module" src="'+moduleName+'">');
const nextPlayer=edit(edit(player,'guestEntry',html),'lowPowerAssets',scripts);
write('player/room-worker.mjs',nextPlayer);
write('player/wrangler.json',read(path.join(playerDir,'wrangler.json')));
write('optimized/reparty/index.html',html);
for (const [file,text] of Object.entries(scripts))write('optimized'+file,text);
report.pages=documents.map(d=>hash(d.after));report.entry=hash(html);report.workers=[hash(nextPortal),hash(nextPlayer)];
write('manifest.json',JSON.stringify(report,null,2)+'\n');
console.log('Portal + Reparty Studio',Object.keys(report.portal),Object.keys(report.reparty));
