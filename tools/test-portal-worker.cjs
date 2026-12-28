'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const [base,dir]=process.argv.slice(2);
const read=file=>fs.readFileSync(file,'utf8');
const sha=b=>createHash('sha256').update(b).digest('hex');
const data=(text,name)=>JSON.parse(text.split('\n').find(line=>line.startsWith('const '+name+'=')).trim().slice(7+name.length,-1));
async function check(){
  const prior=read(base),code=read(path.join(dir,'site.mjs'));
  const report=JSON.parse(read(path.join(dir,'build.json'))),config=JSON.parse(read(path.join(dir,'wrangler.json')));
  assert.equal(sha(prior),report.base);assert.equal(sha(code),report.output);
  assert.deepEqual(config.services,[{binding:'HOME',service:'repocompany-comp-run'}]);
  assert.equal(config.assets.binding,'SHELF');
  assert.equal(config.routes.some(r=>r.pattern==='https://repocompany.uk/reparty/*'),false);
  const original=data(prior,'documents'),updated=data(code,'documents'),assets=data(prior,'assets');
  const built=data(code,'assets');
  assert.deepEqual(updated.map(d=>d.before),original.map(d=>d.before));
  const host='https://repocompany.uk';
  const originHeaders={'content-type':'text/html; charset=utf-8','content-security-policy':"frame-ancestors 'self'",'x-frame-options':'SAMEORIGIN','cache-control':'private','etag':'origin'};
  let input, calls=[];
  const fallback=async()=>{calls.push('origin');return new Response(input,{headers:originHeaders});};
  const scope=vm.createContext({fetch:fallback,Headers,Request,Response,URL,Uint8Array,atob});
  vm.runInContext(code.replace('export default {','globalThis.portal = {'),scope);
  const env={
    HOME:{fetch:async()=>{calls.push('home');return new Response(input,{headers:originHeaders});}},
    SHELF:{fetch:async req=>{
      const img=path.basename(new URL(req.url).pathname);
      return new Response(req.method==='HEAD'?null:fs.readFileSync(path.join(dir,'shelf',img)),{headers:{'content-type':'image/webp'}});
    }}
  };
  const request=(route,method='GET')=>scope.portal.fetch(new Request(host+route,{method}),env);
  let pages=0;
  for(const route of config.routes.map(r=>r.pattern.slice(host.length)).filter(r=>!r.startsWith('/rc041-'))){
    for(const [i,doc]of original.entries()){
      input=doc.before;calls=[];
      const res=await request(route.replace('*','Settings')+'?test=1');
      assert.deepEqual(calls,[route==='/'?'home':'origin']);
      const body=await res.text();
      assert.equal(body,updated[i].after);
      assert.equal(res.headers.get('content-security-policy'),originHeaders['content-security-policy']);
      assert.equal(res.headers.get('x-frame-options'),'SAMEORIGIN');assert.equal(res.headers.get('etag'),null);
      assert.match(res.headers.get('cache-control'),/no-cache/);
      for(const name of ['repo-web-game.js','repo-login.js','dashboard-service.js','game-scenes.js']){
        const ref=[...doc.after.matchAll(/<script src="([^"]+)"/g)].find(m=>m[1].includes(name))?.[1];
        if(name==='game-scenes.js'){
          const bundle=Object.keys(report.fresh).find(url=>url.endsWith('-collection.js'));
          assert.ok(body.includes(bundle)&&built[bundle].includes(assets[ref.split('?')[0]]),'Preserve game catalogue in collection bundle');
        }else assert.ok(ref&&body.includes(ref),'Preserve '+name);
      }
      pages++;
    }
  }
  input='future upstream document';
  assert.equal(await (await request('/')).text(),input);
  assert.equal(await (await request('/Reparty','POST')).text(),input);
  const paths=new Map([...Object.entries(assets).map(([route,body])=>[route,sha(body)]),...Object.entries(report.fresh)]);
  for(const {name} of Object.values(report.inventory))paths.set(name,null);
  calls=[];
  for(const [route,digest]of paths){
    const res=await request(route);
    assert.equal(res.status,200);
    assert.match(res.headers.get('cache-control'),/immutable/);
    const body=Buffer.from(await res.arrayBuffer());
    if(digest)assert.equal(sha(body),digest);
    else {assert.ok(route.includes(sha(body).slice(0,16)));assert.equal(body.subarray(8,12).toString(),'WEBP');}
    const head=await request(route,'HEAD');
    assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
  }
  assert.equal(calls.length,0);
  console.log('PASS',pages,'dashboard route checks, fallback, unchanged access and game scripts, headers and',paths.size,'old and new asset pairs.');
}
check().catch(e=>{console.error(String(e.stack).slice(0,950));process.exitCode=1;});
