'use strict';
// Rebuild both surfaces from the verified portal Worker. Keep the upstream
// fallback pages, existing hashed assets and Electron entry tags intact.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel));
const text=rel=>read(rel).toString().replaceAll('\r','');
const digest=b=>createHash('sha256').update(b).digest('hex');
const name=(file,data)=>`/rc041-studio-${digest(data).slice(0,16)}-${file}`;
const once=(s,from,to)=>{assert(s.includes(from)&&s.indexOf(from)===s.lastIndexOf(from),'Missing or repeated anchor '+from.slice(0,65));return s.replace(from,()=>to)};
const base='abc8dba7fb63d3bccb875122235d6fb46ca81a1c73e44ce0fbf0a6a9da50ac05';
const font='/rc041-studio-8f0d4877beac82c6-manrope.woff2';
const workspace='/rc041-studio-498fcc25f743fdee-workspaces.js',community='/rc041-studio-0f29e26649e47d18-community-ui.js';
function adaptWorkspace(body,intro,hover,icon){
 function section(a,b,js){
  const start=body.indexOf('// '+a+'\n'),stop=body.indexOf('// '+b+'\n',start+1);
  assert(start>=0&&stop>start,a);
  body=body.slice(0,start)+'// '+a+'\n'+js.trim()+'\n\n;\n'+body.slice(stop);
 }
 section('repo-reparty-intro.js','repo-reparty.js',intro);
 section('repo-reparty-hover.js','repo-pane-resize.js',hover);
 return body.replaceAll('/assets/reparty/reparty-tv.svg',icon)
  .replace('Attach the existing TV/C morph','Attach Afterglow');
}
function packaged(scripts,binaries,core){
 const royal=require('../desktop/tools/royal-build.cjs');
 const manifest=royal.verifyDirectory();
 const dir=path.join(root,'desktop/royal-ui');
 const write=(f,bytes)=>fs.writeFileSync(path.join(dir,f),bytes);
 for(const key of ['nextWorkspaces','nextCommunity']){
  const before=manifest[key],after=scripts[key];
  const file=path.basename(before);
  assert(/^rc041-studio-[a-f0-9]{16}-(?:community-ui|workspaces)\.js$/.test(file));
  const next=name(file.slice(30),after);
  assert.equal(before.slice(31),next.slice(31));
  if(next===before)continue;
  assert(!fs.existsSync(path.join(dir,next)));
  fs.renameSync(path.join(dir,before),path.join(dir,next));
  write(next,after);
  manifest.files[manifest.files.indexOf(before)]=next;
  manifest[key]=next;
  delete manifest.sha256[before];
  manifest.sha256[next]=digest(after);
 }
 for(const [filename,bytes] of Object.entries(binaries)){
  if(!manifest.files.includes(filename))manifest.files.push(filename);
  write(filename,bytes);manifest.sha256[filename]=digest(bytes);
 }
 write('assets.json',JSON.stringify(manifest)+'\n');
 royal.verifyDirectory();
 fs.writeFileSync(path.join(root,'desktop/renderer/afterglow.js'),core);
}
async function build(folder,update){
 const previous=path.resolve(folder,'previous.mjs');
 const s=fs.readFileSync(previous,'utf8');assert.equal(digest(s),base,'Require the last reviewed Worker');
 const server=(await import(pathToFileURL(previous).href)).default;
 const load=async key=>{
  const r=await server.fetch(new Request('https://repocompany.uk'+key),{});
  assert.equal(r.status,200);const data=await r.text();
  assert.equal(key,name(key.slice(31),data));return data;
 };
 const pagesSource=s.slice(s.indexOf('var currentPages = ')+19,s.indexOf(';\nvar safeMethods'));
 const pages=JSON.parse(pagesSource);assert.equal(pages.length,3);
 const additions={},prints={},packed={};
 function asset(file,data){
  const uri=name(file,data);additions[uri]=data;return uri;
 }
 function binary(file){
  const buf=read('assets/reparty/'+file);
  const uri=name(file,buf);prints[uri]=buf.toString('base64');return uri;
 }
 const icon=asset('afterglow.svg',text('assets/reparty/reparty-tv.svg'));
 const tiny=asset('afterglow-small.svg',text('assets/reparty/afterglow-small.svg'));
 const files=['afterglow.webp','afterglow-wide.webp'],waves=files.map(binary);
 const desktop=files.map(f=>{
  const p='/account-assets/toolshed/'+f;
  packed[p]=read('assets/reparty/'+f);
  return p;
 });
 assert(s.includes(font));
 const src=text('repo-reparty-intro.js');
 const core=src.split(' // Room entrance only.')[0]+'})();\n';
 assert(!core.includes('function play(')&&core.includes('window.repoRepartyHover='));
 function intro(paths){
  return files.reduce((js,file,i)=>once(js,'/assets/reparty/'+file,paths[i]),once(src,'/assets/reparty/afterglow.woff2',font));
 }
 const hover=text('repo-reparty-hover.js');
 const original=await load(workspace);
 const nextCommunity=(await load(community)).replaceAll('/assets/reparty/reparty-tv.svg',icon);
 const nextWorkspaces=adaptWorkspace(original,intro(waves),hover,icon);
 if(update)packaged({nextWorkspaces:adaptWorkspace(original,intro(desktop),hover,icon),nextCommunity},packed,core);
 const mapping={
  [workspace]:asset('workspaces.js',nextWorkspaces),
  [community]:asset('community-ui.js',nextCommunity),
  '/rc041-studio-f7754ba8fdef5d34-repo-reparty-intro.js':asset('repo-reparty-intro.js',intro(waves)),
  '/repo-reparty-hover.js?v=f2d2b1d9c106':asset('repo-reparty-hover.js',hover),
  '/repo-reparty.js?v=f113b3017ec8':asset('repo-reparty.js',text('repo-reparty.js').replaceAll('/assets/reparty/reparty-tv.svg',icon))
 };
 for(const file of ['/rc041-studio-21beb8af774928ff-guest-login-template.js','/rc041-studio-bf081e0ac05a309b-glide-login-template.js']){
  const login=await load(file);
  mapping[file]=asset('afterglow-login.js',once(login,'/assets/reparty/reparty-tv.svg',tiny));
 }
 for(const [from,to] of Object.entries(mapping)){
  let hit=0;
  for(let i=0;i<pages.length;i++)if(pages[i].includes(from)){
   hit++;pages[i]=once(pages[i],from,to);
  }
  assert(hit>0,'unused '+from);
 }
 const merged=`Object.assign(assets,${JSON.stringify(additions)});\nObject.assign(prints,${JSON.stringify(prints)});\nvar currentPages = ${JSON.stringify(pages)};`;
 const worker=once(s,'var currentPages = '+pagesSource+';',merged);
 const target=path.join(folder,'portal-candidate.mjs');
 fs.writeFileSync(target,worker);
 const fetchFile=(await import(pathToFileURL(target).href)).default.fetch;
 for(const [key,v] of Object.entries({...additions,...prints})){
  for(const method of ['GET','HEAD']){
   const res=await fetchFile(new Request('https://repocompany.uk'+key,{method}),{});
   assert.equal(res.status,200);
   const bytes=Buffer.from(await res.arrayBuffer());
   assert.equal(bytes.length,method==='GET'?(key in prints?Buffer.from(v,'base64'):Buffer.from(v)).length:0);
   if(method==='GET')assert.equal(key,name(key.slice(31),bytes));
  }
 }
 const sha=digest(worker);
 fs.writeFileSync(path.join(folder,'meta.json'),JSON.stringify({base,sha,pages,mapping,files:[...Object.keys(additions),...Object.keys(prints)]}));
 console.log('Verified portal',sha,Buffer.byteLength(worker),mapping[workspace]);
}
if(require.main===module)build(path.resolve(process.argv[2]),process.argv.includes('--desktop')).catch(e=>{console.error(e.message.slice(0,300),e.stack.split('\n').filter(x=>x.includes(' at ')).slice(0,4));process.exitCode=1});
