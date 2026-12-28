'use strict';
// Exercise the actual Workers Request/Response implementation, including
// redirect handling, with an isolated network and no real keys or sessions.
// node tools/test-reparty-search-worker.cjs <Studio release directory>
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {Miniflare, convertV4MiniflareOptions} = require('miniflare');

test('compiled Worker enables and serves playlist search in workerd', async t => {
  const dir = path.resolve(process.argv[2], 'player');
  const config = JSON.parse(fs.readFileSync(path.join(dir, 'wrangler.json'), 'utf8'));
  const paths = [];
  const options = {
    name:'playlist-search', modules:true,
    script:fs.readFileSync(path.join(dir, config.main), 'utf8'),
    compatibilityDate:config.compatibility_date,
    bindings:{YOUTUBE_API_KEY:'test-only'},
    outboundService:async req => {
      const {pathname} = new URL(req.url);
      paths.push(pathname);
      if (pathname === '/auth/v1/user') return Response.json({id:'11111111-1111-4111-8111-111111111111'});
      if (pathname === '/youtube/v3/search') return Response.json({
        items:[{id:{videoId:'film0000001'},snippet:{title:'River day',channelTitle:'Tay'}}]
      });
      if (pathname === '/youtube/v3/videos') return Response.json({
        items:[{id:'film0000001',contentDetails:{duration:'PT4M33S'}}]
      });
      return new Response(null,{status:404});
    }
  };
  const mf = new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(options) : options);
  t.after(() => mf.dispose());
  const request = async query => {
    const response = await mf.dispatchFetch('https://repocompany.uk/reparty/search'+query,
      {headers:{Authorization:'Bearer test-session'}});
    assert.equal(response.status, 200);
    return response.json();
  };
  assert.deepEqual(await request(''), {enabled:true});
  const {items} = await request('?q=river');
  assert.equal(items[0].duration, 273);
  assert.equal(items[0].title, 'River day');
  assert.deepEqual(paths, ['/auth/v1/user','/auth/v1/user','/youtube/v3/search','/youtube/v3/videos']);
});
