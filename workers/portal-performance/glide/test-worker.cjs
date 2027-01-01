'use strict';
const {originals,prev,read,file,sha,unpack}=require('./build.cjs');
const fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const spec=JSON.parse(require('./build.cjs').read('candidate.json')),code=read('portal-candidate.mjs'),extracted=unpack(code);
const origin='https://repocompany.uk',desktop='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36';
const mobile='Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 Version/18.3 Mobile/15E148 Safari/604.1';
const windows=v=>desktop+' repo-company-launcher/0.1.'+v+' Electron/44.7.0';
const live=process.argv.includes('--live'),get=async (p,agent=desktop,method='GET')=>fetch(origin+p,{method,headers:{'User-Agent':agent},cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(35000)});
assert.equal(sha(code),spec.sha);
const types={'.js':'javascript','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.css':'text/css','.svg':'image/svg+xml','.html':'text/html','.txt':'text/plain'};
async function checkFiles(request){
 const assets=spec.files;
 for(let n=0;n<assets.length;n+=5)await Promise.all(assets.slice(n,n+5).map(async p=>{
   const expected=extracted.assets[p]?Buffer.from(extracted.assets[p]):Buffer.from(extracted.prints[p],'base64');
   assert(p.includes(sha(expected).slice(0,16)),p+' hash');
   for(const method of ['GET','HEAD']){
    const r=await request(p,desktop,method);assert.equal(r.status,200,p);
    assert(r.headers.get('content-type').includes(types[require('path').extname(p)]),p+' '+r.headers.get('content-type'));
    assert.match(r.headers.get('cache-control'),/immutable/);
    const raw=Buffer.from(await r.arrayBuffer());assert.equal(sha(raw),sha(method==='GET'?expected:''),p+' body');
   }
 }));
 console.log('PASS',assets.length*2,'immutable fetches and headers');
}
async function local(){
 const serve=(await import(pathToFileURL(file('portal-candidate.mjs')).href)).default.fetch;
 const root=require('node:path').resolve(__dirname,'../../../desktop'),royal=require('../../../desktop/lib/royal-portal.cjs').createRoyalPortal(root);
 let up;
 const response=async()=>new Response(up,{headers:{'Content-Type':'text/html; charset=UTF-8','vary':'Accept-Encoding','ETag':'before','Content-Security-Policy':"default-src 'none'; style-src 'self'"}});
 const request=async (p,agent=desktop,method='GET')=>serve(new Request(origin+p,{method,headers:{'user-agent':agent}}),{HOME:{fetch:response}});
 const original=global.fetch;global.fetch=response;
 try{
   for(const [i,d] of prev.documents.entries()){
     const p=['/','/Account/Library','/app/'][i];
     for(const agent of [desktop,mobile,'Mozilla/5.0 Firefox/141.0',windows(55),windows(57),windows(58),windows(59),desktop+' Electron/44.7.0','']){
       up=d.before;
       const r=await request(p,agent);
       assert.equal(r.status,200);assert(!r.headers.has('etag'));
       const s=await r.text();
       const native=/Electron/.test(agent),changed=!native&&(agent!==''||i===2);
       assert.equal(sha(s),sha(changed?spec.pages[i]:i===2?d.after.replace('/rc041-studio-2b99805c885b7c57-account-menu.js','/rc041-studio-4e443e0b3b4a293e-account-menu.js').replace('/rc041-studio-b4625b7a5c8f3377-portal-shell.js','/rc041-studio-fef4e251a1b05b30-portal-shell.js').replace('/rc041-studio-a456b7c97d519780-account-views.js','/rc041-studio-97bb72a2365fa69d-account-views.js').replace('/account-achievements.js?v=3c11a60a39a4','/rc041-studio-6eb71096d7571284-phone-account-achievements.js'):d.after),p+' '+agent);
       if(changed)assert.match(r.headers.get('vary'),/User-Agent/i);
       if(native&&i!==2)assert(royal.prepare(s).includes('-account-silk.js'));
       if(changed&&i!==2)assert(s.includes('-account-silk.js')&&s.includes(spec.tpl)&&s.includes(spec.ctl));
     }
     up=d.before+'<!-- later upstream -->';
     assert.equal(sha(await (await request(p)).text()),sha(up));
   }
   assert.deepEqual(extracted.documents,prev.documents);
   for(const type of ['assets','prints']) for(const [p,v] of Object.entries(prev[type]))assert(sha(v)===sha(extracted[type][p]));
   console.log('PASS 27 UAs/routes including desktop 55, 57, 58, 59, 3 unknown-source fallbacks, all prior assets preserved');
   for(const [i,path] of ['/account-access','/account-access/'].entries()){
     up=originals[i];
     await checkAccount(request,path);
     up+='<!-- newer -->';assert.equal(sha(await (await request(path)).text()),sha(up));
   }
   await checkFiles(request);
 }finally{global.fetch=original}
}
async function checkAccount(request,path){
 const r=await request(path);
 assert.equal(r.status,200);
 assert.equal(sha(await r.text()),sha(spec.access));
 assert.match(r.headers.get('cache-control'),/no-store/);
 const policy=r.headers.get('content-security-policy');
 for(const type of ['font','media','style'])assert(policy.includes(type+"-src 'self'"));
 assert(!policy.includes('unsafe-inline'));
}
async function production(){
 await Promise.all([['/',desktop,0],['/',mobile,0],['/Account/Library',desktop,1],['/app/',mobile,2],['/Account/Toolshed',desktop,1],...([55,57,58,59].map(v=>['/',windows(v),0]))].map(async ([p,ua,i])=>{
  const r=await get(p,ua);assert.equal(r.status,200,p);
  const html=await r.text();
  assert.equal(sha(html),sha(ua.includes('Electron')?prev.documents[i].after:spec.pages[i]),p+' '+ua);
 }));
 await checkFiles(get);
 if(!process.argv.includes('--portal-only'))for(const p of ['/account-access','/account-access/','/account-access/?mode=recover'])await checkAccount(get,p);
 console.log('PASS live desktop and phone browser markup, signed-in dashboard routes and untouched native integration');
}
(live?production():local()).then(()=>fs.writeFileSync(file('worker-'+(live?'live':'candidate')+'.json'),JSON.stringify({sha:spec.sha,checks:spec.files.length*2,time:new Date().toISOString()}))).catch(e=>{console.error(e.message.slice(0,300),e.stack.split('\n').slice(-3));process.exitCode=1});
