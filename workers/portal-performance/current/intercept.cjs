'use strict';
const {file,read,sha,before,prev}=require('./build.cjs'),assert=require('node:assert/strict');
const spec=JSON.parse(read('candidate.json'));
const mod='portal-candidate.mjs';
assert.equal(sha(read(mod)),spec.sha);
const origin='https://repocompany.uk';
async function intercept(context){
 const serve=(await import(require('node:url').pathToFileURL(file(mod)).href)).default.fetch;
 await context.route(origin+'/**',async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname;
  if(p==='/repo-login.js'&&url.search==='?v=2df1e4f0fd3e')return route.fulfill({contentType:'text/javascript',body:read('alternate-login.js')});
  if(spec.files.includes(p)){
   const r=await serve(new Request(req.url()),{});
   return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  }
  if(!url.search&&['/','/app/','/Account','/Wibs','/Morogue','/Reparty','/Account/Library','/Account/Friends'].includes(p)){
   const res=await route.fetch(),text=await res.text();
   const i=before.indexOf(text);
   if(text===spec.pages[0]||text===spec.pages[1]||text===spec.pages[2])return route.fulfill({response:res});
   if(i===-1)throw Error('Unexpected upstream '+p+' '+sha(text));
   const headers={...res.headers()};delete headers['content-length'];delete headers['content-encoding'];
   return route.fulfill({response:res,headers,body:spec.pages[i]});
  }
  return route.fallback();
 });
}
module.exports={intercept};
