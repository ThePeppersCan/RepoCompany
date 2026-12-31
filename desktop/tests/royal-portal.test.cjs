'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {createHandler} = require('../lib/protocol.cjs');

const portal = 'https://portal.test';
const other = 'https://services.test';
const config = {portalOrigin:portal, approvedOrigins:[portal,other], games:[]};
const assets = {
  '/ui-new-collection.js':'/* local collection */',
  '/ui-new-workspaces.js':'/* local workspaces */',
  '/ui-new-identity.js':'/* local identity */',
  '/ui-new-views.js':'/* local views */',
  '/ui-new-menu.js':'/* local menu */',
  '/ui-bootstrap.js':'/* local bootstrap */',
  '/ui-account-silk.js':'/* local silk */',
  '/ui-settings.css':'/* local styles */'
};
const bundle = {
  files:Object.keys(assets),
  collection:'/live-collection.js', nextCollection:'/ui-new-collection.js',
  workspaces:'/live-workspaces.js', nextWorkspaces:'/ui-new-workspaces.js',
  identity:'/live-identity.js', nextIdentity:'/ui-new-identity.js',
  previous:'/live-account-views.js', menu:'/live-account-menu.js',
  views:'/ui-new-views.js', nextMenu:'/ui-new-menu.js',
  bootstrap:'<script src="/ui-bootstrap.js"></script>',
  styles:'<link rel="stylesheet" href="/ui-settings.css">',
  scripts:'<script src="/ui-account-silk.js"></script>'
};
const live = '<html><head><title>Launcher</title></head><body><main>Player</main>' +
  '<script src="/live-identity.js"></script>' +
  '<script defer src="/live-collection.js"></script><script src="/live-workspaces.js"></script>' +
  '<script src="/live-account-views.js"></script><script src="/live-account-menu.js" defer></script></body></html>';
const expected = '<html><head><title>Launcher</title>' + bundle.styles + '</head><body><main>Player</main>' +
  '<script src="/ui-new-identity.js"></script>' +
  '<script defer src="/ui-new-collection.js"></script><script src="/ui-new-workspaces.js"></script>' +
  '<script src="/ui-new-views.js"></script>' + bundle.bootstrap +
  '<script src="/ui-new-menu.js" defer></script>' + bundle.scripts + '</body></html>';
const policies = {
  'Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'",
  'Cross-Origin-Opener-Policy':'same-origin', 'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer', 'Permissions-Policy':'camera=()'
};
function documentResponse(body=live) {
  return new Response(body,{headers:{
    ...policies, 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'private, max-age=30',
    'Content-Length':String(Buffer.byteLength(body)), 'Content-Encoding':'gzip', ETag:'"original"',
    'Content-MD5':'original', 'Last-Modified':'Wed, 21 Oct 2015 07:28:00 GMT'
  }});
}
async function fixture(t, installed=true) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'repo-royal-portal-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  if (installed) {
    const dir = path.join(root,'royal-ui');
    await fs.mkdir(dir);
    await fs.writeFile(path.join(dir,'assets.json'),JSON.stringify(bundle));
    for (const [name,body] of Object.entries(assets)) await fs.writeFile(path.join(dir,name.slice(1)),body);
    await fs.writeFile(path.join(dir,'unlisted.js'),'not in the manifest');
  }
  const seen = [];
  let reply;
  const handle = createHandler({
    config, desktopRoot:root, library:{getInstalled:()=>null},
    fetchNetwork:async request=>{
      seen.push(request);
      if (reply instanceof Error) throw reply;
      return reply;
    }
  });
  async function network(request,response) {
    reply=response;
    const before=seen.length;
    const result=await handle(request);
    assert.equal(seen.length,before+1,'Expected one network call for '+request.url);
    assert.equal(seen.at(-1),request,'Forward the same request, including headers and body');
    return result;
  }
  return {handle,network,seen};
}

test('only listed assets on the approved HTTPS portal are served from royal-ui', async t=>{
  const {handle,network,seen} = await fixture(t);
  for (const [name,body] of Object.entries(assets)) {
    const url=portal+name+'?release=2';
    const get=await handle(new Request(url));
    assert.equal(get.status,200);
    assert.equal(await get.text(),body);
    assert.match(get.headers.get('content-type'),name.endsWith('.css')?/^text\/css/:/javascript/);
    assert.equal(get.headers.get('x-content-type-options'),'nosniff');
    const head=await handle(new Request(url,{method:'HEAD'}));
    assert.equal(head.headers.get('content-length'),String(Buffer.byteLength(body)));
    assert.equal(await head.text(),'');
  }
  for (const host of ['http://portal.test','https://unknown.test']) {
    assert.equal((await handle(new Request(host+bundle.nextMenu))).status,403);
  }
  assert.equal(seen.length,0);
  for (const url of [portal+'/assets.json',portal+'/unlisted.js',portal+bundle.menu,other+bundle.nextMenu]) {
    const response=new Response('network only');
    assert.equal(await network(new Request(url),response),response);
  }
  const post=new Request(portal+bundle.nextMenu,{method:'POST',body:'network only'});
  const result=await network(post,new Response('method rejected',{status:405}));
  assert.equal(result.status,405);
  assert.equal(await post.text(),'network only');
});

