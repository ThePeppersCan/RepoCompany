'use strict';
// Apply only to the reviewed Current build. Retain its known native and
// upstream fallbacks and share its immutable art, type and dashboard assets.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const sha=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
const root=path.resolve(__dirname,'../../..');
if(!process.env.RC_WEB_BUILD)throw Error('Set RC_WEB_BUILD to the reviewed portal input/output directory');
const file=name=>path.resolve(process.env.RC_WEB_BUILD,name), read=name=>fs.readFileSync(file(name),'utf8');
const source=name=>fs.readFileSync(path.join(root,name),'utf8');
const base=read('previous-portal.mjs');
assert.equal(sha(base),'dc63fe687db81db9fa985b0b314cff3de49283f6a64881cd767bcc5aa471241e');
const unpack=code=>Function(code.slice(code.indexOf('var assets = '),code.indexOf('var safeMethods = '))+';return {assets,documents,prints,currentPages}')();
const prev=unpack(base),before=prev.currentPages;
const prior={tpl:'/rc041-studio-3d49dfec6a5b8390-current-login-template.js',ctl:'/rc041-studio-70602f16c8078883-current-repo-login.js'};
function once(s,key,value){
 assert(s.indexOf(key)!==-1&&s.indexOf(key)===s.lastIndexOf(key),'Expected one '+key.slice(0,74));
 return s.replace(key,()=>value);
}
const originals=[read('access-short.html'),read('access.html')];
assert.deepEqual(originals.map(sha),['13e0f07a645b1af0788966ed556070d8612fdf998d5c29089a1aefa639db2f64','b35ddd9e10e263fe6b0ec8ae5b2819aa01c4d5adb6f4105d9b14426c40c74429']);
function build(){
 const assets={},paths=[];
 require('../../../tools/build-web-login.cjs')(root,file('dist'));
 for(const name of fs.readdirSync(file('dist/assets'))){
  const data=fs.readFileSync(file('dist/assets/'+name));
  const label=name.startsWith('rc-glass')?'rc-glass'+path.extname(name):name.slice(17);
  const url='/rc041-studio-'+sha(data).slice(0,16)+'-'+label;
  assert(base.includes(url),'Asset not part of Current '+url);
  paths.push(['/assets/'+name,url]);
 }
 const add=(name,contents)=>{
   for(const [from,to] of paths)contents=contents.replaceAll(from,to);
   const url='/rc041-studio-'+sha(contents).slice(0,16)+'-glide-'+name;
   assert(!prev.assets[url]&&!prev.prints[url]);
   if(name.endsWith('.js'))new vm.Script(contents,{filename:name});
   assets[url]=contents;return url;
 };
 const tpl=add('login-template.js',read('dist/repo-login-template.js')),ctl=add('repo-login.js',source('repo-login.js'));
 let access=source('account-access.html');
 for(const name of ['repo-current-access.css','repo-current-access.js','repo-account-access.js']){
   const url=add(name,name.startsWith('repo-current')?read('dist/'+name):source(name));
   access=once(access,'/'+name,url);
 }
 const pages=before.map(p=>once(once(p,prior.tpl,tpl),prior.ctl,ctl));
 const legacy=read('previous-alternate.js');
 assert.equal(sha(legacy),'ad36ff82320d9d7474d9a261119e58e79e6a49dec64337937733816f10ab661b');
 const guest=text=>once(text,'state.ready||(!companion&&!!state.character)','state.ready');
 const fallback=once(once(legacy,prev.assets[prior.tpl],assets[tpl]),guest(prev.assets[prior.ctl]),guest(assets[ctl]));
 new vm.Script(fallback);
 const hook='    const upstream2 = url.pathname';
 const route=[
  '    if (url.pathname === "/account-access" || url.pathname === "/account-access/") {',
  '      const response = await fetch(request);',
  '      if (request.method !== "GET" || response.status !== 200 || !response.headers.get("Content-Type")?.startsWith("text/html")) return response;',
  '      const original = await response.clone().text();',
  '      if (!'+JSON.stringify(originals)+'.includes(original)) return response;',
  '      const headers = new Headers(response.headers);',
  '      for (const name of ["content-encoding","content-length","etag","last-modified","content-md5"]) headers.delete(name);',
  '      const csp = headers.get("Content-Security-Policy");',
  '      if (csp) headers.set("Content-Security-Policy", csp.replace("style-src \'self\'","font-src \'self\'; media-src \'self\'; style-src \'self\'"));',
  '      headers.set("Cache-Control","private, no-store");',
  '      headers.set("X-Repo-Portal","Glide-059");',
  '      return new Response('+JSON.stringify(access)+',{headers});',
  '    }',hook
 ].join('\n');
 let code=once(base,'var documents = ','Object.assign(assets,'+JSON.stringify(assets)+');\nvar documents = ');
 code=once(code,'var currentPages = '+JSON.stringify(before)+';','var currentPages = '+JSON.stringify(pages)+';');
 code=once(code,'"X-Repo-Portal", "Current-058"','"X-Repo-Portal", "Glide-059"');
 code=once(code,hook,route);
 const checked=unpack(code);
 assert.deepEqual(checked.documents,prev.documents);
 assert.deepEqual(checked.assets,{...prev.assets,...assets});
 assert.deepEqual(checked.prints,prev.prints);
 assert.deepEqual(checked.currentPages,pages);
 return {code,pages,assets,fallback,tpl,ctl,access};
}
function write(){
 const {code,pages,assets,tpl,ctl,access,fallback}=build();
 const gzip=require('node:zlib').gzipSync(Buffer.from(code)).length;
 console.log('Gzip size',gzip,'assets',Object.keys(assets).length,'sha',sha(code));
 assert(gzip<10*1024*1024);
 fs.writeFileSync(file('alternate-login.js'),fallback);
 fs.writeFileSync(file('portal-candidate.mjs'),code);
 fs.writeFileSync(file('candidate.json'),JSON.stringify({sha:sha(code),tpl,ctl,files:Object.keys(assets),pages,access},null,1));
}
module.exports={root,before,prev,base,sha,read,file,build,unpack,originals,write};
if(require.main===module)write();
