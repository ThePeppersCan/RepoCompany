'use strict';
// node tools/test-friend-cards.cjs — the actual dashboard handler and SQL,
// with in-memory SQLite behind D1's statement interface and local auth fixtures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
// Optionally exercise Wrangler's exact dry-run bundle through its fetch entry.
const bundle = process.argv[2] === '--worker' && process.argv[3];
assert(process.argv.length === 2 || (bundle && process.argv.length === 4), 'Usage: node tools/test-friend-cards.cjs [--worker path/to/worker.js]');
const origin = bundle ? 'https://repocompany.uk' : 'https://launcher.test';
const auth = bundle ? JSON.parse(read('dashboard-config.json')).url : 'https://auth.test';
const tokens = {
  alice: ['auth-A', 'Alice'], bob: ['auth-B', 'BoB'], dan: ['auth-D', 'Dan'],
  ivy: ['auth-I', 'Ivy'], max: ['auth-M', 'Max'], stale: ['auth-Z', 'BOB']
};

async function handler() {
  if (bundle) {
    const config = JSON.parse(read('workers/friend-cards/wrangler.json'));
    assert.deepEqual(config.routes,[{pattern:origin+'/api/dashboard/friend-card',zone_name:'repocompany.uk'}]);
    assert.equal(config.workers_dev, false);
    assert.equal(config.preview_urls, false);
    assert.deepEqual(config.d1_databases.map(d=>[d.binding,d.database_name]),[['DASHBOARD_DB','repo-dashboard-production']]);
    const worker = (await import('data:text/javascript;base64,'+fs.readFileSync(bundle).toString('base64'))).default;
    for (const other of [
      origin + '/api/dashboard/friend-card/', origin + '/api/dashboard/friend-card-extra',
      origin + '/api/dashboard/state', origin + '/api/dashboard/identity', origin + '/api/social/inbox',
      'http://repocompany.uk/api/dashboard/friend-card', 'https://repocompany.uk:8443/api/dashboard/friend-card',
      'https://example.org/api/dashboard/friend-card'
    ]) {
      const response = await worker.fetch(new Request(other), {});
      assert.equal(response.status, 404, other);
      assert.equal(response.headers.has('x-repo-friend-card'), false);
    }
    return async ({request,env}) => {
      const response = await worker.fetch(request, env);
      assert.equal(response.headers.get('x-repo-friend-card'), '1');
      assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000');
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
      assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
      return response;
    };
  }
  // Use the same module resolver as test-frame-api.cjs, even from a different cwd.
  const cwd = process.cwd();
  let source;
  try {
    process.chdir(path.resolve(__dirname, '..'));
    source = require('./api-test-imports.cjs')(read('functions/api/dashboard/[[path]].js'));
  } finally {
    process.chdir(cwd);
  }
  source = source
    .replace("import config from '../../../dashboard-config.json';", "const config={url:'https://auth.test',key:'local'};")
    .replace("import frameCatalog from '../../../avatar-frame-catalog.json';", 'const frameCatalog='+read('avatar-frame-catalog.json')+';')
    .replace("import avatarCatalog from '../../../account-assets/avatar-v2/catalog.json';", 'const avatarCatalog='+read('account-assets/avatar-v2/catalog.json')+';');
  return (await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).onRequest;
}

