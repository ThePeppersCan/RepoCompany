'use strict';
// Build the same narrowly routed dashboard Worker from a reviewed 041 snapshot.
// Never publish the older Pages checkout over the live portal.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { Script } = require('node:vm');
const sha = data => createHash('sha256').update(data).digest('hex');
const read = file => fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
const root = path.resolve(__dirname, '../..');
const changed = new Set(['dashboard-audio.js','avatar-frames.js','repo-reparty-hover.js',
  'repo-reparty-intro.js','repo-wibs-intro.js','repo-header-mascots.js','repo-wibsworth-logo.js','repo-workspace.js']);
const local = new Set(['dashboard-motion.js','repo-reparty.js']);
const css = /<link rel="stylesheet" href="([^"]+\.css\?v=[^"]+)">/g;
const js = /<script src="([^"]+\.js\?v=[^"]+)"><\/script>/g;
const bare = url => path.basename(url.split('?')[0]).replace(/^rc041-[\da-f]{16}-/,'');
async function build(source,cache,out){
  const snapshot = read(source);
  assert.equal(sha(snapshot),'f2f8df93aebe39db94be581b6f6320676e4da5c6e032a9e93f6d514bd31b737c',
    'The portal has changed. Compare the new release before rebuilding.');
  const lines=snapshot.split('\n');
  const assets=JSON.parse(lines[3].slice('const assets='.length,-1));
  const documents=JSON.parse(lines[4].slice('const documents='.length,-1));
  const fresh={};
  const previews=await require('./shelf.cjs')();
  const shelf=path.join(out,'shelf');
  fs.mkdirSync(shelf,{recursive:true});
  const inventory={};
  for(const [file,{data,...info}] of Object.entries(previews)){
    fs.writeFileSync(path.join(shelf,info.name.slice(1)),data);
    inventory[file]=info;
  }
  function previewURLs(text,prefix){
    for(const [file,info] of Object.entries(previews))text=text.replaceAll(prefix+file,info.name);
    return text;
  }
  function readAsset(url){
    const name=bare(url), key=url.split('?')[0];
    const src=assets[key]??read(path.join(cache,name));
    assert.equal(sha(src).slice(0,12),url.split('?v=')[1].slice(0,12),name+' version mismatch');
    if(name==='homepage.js')return previewURLs(src,'${assets}');
    if(name==='homepage.css'||name==='velmora-tales.css')return previewURLs(src,'original-case-assets/');
    if(local.has(name))return read(path.join(__dirname,name));
    if(changed.has(name))return read(path.join(root,name));
    if(name==='repo-login-template.js'){
      // The template uses a shadow root. Only freeze decorative layers at rest.
      assert.ok(src.includes('</style>'));
      return src.replace('</style>',".website-fallback[data-phase='sign-in'] .entry-atmosphere::before,.website-fallback[data-phase='sign-in'] .entry-atmosphere::after{animation:none}</style>");
    }
    return src;
  }
  function emit(name,data){
    const hash=sha(data),route='/rc041-'+hash.slice(0,16)+'-'+name;
    if(name.endsWith('.js'))new Script(data,{filename:name});
    assets[route]=data;
    fresh[route]=hash;
    return route+'?v='+hash.slice(0,12);
  }
  const counts=html=>({css:[...html.matchAll(css)].length,js:[...html.matchAll(js)].length});
  const reports=[];
  for(const doc of documents){
    const html=doc.after, linkTags=[...html.matchAll(css)],scriptTags=[...html.matchAll(js)];
    const before=counts(html);
    assert.deepEqual(before,{css:33,js:61});
    const sheets=linkTags.map(([,url])=>readAsset(url));
    assert.ok(!sheets.some(s=>/@(import|charset|namespace)\b/.test(s)));
    sheets.push(read(path.join(__dirname,'idle.css')));
    const href=emit('portal.css',sheets.join('\n'));
    let next=html.replace(css,(tag,url)=>url===linkTags[0][1]?'<link rel="stylesheet" href="'+href+'">':'');
    // Only combine reviewed, contiguous classic scripts. Keep authentication,
    // game redirects, currentScript users and the vendor library independent.
    function group(first,last,label){
      const start=scriptTags.findIndex(([,url])=>bare(url)===first);
      const end=scriptTags.findIndex(([,url])=>bare(url)===last);
      assert.ok(start>=0&&end>=start,first);
      const part=scriptTags.slice(start,end+1);
      const old=part.map(m=>m[0]).join('');
      assert.ok(next.includes(old),label+' is no longer contiguous');
      const body=part.map(([,url])=>{
        const source=readAsset(url);
        assert.ok(!source.includes('document.currentScript'),bare(url));
        return '// '+bare(url)+'\n'+source;
      }).join('\n;\n');
      const src=emit(label,body);
      next=next.replace(old,()=>'<script src="'+src+'"></script>');
    }
    group('repo-routes.js','dashboard-layout.js','collection.js');
    group('avatar-frames.js','comp-run-cosmetics.js','account-views.js');
    group('homepage.js','homepage.js','shelf.js');
    group('repo-chat-images.js','repo-voice.js','chat-voice.js');
    group('repo-brand-art.js','repo-listening.js','community-ui.js');
    group('repo-community.js','repo-wibsworth-chat.js','workspaces.js');
    group('repo-login-template.js','repo-login-template.js','login-template.js');
    doc.after=next;
    reports.push({before,after:counts(next)});
  }
  lines[3]='const assets='+JSON.stringify(assets)+';';
  lines[4]='const documents='+JSON.stringify(documents)+';';
  const locate='    const bytes=prints[url.pathname];';
  assert.equal(lines.filter(line=>line===locate).length,1);
  const routes=Object.values(previews).map(p=>p.name);
  const result=lines.join('\n').replace(locate,()=>[
    '    if ('+JSON.stringify(routes)+'.includes(url.pathname)) {',
    '      const image=await env.SHELF.fetch(request);',
    '      if (image.status!==200) return image;',
    '      const response=new Response(image.body,image);',
    "      response.headers.set('Cache-Control','public, max-age=31536000, immutable');",
    "      response.headers.set('X-Content-Type-Options','nosniff');",
    '      return response;',
    '    }',locate
  ].join('\n'));
  const config=JSON.parse(read(path.join(__dirname,'portal-config.json')));
  config.assets={directory:'./shelf',binding:'SHELF',run_worker_first:true};
  for(const url of routes)assert.ok(Object.keys(fresh).some(k=>assets[k].includes(url)),url+' is unused');
  fs.writeFileSync(path.join(out,'wrangler.json'),JSON.stringify(config,null,2));
  fs.writeFileSync(path.join(out,'site.mjs'),result);
  fs.writeFileSync(path.join(out,'build.json'),JSON.stringify({base:sha(snapshot),output:sha(result),fresh,reports,inventory},null,2));
  return {reports,documents,assets};
}
module.exports={build};
if(require.main===module){
  const [source,cache,out]=process.argv.slice(2);
  if(!out)throw Error('Expected base.mjs, cached asset directory and output directory');
  build(source,cache,out).then(result=>console.log(result.reports)).catch(error=>{console.error(error);process.exitCode=1;});
}
