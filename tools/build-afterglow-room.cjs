'use strict';
// Offline transform of the verified deployed Studio player. No credentials,
// network calls or publication. The old immutable URLs remain valid.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const hash = data => require('node:crypto').createHash('sha256').update(data).digest('hex');
const pin = 'b1a693bb77bb3106d5801b144010b5aa81dbc7592f1560b33b748541b1b5e0ce';
const entryPin = 'bad97f4e8efd1c278f5a4ecc5f7871f407736203c50e98096992365becbc840c';
const fontPin = '8f0d4877beac82c6ff9ebc3ea7192e5e711aec7dd6dce36fb82f1461544c4a46';
const oldIcon = '../assets/reparty/reparty-tv.svg';
function artwork(repo=path.resolve(__dirname,'..')){
  // Use the reviewed mark generator without executing browser event handlers.
  const renderer=path.join(repo,'desktop/renderer');
  const source=fs.readFileSync(path.join(renderer,'afterglow.js'),'utf8').replaceAll('\r','');
  const body=source.slice(source.indexOf(' const stroke='),source.indexOf(' const setMatrix='));
  assert.equal(hash(body),'33c1bd3232cbbdc430d030cb9a0999708db09e5a91e9e3e6e4c643b1f410ed0e','Review the static mark generator before rebuilding');
  const logo=require('node:vm').runInNewContext(body+'\nlogo',Object.create(null),{timeout:1000});
  return {logo,font:fs.readFileSync(path.join(renderer,'assets/manrope.woff2'))};
}
function constant(source, name) {
  const prefix = 'const ' + name + '=';
  const lines = source.split('\n').filter(line=>line.startsWith(prefix));
  assert.equal(lines.length, 1, 'Expected a unique '+name+' constant');
  return JSON.parse(lines[0].slice(prefix.length, -1));
}
function once(text, from, to) {
  const start=text.indexOf(from);
  assert(start>=0 && start===text.lastIndexOf(from), 'Unexpected room source');
  return text.slice(0,start)+to+text.slice(start+from.length);
}
function binary(file, text) {
  return Buffer.from(text,file.endsWith('.woff2')?'base64':'utf8');
}
const hook=' if(Object.hasOwn(lowPowerAssets,url.pathname)){';
// Only entries already in the immutable map reach this clause. Do not
// intercept arbitrary SVG requests, change old URLs or add Worker routes.
const media=String.raw`
  if(url.pathname.endsWith(".svg")||url.pathname.endsWith(".woff2")){
   const font=url.pathname.endsWith(".woff2"), value=lowPowerAssets[url.pathname];
   const body=head?null:font?Uint8Array.from(atob(value),c=>c.charCodeAt(0)):value;
   return new Response(body,{headers:{"Content-Type":font?"font/woff2":"image/svg+xml; charset=utf-8","Cache-Control":"public,max-age=31536000,immutable","X-Content-Type-Options":"nosniff"}});
  }`;