test('approved live portal HTML gets the replacement views, menu, styles and scripts exactly once',async t=>{
  const {network} = await fixture(t);
  for (const pathname of ['/','/app','/app/','/index.html?source=desktop']) {
    const result=await network(new Request(portal+pathname),documentResponse());
    assert.equal(result.status,200);
    assert.equal(await result.text(),expected);
    assert.equal(result.headers.get('content-type'),'text/html; charset=utf-8');
    for (const [name,value] of Object.entries(policies)) assert.equal(result.headers.get(name),value,name);
    assert.equal(result.headers.get('cache-control'),'no-store');
    for (const name of ['content-length','content-encoding','etag','content-md5','last-modified']) {
      assert.equal(result.headers.has(name),false,'Remove stale '+name+' from rewritten HTML');
    }
  }
});

test('unknown, ambiguous, companion, login and already upgraded HTML retain body and headers',async t=>{
  const {network} = await fixture(t);
  for (const html of [
    '<html><head></head><body>Please sign in</body></html>',
    live.replace(bundle.menu,'/future-menu.js'),
    live.replace(bundle.previous,'/future-views.js'),
    live.replace(bundle.identity,'/future-identity.js'),
    live.replace(bundle.workspaces,'/future-workspaces.js'),
    live.replace(bundle.collection,'/future-collection.js'),
    live.replace('defer src=','src='),
    live.replace('</body>','<script src="/live-workspaces.js"></script></body>'),
    live.replace('</body>','<script defer src="/live-collection.js"></script></body>'),
    live.replace('</body>','<script src="/live-identity.js"></script></body>'),
    live.replace('<body>','<body data-repo-companion="true">'),
    live.replace('</body>',bundle.scripts+'</body>'),
    live.replace('</body>','<script src="/live-account-menu.js"></script></body>'),
    live.replace('</head>','</head></head>'),
    expected
  ]) {
    const response=documentResponse(html);
    const originalHeaders=Object.fromEntries(response.headers);
    const result=await network(new Request(portal+'/'),response);
    assert.equal(await result.text(),html);
    assert.deepEqual(Object.fromEntries(result.headers),originalHeaders);
  }
});

test('authentication errors, redirects, non-HTML, API requests and unrelated pages stay on the network',async t=>{
  const {network} = await fixture(t);
  const redirected=documentResponse();
  Object.defineProperty(redirected,'redirected',{value:true});
  for (const response of [
    new Response(live,{status:401,headers:{'content-type':'text/html','www-authenticate':'Bearer'}}),
    new Response(live,{status:403,headers:{'content-type':'text/html'}}),
    new Response(live,{status:503,headers:{'content-type':'text/html'}}),
    Response.redirect(portal+'/login',302),redirected,
    new Response(live,{headers:{'content-type':'text/plain'}})
  ]) {
    assert.equal(await network(new Request(portal+'/'),response),response);
    assert.equal(response.bodyUsed,false);
  }
  for (const request of [
    new Request(other+'/'),new Request(portal+'/account/access'),new Request(portal+'/api/dashboard/friend-card'),
    new Request(portal+'/',{method:'HEAD'}),new Request(portal+'/app/',{method:'POST',body:'form'})
  ]) {
    const response=documentResponse();
    assert.equal(await network(request,response),response);
    assert.equal(await response.text(),live);
  }
  const post=new Request(portal+'/api/dashboard/friend-card',{
    method:'POST',headers:{Authorization:'Bearer local-fixture','Content-Type':'application/json'},
    body:JSON.stringify({colour:'#BA83CC',flow:'braid'})
  });
  const saved=Response.json({ok:true});
  assert.equal(await network(post,saved),saved);
  assert.deepEqual(await post.json(),{colour:'#BA83CC',flow:'braid'});
  assert.equal((await network(new Request(portal+'/'),new Error('offline'))).status,503);
});

test('an install without a Royal manifest continues using the live portal',async t=>{
  const {network} = await fixture(t,false);
  for (const pathname of ['/',bundle.nextMenu]) {
    const response=documentResponse();
    assert.equal(await network(new Request(portal+pathname),response),response);
    assert.equal(await response.text(),live);
  }
});
