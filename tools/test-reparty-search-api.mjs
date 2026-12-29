// node --test tools/test-reparty-search-api.mjs
// No credentials or network access. Every test gets a fresh Worker module.
import test from 'node:test';
import assert from 'node:assert/strict';

const origin = 'https://room.test';
const config = {url:'https://auth.test', key:'fixture-public-key'};
const env = {YOUTUBE_API_KEY:'fixture-youtube-key'};
const user = '11111111-1111-4111-8111-111111111111';
const guest = '22222222-2222-4222-8222-222222222222';
const id = 'abcdeFG-1_2';
const video = (videoId, title, extra) => ({
  id:{videoId}, snippet:{title, channelTitle:'Jane &amp; Jo', ...extra}
});

async function fixture(t) {
  const {searchYouTube} = await import('../reparty/tools/search-api.mjs?test=' + encodeURIComponent(t.name));
  const calls = {auth:[], search:[], videos:[], unexpected:[]};
  const handlers = {
    auth:req => Response.json(req.headers.get('Authorization') === 'Bearer guest'
      ? {id:guest, is_anonymous:true} : {id:user}),
    search:() => Response.json({items:[video(id,'Geometry')]}),
    videos:() => Response.json({items:[{id,contentDetails:{duration:'PT2M5S'}}]})
  };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const req = new Request(url, init);
    const {origin, pathname} = new URL(req.url);
    const endpoint = {
      'https://auth.test/auth/v1/user':'auth',
      'https://youtube.googleapis.com/youtube/v3/search':'search',
      'https://youtube.googleapis.com/youtube/v3/videos':'videos'
    }[origin + pathname] || 'unexpected';
    calls[endpoint].push(req);
    return handlers[endpoint](req);
  });
  t.after(() => assert.equal(calls.unexpected.length, 0));
  async function get(query, options = {}) {
    const url = new URL(options.path || '/reparty/search', origin);
    if (query !== undefined) url.searchParams.append('q', query);
    const headers = {Authorization:'Bearer alice', ...options.headers};
    const request = new Request(url, {method:options.method || 'GET', headers});
    const response = await searchYouTube(request, options.env || env, config);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    const data = await response.json();
    assert.doesNotMatch(JSON.stringify(data), /fixture-youtube-key|fixture-public-key|Bearer |provider-debug/);
    if (!response.ok) {
      assert.deepEqual(Object.keys(data), ['error']);
      assert.equal(typeof data.error, 'string');
    }
    return {status:response.status, headers:response.headers, data};
  }
  return {calls, handlers, get};
}

test('only same-origin authenticated GET requests, including availability checks', async t => {
  const {get, calls, handlers} = await fixture(t);
  assert.equal((await get('x', {path:'/reparty/other'})).status, 404);
  assert.equal((await get('x', {method:'POST'})).status, 405);
  for (const headers of [{Origin:'https://other.test'}, {Origin:'null'}, {'Sec-Fetch-Site':'cross-site'}]) {
    assert.equal((await get('x', {headers})).status, 403);
  }
  for (const Authorization of ['', 'Bearer', 'Basic abc', 'Bearer a,b', 'Bearer a b']) {
    assert.equal((await get(undefined, {headers:{Authorization}})).status, 401);
  }
  assert.equal(calls.auth.length, 0);
  handlers.auth = () => Response.json({id:'display-name'});
  assert.equal((await get('x')).status, 401);
  handlers.auth = () => Response.json({id:user}, {status:401});
  assert.equal((await get(undefined)).status, 401);
  handlers.auth = () => { throw Error('provider-debug'); };
  assert.equal((await get('x')).status, 503);
  assert.equal(calls.search.length, 0);
});

test('capability checks and missing server key never consume search quota', async t => {
  const {get, calls} = await fixture(t);
  for (const key of [undefined, '', '   ', env.YOUTUBE_API_KEY]) {
    const {data, status} = await get(undefined, {env:{YOUTUBE_API_KEY:key}});
    assert.equal(status, 200);
    assert.deepEqual(data, {enabled:!!key?.trim()});
  }
  assert.equal((await get('hello', {env:{}})).status, 503);
  assert.equal(calls.auth.length, 5);
  assert.equal(calls.search.length + calls.videos.length, 0);
});

test('reject empty, oversized, duplicate, control-character and link queries', async t => {
  const {get, calls} = await fixture(t);
  for (const query of ['', ' \t ', 'a'.repeat(121), '猫'.repeat(121), 'null\0byte',
    'https://example.test/watch', 'youtube.com/watch?v=abc', 'youtu.be/abc', 'visit www.example.com',
    'https：／／youtube.com', 'javascript:alert(1)', 'suno.com/s/test', 'vdo.ninja/?view=test']) {
    assert.equal((await get(query)).status, 400, query);
  }
  assert.equal((await get('second', {path:'/reparty/search?q=first'})).status, 400);
  assert.equal(calls.search.length, 0);
  assert.equal((await get('猫'.repeat(120))).status, 200);
});