async function run(sql) {
  const onRequest = await handler();
  const migration = read('dashboard-friend-cards.sql');
  sql.exec(read('dashboard-social-schema.sql'));
  sql.exec(read('dashboard-privacy-schema.sql'));
  sql.exec(migration);
  function prepare(query, args=[]) {
    const statement = sql.prepare(query);
    return {
      bind(...values) { return prepare(query,values); },
      async first() { return statement.get(...args) || null; },
      async all() { return {results:statement.all(...args)}; },
      async run() { return statement.run(...args); }
    };
  }
  const env = {DASHBOARD_DB:{prepare}};
  const call = async (token,body,status=200,options={}) => {
    const headers = { Origin: options.origin || origin, 'Content-Type':'application/json' };
    if (token) headers.Authorization='Bearer '+token;
    const request = new Request(origin+'/api/dashboard/friend-card', {
      method: options.method || (body===undefined?'GET':'POST'), headers,
      body: options.raw ?? JSON.stringify(body)
    });
    const response = await onRequest({env:options.env || env, request, params:{path:['friend-card']}});
    const data = await response.json();
    assert.equal(response.status,status,request.method+' as '+token+' returned '+response.status+' '+JSON.stringify(data));
    assert.equal(response.headers.get('cache-control'),'no-store');
    if (status>=400) assert.equal(typeof data.error,'string');
    return data;
  };
  const card = {colour:'#ba83cc',flow:'braid'};
  const owner = {username:'bob',colour:'#BA83CC',flow:'braid'};
  const list = async name => (await call(name)).cards.sort((a,b)=>a.username.localeCompare(b.username));
  const count = () => sql.prepare('SELECT count(*) n FROM dashboard_friend_cards').get().n;
  await call('',undefined,401);
  await call('alice',undefined,503,{env:{}});
  await call('unknown',card,401);
  await call('bob',card,403,{origin:'https://elsewhere.test'});
  await call('bob',undefined,405,{method:'DELETE'});
  assert.equal(count(),0);
  assert.deepEqual(await list('bob'),[]);
  for (const flow of ['crest','loop','drift','braid']) {
    assert.deepEqual(await call('bob',{...card,flow}),{ok:true});
    assert.deepEqual(await list('bob'),[{...owner,flow}]);
    assert.equal(count(),1,'Updating a flow must overwrite the same card');
  }
  await call('stale',undefined,409);
  await call('stale',card,409);
  for (const invalid of [
    null,[],{}, {colour:card.colour}, {flow:card.flow}, {...card,colour:123456},
    {...card,colour:'#abc'}, {...card,colour:'#12345678'}, {...card,colour:'123456'},
    {...card,colour:'#ZZZZZZ'}, {...card,flow:'wave'}, {...card,flow:['loop']},
    {...card,user_id:'auth-A'}, {...card,username:'alice'}
  ]) await call('bob',invalid,400);
  await call('bob',card,400,{raw:'{'});
  await call('bob',card,413,{raw:' '.repeat(2049)});
  assert.deepEqual(await list('bob'),[owner]);
  assert.equal(count(),1);

  for (const who of ['alice','dan','ivy','max']) await call(who,{colour:'#31FA02',flow:'loop'});
  sql.exec(`
    INSERT INTO dashboard_friendships VALUES
      ('alice','bob','alice','accepted',1),
      ('bob','dan','bob','accepted',2),
      ('bob','ivy','ivy','pending',3),
      ('dan','max','max','accepted',4);
  `);
  const friend = username => ({username,colour:'#31FA02',flow:'loop'});
  const visible = [friend('alice'),owner,friend('dan')];
  assert.deepEqual(await list('bob'),visible,'Include accepted friends both ways, exclude pending and unrelated players');
  assert.deepEqual(await list('ivy'),[friend('ivy')]);
  assert.deepEqual(await list('alice'),[friend('alice'),owner]);
  const visit = async (viewer,name,status=200) => (await call(viewer,{lookup:name},status)).cards;
  await call('bob',{lookup:'max',...card},400);
  assert.deepEqual(await visit('bob','MaX'),[friend('max')],'One exact public profile, with no Friends list attached');
  assert.deepEqual(await visit('ivy','bob'),[owner]);
  assert.deepEqual(await visit('ivy','missing'),[]);
  for(const name of ['','bob%','*','bob,alice'])await visit('alice',name,400);
  sql.exec("INSERT INTO dashboard_profile_privacy VALUES ('bob',1)");
  assert.deepEqual(await visit('bob','bob'),[owner]);
  assert.deepEqual(await visit('ivy','bob'),[],'Pending request cannot read a private profile');
  assert.deepEqual(await visit('max','bob'),[],'Unrelated player cannot read a private profile');
  assert.deepEqual(await visit('alice','bob'),[owner]);
  assert.deepEqual(await visit('dan','bob'),[owner]);
  sql.exec("INSERT INTO dashboard_blocks VALUES ('bob','alice'),('dan','bob')");
  assert.deepEqual(await visit('alice','bob'),[]);
  assert.deepEqual(await visit('bob','alice'),[]);
  assert.deepEqual(await visit('bob','dan'),[]);
  assert.deepEqual(await visit('dan','bob'),[]);
  assert.deepEqual(await list('bob'),[owner],'A block overrides a stale accepted relationship in either direction');
  assert.deepEqual(await list('alice'),[friend('alice')]);
  sql.exec('DELETE FROM dashboard_blocks');
  assert.deepEqual(await list('bob'),visible);
  sql.exec("DELETE FROM dashboard_friendships WHERE player_a='alice'");
  assert.deepEqual(await list('bob'),[owner,friend('dan')]);

  sql.exec(migration);
  assert.equal(count(),5,'Reapplying the migration must preserve existing cards');
  const insert = sql.prepare('INSERT INTO dashboard_friend_cards(user_id,colour,flow) VALUES (?,?,?)');
  assert.throws(()=>insert.run('auth-B','#112233','crest'),/UNIQUE/);
  assert.throws(()=>insert.run(null,'#112233','crest'),/NOT NULL/);
  assert.throws(()=>insert.run('auth-Q','#GG1122','crest'),/CHECK/);
  assert.throws(()=>insert.run('auth-Q','#112233','other'),/CHECK/);
  // Keep the test and handler in the same rate-limit minute across clock ticks.
  const now = Date.now;
  try {
    const timestamp = now();
    Date.now = () => timestamp;
    sql.prepare("UPDATE dashboard_rate_limits SET count=35,window_start=? WHERE player='bob'").run(Math.floor(timestamp/60000));
    await call('bob',{colour:'#112233',flow:'crest'},429);
    assert.deepEqual(await visit('bob','max'),[friend('max')],'Read-only profile lookup stays independent of the write budget');
  } finally {
    Date.now = now;
  }
  assert.deepEqual(await list('bob'),[owner,friend('dan')]);
  console.log('PASS', bundle ? 'isolated friend-card Worker and routing' : 'friend-card API', 'ownership, validation, friendship visibility, blocks, rate limits and D1 migration');
}

const sql = new DatabaseSync(':memory:');
const originalFetch = global.fetch;
global.fetch = async (url,options) => {
  const token = options.headers.Authorization.slice(7);
  if (!Object.hasOwn(tokens,token)) return Response.json({}, {status:401});
  const [id,username] = tokens[token];
  if (url===auth+'/auth/v1/user') return Response.json({id});
  if (url===auth+'/rest/v1/rpc/get_my_character') return Response.json([{username}]);
  throw Error('Unexpected fixture request');
};
run(sql).catch(error=>{ console.error(error);process.exitCode=1; })
  .finally(()=>{ global.fetch=originalFetch;sql.close(); });
