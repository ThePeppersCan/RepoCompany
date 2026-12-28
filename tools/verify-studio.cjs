'use strict';
// Verify the actual public response bytes, including dependencies for existing tabs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const dir=path.resolve(process.argv[2]),manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
const tests=new Map();
function field(source,id){
 const prefix='const '+id+'=';
 return JSON.parse(source.split('\n').find(line=>line.startsWith(prefix)).trim().slice(prefix.length,-1));
}
if(process.argv[3]!=='player'){
 const src=fs.readFileSync(path.join(dir,'portal/site.mjs'),'utf8');
 assert.equal(hash(src),manifest.workers[0]);
 if(manifest.pages.length===3)tests.set('/app/',{allowed:[manifest.pages[2]]});
 if(src.includes('const timeFiles=')){
   for(const [key,contents] of Object.entries(field(src,'timeFiles')))tests.set(key,{allowed:[hash(contents)],cache:'no-store'});
 }
 for(const slug of ['','Reparty','Craftydd','Account','Wibs','Wibsworth','CompRun','Morogue','VelmoraManager','VelmoraTales','Comp9','Moratales','KURE'])tests.set('/'+slug,{allowed:manifest.pages});
 for(const [key,contents] of Object.entries(field(src,'assets')))tests.set(key,{allowed:[hash(contents)]});
 for(const file of fs.readdirSync(path.join(dir,'portal/shelf'))){
  if(file.startsWith('rc041-'))tests.set('/'+file,{allowed:[hash(fs.readFileSync(path.join(dir,'portal/shelf',file)))],cache:'immutable'});
 }
}
if(process.argv[3]!=='portal'){
 const src=fs.readFileSync(path.join(dir,'player/room-worker.mjs'),'utf8');
 assert.equal(hash(src),manifest.workers[1]);
 for(const key of ['/reparty/?embedded=1','/reparty/?guest=1','/reparty/index.html?embedded=1'])tests.set(key,{allowed:[manifest.entry],cache:'no-store'});
 for(const [key,contents] of Object.entries(field(src,'lowPowerAssets')))tests.set(key,{allowed:[hash(contents)],cache:'immutable'});
 for(const [key,contents] of Object.entries(field(src,'guestFiles')))if(/app\.js|vdo-player|session-auth/.test(key))tests.set(key,{allowed:[hash(contents)]});
 tests.set('/repo-login.js?v=2df1e4f0fd3e',{allowed:[hash(field(src,'guestLogin'))]});
}
const checks=[...tests],failures=[];
async function run(){
 while(checks.length){
  const [key,{allowed,cache}]=checks.shift();
  for(let i=0;i<4;i++){
   try{
    const r=await fetch('https://repocompany.uk'+key,{redirect:key==='/Wibsworth'||key==='/reparty/index.html?embedded=1'?'follow':'manual',signal:AbortSignal.timeout(12000)});
    const digest=hash(Buffer.from(await r.arrayBuffer()));
    assert.equal(r.status,200);
    if(key.includes('-shelf-craftydd-'))assert.match(r.headers.get('content-type')||'',/^image\/webp\b/);
    if(key.endsWith('-shelf-winter-ambience.mp3'))assert.match(r.headers.get('content-type')||'',/^audio\/mpeg\b/);
    if(key==='/reparty/index.html?embedded=1')assert.equal(r.url,'https://repocompany.uk/reparty/?embedded=1');
    assert(allowed.includes(digest),'unexpected file '+digest);
    if(cache)assert(r.headers.get('cache-control')?.includes(cache),'cache policy');
    if(key==='/'||key==='/Reparty'||key.includes('studio-')||key.startsWith('/reparty/?'))console.log('Verified',key,digest.slice(0,16));
    break;
   }catch(err){
    if(i===3){failures.push(key);console.error('Failed',key,err.message.slice(0,150))}
    else await new Promise(resolve=>setTimeout(resolve,1500*(i+1)));
   }
  }
 }
}
Promise.all(Array.from({length:5},run)).then(()=>{console.log('Verified '+(tests.size-failures.length)+' of '+tests.size+' public responses');if(failures.length)process.exitCode=1});