test('guest search sends only normalized public parameters to the official API', async t => {
  const {get, calls} = await fixture(t);
  const res = await get('  Geometry  &\n graphs #3  ', {headers:{Origin:origin, Authorization:'Bearer guest'}});
  assert.deepEqual(res.data, {items:[{
    id, title:'Geometry', channel:'Jane & Jo', thumbnail:'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', duration:125
  }]});
  assert.equal(calls.auth[0].headers.get('Authorization'), 'Bearer guest');
  assert.equal(calls.auth[0].headers.get('apikey'), config.key);
  assert(!calls.auth[0].headers.has('x-goog-api-key'));
  assert.equal(calls.auth[0].redirect, 'manual');
  assert.deepEqual(Object.fromEntries(new URL(calls.search[0].url).searchParams), {
    q:'Geometry & graphs #3', maxResults:'15', type:'video', part:'snippet', videoEmbeddable:'true', videoSyndicated:'true'
  });
  assert.deepEqual(Object.fromEntries(new URL(calls.videos[0].url).searchParams), {part:'contentDetails', id});
  for (const req of [...calls.search,...calls.videos]) {
    assert.equal(req.method, 'GET');
    assert.equal(req.redirect, 'manual');
    assert(!req.url.includes(env.YOUTUBE_API_KEY));
    assert.equal(req.headers.get('X-Goog-Api-Key'), env.YOUTUBE_API_KEY);
    assert(!req.headers.has('Authorization') && !req.headers.has('apikey'));
  }
});

test('decode plain text once, preserve rank, deduplicate, cap at 15 and join durations by ID', async t => {
  const {get, handlers, calls} = await fixture(t);
  const ids = Array.from({length:19}, (_,i) => String(i).padStart(11,'0'));
  handlers.search = () => Response.json({items:[
    null, {id:{channelId:id}}, video('../not-safe', 'bad'), video(id, ''), video(id, null),
    video(ids[0], 'A &amp; B &#39; &quot; &#x1F525; &lt;tag&gt; &amp;lt; &#x110000;'),
    video(ids[0], 'duplicate'), video(ids[1], 'Live', {liveBroadcastContent:'live'}),
    video(ids[2], 'Upcoming', {liveBroadcastContent:'upcoming'}),
    ...ids.slice(3).map(i => video(i, 'Lesson '+i))
  ]});
  handlers.videos = () => Response.json({items:[
    {id:ids[6],contentDetails:{duration:'PT3H2M1S'}},
    {id:ids[1],contentDetails:{duration:'PT2H'}},
    {id:ids[4],contentDetails:{duration:'P0D'}},
    {id:ids[0],contentDetails:{duration:'P1DT3H2M6S'}},
    {id:ids[3],contentDetails:{duration:'P2D'}},
    {id:ids[7],contentDetails:{duration:'not a duration'}}
  ]});
  const {items} = (await get('lessons')).data;
  assert.deepEqual(items.map(v => v.id), ids.slice(0,15));
  assert.equal(items[0].title, 'A & B \' " 🔥 <tag> &lt; �');
  assert.deepEqual(items.slice(0,8).map(v => v.duration), [97326,null,null,172800,null,null,10921,null]);
  assert.equal(calls.videos.length, 1);
  assert.equal(new URL(calls.videos[0].url).searchParams.get('id'), [ids[0],...ids.slice(3,15)].join(','));
});

test('optional duration lookup can fail, and empty results need no second call', async t => {
  const {get, calls, handlers} = await fixture(t);
  handlers.videos = () => { throw Error('provider-debug'); };
  assert.equal((await get('one')).data.items[0].duration, null);
  handlers.videos = () => Response.json({}, {status:503});
  assert.equal((await get('two')).data.items[0].duration, null);
  handlers.search = () => Response.json({items:[]});
  assert.deepEqual((await get('three')).data, {items:[]});
  assert.equal(calls.videos.length, 2);
});

test('provider failures stay private, quota errors map to 429 and failures are not cached', async t => {
  const {get, handlers, calls} = await fixture(t);
  handlers.search = () => Response.json({error:{message:'provider-debug', errors:[{reason:'quotaExceeded'}]}}, {status:403});
  assert.equal((await get('retry')).status, 429);
  handlers.search = () => new Response('provider-debug', {status:429});
  assert.equal((await get('retry')).status, 429);
  handlers.search = () => new Response('provider-debug', {status:403});
  assert.equal((await get('retry')).status, 502);
  handlers.search = () => { throw Error('provider-debug'); };
  assert.equal((await get('retry')).status, 502);
  handlers.search = () => Response.json({items:[]});
  assert.equal((await get('retry')).status, 200);
  assert.equal(calls.search.length, 5);
});

test('short local result cache still requires a verified account and expires', async t => {
  const {get, calls, handlers} = await fixture(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  await get('Solar   System');
  await get(' solar system ', {headers:{Authorization:'Bearer guest'}});
  assert.equal(calls.auth.length, 2);
  assert.equal(calls.search.length, 1);
  now += 180001;
  await get('solar system');
  assert.equal(calls.search.length, 2);
  handlers.auth = () => Response.json({}, {status:401});
  assert.equal((await get('solar system')).status, 401);
  assert.equal(calls.search.length, 2);
});

test('rate limits follow the verified account across refreshed tokens and reset after a minute', async t => {
  const {get, calls} = await fixture(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  for (let i=0; i<6; i++) assert.equal((await get('query '+i)).status, 200);
  const limited = await get('seventh', {headers:{Authorization:'Bearer refreshed'}});
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal((await get(undefined)).status, 200);
  assert.equal(calls.search.length, 6);
  assert.equal((await get('different', {headers:{Authorization:'Bearer guest'}})).status, 200);
  now += 60000;
  assert.equal((await get('seventh')).status, 200);
});
