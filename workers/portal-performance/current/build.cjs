'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const sha=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
const root=path.resolve(__dirname,'../../..');
if(!process.env.RC_WEB_BUILD)throw Error('Set RC_WEB_BUILD to the reviewed portal input/output directory');
const file=name=>path.resolve(process.env.RC_WEB_BUILD,name),read=f=>fs.readFileSync(file(f),'utf8');
const base=read('previous-portal.mjs');
assert.equal(sha(base),'66a643eeeebe88ae3ff7b8683ee1e0c2ee440fdd4013c56e5fd3f56943f5e1c5');
const unpack=code=>Function(code.slice(code.indexOf('var assets = '),code.indexOf('var safeMethods = '))+';return {assets,documents,prints}')();
const prev=unpack(base);
function once(s,key,value){
 assert(s.indexOf(key)!==-1&&s.indexOf(key)===s.lastIndexOf(key),'Expected one '+key);
 return s.replace(key,()=>value);
}
const oldMenu='/rc041-studio-f47f3431959bac83-account-menu.js',browserMenu='/rc041-studio-4e443e0b3b4a293e-account-menu.js';
const webVersions=[
 [oldMenu,browserMenu],
 ['/rc041-studio-2b99805c885b7c57-account-menu.js',browserMenu],
 ['/rc041-studio-b4625b7a5c8f3377-portal-shell.js','/rc041-studio-fef4e251a1b05b30-portal-shell.js'],
 ['/rc041-studio-a456b7c97d519780-account-views.js','/rc041-studio-97bb72a2365fa69d-account-views.js'],
 ['/account-achievements.js?v=3c11a60a39a4','/rc041-studio-6eb71096d7571284-phone-account-achievements.js']
];
const before=prev.documents.map(d=>webVersions.reduce((p,[a,b])=>p.replace(a,b),d.after));
assert.equal(sha(before[0]),'dd12b32dbcd244ccaa224973cb2b1e5be6fe51b8d741a84ea1ae4597d7bb0b0d');
function build(){
 const royal=require('./royal.cjs');
 const assets={...royal.assets},prints={...royal.prints};
 require('../../../tools/build-web-login.cjs')(root,file('login'));
 let template=read('login/repo-login-template.js');
 for(const filename of fs.readdirSync(file('login/assets'))){
   const data=fs.readFileSync(file('login/assets/'+filename));
   const label=filename.startsWith('rc-glass')?'rc-glass'+path.extname(filename):filename.slice(17);
   const url='/rc041-studio-'+sha(data).slice(0,16)+'-'+label;
   if(label.startsWith('rc-glass'))assert(prev.assets['/rc041-studio-a3250dfd2ac38db7-identity.js'].includes(url)||prev.assets['/rc041-studio-f6343f7fe004b5af-login-template.js'].includes(url));
   else if(label.endsWith('.txt'))assets[url]=data.toString();
   else prints[url]=data.toString('base64');
   template=template.replaceAll('/assets/'+filename,url);
 }
 const controller=fs.readFileSync(path.join(root,'repo-login.js'),'utf8');
 const add=(name,contents)=>{
   const url='/rc041-studio-'+sha(contents).slice(0,16)+'-'+name;
   assets[url]=contents;return url;
 };
 const tpl=add('current-login-template.js',template),ctl=add('current-repo-login.js',controller);
 // Exact Cloudflare routes do not match query strings. Carry known public
 // invitations and install links to the same canonical launcher document.
 // Never relay arbitrary queries, credentials or URL fragments.
 const legacy=read('previous-login.js');
 assert.equal(sha(legacy),'9d6f0f26814b2314edf8b60bae3ddec5c7337f89ba4e9b6f346140948f67aa43');
 const link=/^\?(?:room=[a-f0-9]{12}|install=1|v=[a-z0-9._-]{1,40})$/i;
 const relay=String(link)+'.test(location.search)&&!location.hash&&["/","/app/","/Reparty"].includes(location.pathname)';
 const restore='<script>(()=>{const q=location.hash.slice(5);if(location.hash.startsWith("#rc58")&&'+String(link)+'.test(q)&&!location.search)history.replaceState(history.state,"",location.pathname+q)})();</script>';
 const fallback='if(document.documentElement.dataset.repoLauncher==="true"||/Electron|Repo[ -]?Company|repo-launcher/i.test(navigator.userAgent)){\n'+legacy+
   '\n}else if('+relay+'){\nlocation.replace(location.pathname+"#rc58"+location.search);\n}else{\n'+
   template+'\n'+once(controller,'state.ready||(!companion&&!!state.character)','state.ready')+'\n}\n';
 new vm.Script(fallback);
 fs.writeFileSync(file('alternate-login.js'),fallback);
 const pages=before.map((h,i)=>{
   let p=(i===2?h:royal.prepare(h));
   if(i!==2)assert(p.includes('-account-silk.js'),'Royal markup missing');
   p=once(p,'/rc041-studio-f6343f7fe004b5af-login-template.js',tpl);
   p=once(p,i===2?'/rc041-studio-17e64613534d54e1-phone-repo-login.js':'/rc041-studio-04ec109bb387116f-repo-login.js',ctl);
   return once(p,'</head>',restore+'</head>');
 });
 for(const [k,v] of Object.entries({...assets,...prints})){
   assert(k.startsWith('/rc041-'),k);
   if(prev.assets[k]===v){delete assets[k];continue}
   if(prev.prints[k]===v){delete prints[k];continue}
   assert(!(prev.assets[k]||prev.prints[k]),'immutable collision '+k);
   if(k.endsWith('.js'))new vm.Script(v,{filename:k});
 }
 const tail='    return new Response(page, { headers });';
 const rewrite=[
  '    if (match && page.includes('+JSON.stringify(browserMenu)+') && !/Electron|Repo[ -]?Company|repo-launcher/i.test(request.headers.get("User-Agent") || "")) {',
  '      page = currentPages[documents.indexOf(match)];',
  '      headers.set("X-Repo-Portal", "Current-058");',
  '      headers.set("Cache-Control", "private, no-cache, must-revalidate");',
  '      if (!/(?:^|,)\\s*(?:User-Agent|\\*)\\s*(?:,|$)/i.test(headers.get("Vary") || "")) headers.append("Vary", "User-Agent");',
  '    }',tail
 ].join('\n');
 let code=once(base,'var documents = ','Object.assign(assets,'+JSON.stringify(assets)+');\nvar documents = ');
 code=once(code,'var safeMethods = ','Object.assign(prints,'+JSON.stringify(prints)+');\nvar currentPages = '+JSON.stringify(pages)+';\nvar safeMethods = ');
 code=once(code,tail,rewrite);
 code=once(code,'"Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });\n    }\n    const asset = assets[url.pathname];',
 '"Content-Type": url.pathname.endsWith(".woff2") ? "font/woff2" : url.pathname.endsWith(".png") ? "image/png" : "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });\n    }\n    const asset = assets[url.pathname];');
 code=once(code,'"Content-Type": url.pathname.endsWith(".svg")','"Content-Type": url.pathname.endsWith(".html") ? "text/html; charset=utf-8" : url.pathname.endsWith(".txt") ? "text/plain; charset=utf-8" : url.pathname.endsWith(".svg")');
 const checked=unpack(code);
 assert.deepEqual(checked.documents,prev.documents);
 assert.deepEqual(checked.assets,{...prev.assets,...assets});
 assert.deepEqual(checked.prints,{...prev.prints,...prints});
 return {code,pages,assets,prints,fallback,tpl,ctl};
}
module.exports={before,prev,base,sha,read,file,build,unpack};
if(require.main===module){
 const {code,pages,assets,prints,tpl,ctl}=build();
 const gzip=require('node:zlib').gzipSync(Buffer.from(code)).length;
 console.log('Gzip size',gzip,'assets',Object.keys(assets).length,'prints',Object.keys(prints).length,'sha',sha(code));
 assert(gzip<10*1024*1024);
 fs.writeFileSync(file('portal-candidate.mjs'),code);
 fs.writeFileSync(file('candidate.json'),JSON.stringify({sha:sha(code),tpl,ctl,files:Object.keys({...assets,...prints}),pages},null,1));
}
