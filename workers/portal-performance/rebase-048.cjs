'use strict';
// Apply only the 0.1.48 changes to the reviewed Dec 29 production portal.
// Supply the unbundled site.mjs, its original winter.js and a new output folder.
// The destination config is solely for wrangler deploy --dry-run --outdir dist.
// Promotion must retain the old static asset bundle, HOME and DASHBOARD_DB.
const fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const hash = data => require('node:crypto').createHash('sha256').update(data).digest('hex');
const [source, oldWinter, destination] = process.argv.slice(2).map(p=>path.resolve(p));
const read = file => fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
let site = read(source);
assert.equal(hash(site),'8371e77449a2cac343f7045ad3a2dd77259d881921f675a478c5e717623e381f','Unexpected source snapshot');
function once(s, from, to) {
  const at = s.indexOf(from);
  assert(at>=0 && s.lastIndexOf(from)===at, 'Missing or ambiguous marker '+from.slice(0,80));
  return s.slice(0,at)+to+s.slice(at+from.length);
}
function data(key){
  const prefix = 'const '+key+'=';
  const line = site.split('\n').find(l=>l.startsWith(prefix));
  const value = JSON.parse(line.slice(prefix.length,-1));
  return [value,()=>{ site=once(site,line,prefix+JSON.stringify(value)+';'); }];
}
const [documents, saveDocuments]=data('documents'), [assets,saveAssets]=data('assets');
const old = structuredClone(assets), added={};
const asset = (_side,file,body) => {
  const key='/rc041-studio-'+hash(body).slice(0,16)+'-'+file;
  assert(!assets[key] || assets[key]===body);
  assets[key]=body;added[key]=hash(body);return key;
};
const tiles=require('./snow-tiles.cjs')({hash,write(name,value){
  const key=name.slice('portal/shelf'.length);
  assert(key.startsWith('/rc041-')&&!assets[key]);assets[key]=value;added[key]=hash(value);
}});
function replaceAsset(doc,file,edit) {
  const matches=Object.keys(old).filter(k=>k.endsWith('-'+file)&&doc.after.includes(k));
  assert.equal(matches.length,1,file);
  const key=matches[0],body=edit(old[key]);
  doc.after=once(doc.after,key,asset('portal',file,body));
}
assert.equal(documents.length,3);
const desktop=documents.slice(0,2), phone=documents[2];
require('./startup-build.cjs')({documents:desktop,assets,asset,once});
const snow=once(read(path.join(__dirname,'winter.js')),'/* snow-tiles */ []',JSON.stringify(tiles));
for (const doc of desktop) replaceAsset(doc,'collection.js',body=>once(body,read(oldWinter).trim(),snow.trim()));
const inbox=require('./inbox-build.cjs');
replaceAsset(phone,'phone-repo-community.js',inbox.community);
replaceAsset(phone,'phone-repo-messaging.js',inbox.messaging);
phone.after=once(phone.after,'/achievement-service.js?v=56709de80b94',asset('portal','achievement-service.js',read(path.join(__dirname,'../../achievement-service.js'))));
for (const [k,v] of Object.entries(old)) assert.equal(assets[k],v,'modified '+k);
saveDocuments();saveAssets();
site=once(site,"'Content-Type':url.pathname.endsWith('.css')?", "'Content-Type':url.pathname.endsWith('.svg')?'image/svg+xml':url.pathname.endsWith('.css')?");
const rel=path.relative(destination,path.join(__dirname,'fast-api.mjs')).replaceAll('\\','/');
site="import {fastAPI} from "+JSON.stringify(rel.startsWith('.')?rel:'./'+rel)+";\n"+site;
site=once(site,'    const url=new URL(request.url);', "    const url=new URL(request.url);\n    if(url.pathname.startsWith('/api/'))return (await fastAPI(request,env)) || fetch(request);");
fs.mkdirSync(destination,{recursive:true});
const write=(name,value)=>fs.writeFileSync(path.join(destination,name),value);
write('site.mjs',site);
write('wrangler.json',JSON.stringify({name:'repocompany-portal-041',main:'site.mjs',compatibility_date:'2026-08-06'},null,2)+'\n');
write('manifest.json',JSON.stringify({source:hash(read(source)),portal:hash(site),pages:documents.map(d=>hash(d.after)),added,retained:Object.keys(old).length},null,2)+'\n');
console.log('Retained', Object.keys(old).length,'assets. Generated',Object.keys(added).length,'including',tiles.length,'snow tiles.');