function build(source,{logo,font}){
  assert.equal(hash(source),pin,'Rebase against the latest reviewed room Worker');
  assert.equal(hash(font),fontPin,'Use the approved Manrope variable font');
  const original=constant(source,'guestEntry'),assets=constant(source,'lowPowerAssets');
  assert.equal(hash(original),entryPin);
  assert.equal(Object.keys(assets).length,40);
  const additions={},files=[],changes=[];
  function add(data,kind){
    const sha256=hash(data);
    const file='/reparty/studio-'+sha256.slice(0,16)+'-'+kind;
    assert(!Object.hasOwn(assets,file)&&!Object.hasOwn(additions,file));
    additions[file]=Buffer.isBuffer(data)?data.toString('base64'):data;
    files.push({file,sha256,bytes:Buffer.byteLength(data)});
    return file;
  }
  const fontURL=add(font,'manrope.woff2');
  const full=add(logo(512,false,'ag512'),'afterglow.svg');
  const header=add(logo(36,false,'ag36'),'header.svg');
  const favicon=add(logo(26,false,'ag26'),'favicon.svg');
  const css=fs.readFileSync(path.join(__dirname,'afterglow-room.css'),'utf8').replaceAll('\r','').trim()
    .replace('MANROPE_FONT',fontURL).replace('AFTERGLOW_FULL',full);
  assert(!/visibility:\s*hidden|MANROPE_FONT|AFTERGLOW_FULL/.test(css));
  let html=once(original,'content="#143e35"','content="#080a10"');
  assert.equal(html.split(oldIcon).length,4);
  html=once(html,'href="'+oldIcon+'"','href="'+favicon+'"');
  html=once(html,'id="roomBrand"><img src="'+oldIcon+'"','id="roomBrand"><img src="'+header+'"');
  html=once(html,oldIcon,full);
  for(const [kind,expected] of [['room.css',0],['app.js',2],['room.js',1]]){
    const active=Object.keys(assets).filter(k=>k.endsWith('-'+kind)&&original.includes(k));
    assert.equal(active.length,1);
    const from=active[0],old=assets[from];
    assert.equal(old.split(oldIcon).length-1,expected);
    const next=expected?old.replaceAll(oldIcon,full):old+'\n'+css+'\n';
    if(expected)assert.equal(next.replaceAll(full,oldIcon),old,'Only the fallback image should change');
    assert(!next.includes('reparty-tv'));
    const to=add(next,kind);
    html=once(html,from,to);
    changes.push({from,to});
  }
  assert(!html.includes('reparty-tv'));
  let worker=once(source,'const guestEntry='+JSON.stringify(original),'const guestEntry='+JSON.stringify(html));
  const oldMap='const lowPowerAssets='+JSON.stringify(assets);
  worker=once(worker,oldMap,oldMap.slice(0,-1)+','+JSON.stringify(additions).slice(1));
  worker=once(worker,hook,hook+media);
  const merged=constant(worker,'lowPowerAssets');
  assert.equal(constant(worker,'guestEntry'),html);
  assert.deepEqual(merged,{...assets,...additions});
  assert.equal(constant(worker,'guestLogin'),constant(source,'guestLogin'));
  const restore=once(once(once(worker,hook+media,hook),
    'const lowPowerAssets='+JSON.stringify(merged),oldMap),
    'const guestEntry='+JSON.stringify(html),'const guestEntry='+JSON.stringify(original));
  assert.equal(hash(restore),pin,'Unexpected edits outside the entry, asset map or typed media response');
  const manifest={previous:pin,worker:hash(worker),bytes:Buffer.byteLength(worker),entry:hash(html),
    guestLogin:hash(constant(source,'guestLogin')),preserved:Object.keys(assets).length,changes,files};
  return {worker,manifest,html,additions,original,assets};
}
// Also update the two login buttons served on the guest routes. Preserve
// every other login byte, including the user's music preference handling.
function withLogin(result){
  const {worker,manifest}=result;
  const before=constant(worker,'guestLogin');
  const icon=manifest.files.find(f=>f.file.endsWith('-favicon.svg')).file;
  const old=oldIcon.slice(2);
  assert.equal(before.split(old).length,3);
  const after=before.replaceAll(old,icon);
  assert.equal(after.replaceAll(icon,old),before);
  new (require('node:vm').Script)(after);
  const next=once(worker,'const guestLogin='+JSON.stringify(before),'const guestLogin='+JSON.stringify(after));
  assert.equal(constant(next,'guestLogin'),after);
  return {...result,worker:next,manifest:{...manifest,worker:hash(next),bytes:Buffer.byteLength(next),guestLogin:hash(after)}};
}
function save({worker,manifest},out) {
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'room-worker.mjs'),worker);
  fs.writeFileSync(path.join(out,'build.json'),JSON.stringify(manifest,null,2)+'\n');
}
module.exports={hash,pin,constant,binary,build,save,artwork,withLogin};
if(require.main===module){
  const [file,dest,repo]=process.argv.slice(2);
  assert(file&&dest,'Pass the reviewed Worker input, scratch output directory and optionally the repository root.');
  const result=withLogin(build(fs.readFileSync(file,'utf8'),artwork(repo)));
  save(result,dest);
  console.log(result.manifest);
}
