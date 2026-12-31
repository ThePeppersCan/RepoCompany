'use strict';
// Bundle the Worker entry as deployed. All upstream calls use fixture accounts
// and every D1 statement executes in a new in-memory SQLite database.
const assert = require('node:assert/strict');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {buildSync} = require('esbuild');
const {createFixture} = require('./messaging-test-server.cjs');

(async () => {
  const {outputFiles} = buildSync({
    entryPoints: [path.resolve(__dirname, '../workers/portal-performance/fast-api.mjs')],
    write: false, bundle: true, format: 'esm', platform: 'browser', target: 'es2022'
  });
  const {fastAPI} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const fixture = await createFixture();
  try {
    const {sql, sessions} = fixture;
    const env = {DASHBOARD_DB: fixture.env.DASHBOARD_DB};
    const origin = 'https://repocompany.uk';
    const identity = '/api/dashboard/identity', inbox = '/api/social/inbox?limit=50&community=1';
    const headers = {Authorization: 'Bearer ' + sessions.alice.access_token};
    const provider = global.fetch;
    const calls = [];
    global.fetch = (...args) => { calls.push(new URL(args[0]).pathname); return provider(...args); };
    for (const [target, method] of [
      [identity, 'POST'], [inbox, 'HEAD'], [inbox, 'OPTIONS'], [identity + '/'], ['/api/dashboard/state'],
      ['/api/dashboard/friend-card'], ['/api/dashboard/friend-card', 'POST'],
      ['/api/social/inbox'], ['/api/social/inbox?community=0'], [inbox + '&before=2'], [inbox + '&before='],
      ['/api/social/inbox-extra?community=1'], ['/api/social/calls'], ['https://example.org' + inbox],
      ['http://repocompany.uk' + identity], ['https://repocompany.uk:8443' + identity]
    ]) {
      assert.equal(await fastAPI(new Request(new URL(target, origin), {headers, method}), env), undefined, target);
    }
    assert.equal(calls.length, 0);
    const run = async (route, status = 200, withHeaders = headers, bindings = env) => {
      const result = await fastAPI(new Request(origin + route, {headers: withHeaders}), bindings);
      assert.equal(result.status, status, route);
      assert.equal(result.headers.get('cache-control'), 'no-store');
      assert.equal(result.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(result.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(result.headers.get('strict-transport-security'), 'max-age=31536000');
      assert.match(result.headers.get('content-security-policy'), /frame-ancestors 'none'/);
      return result.json();
    };
    for (const route of [identity, inbox]) {
      await run(route, 401, {});
      await run(route, 401, {Authorization: 'Bearer invalid-fixture'});
      await run(route, 403, {...headers, Origin: 'https://example.org'});
      await run(route, 503, headers, {});
    }
    assert.deepEqual(await run(identity), {username: 'alice', profile: {display_name: 'Alice'}});
    assert.equal((await run(inbox)).community.totalUnread, 0);
    const bob = sessions.bob.user.id;
    sql.prepare("INSERT INTO community_messages(channel_id,sender_id,sender_name,client_id,text,created_at) VALUES('general',?,'bob',?,'Channel',?)")
      .run(bob, randomUUID(), Date.now());
    sql.prepare("INSERT INTO social_conversations(id,a_id,b_id,a_name,b_name,updated_at) VALUES('pair',?,?,'alice','bob',?)")
      .run(sessions.alice.user.id, bob, Date.now());
    sql.prepare("INSERT INTO social_messages(conversation_id,sender_id,sender_name,client_id,text,created_at) VALUES('pair',?,'bob',?,'Direct',?)")
      .run(bob, randomUUID(), Date.now());
    calls.length = 0;
    const shared = await run(inbox);
    assert.deepEqual(calls, ['/auth/v1/user', '/rest/v1/rpc/get_my_character']);
    assert.equal(shared.totalUnread, 1);
    assert.equal(shared.conversations[0].lastMessage.text, 'Direct');
    assert.equal(shared.community.totalUnread, 1);
    assert.equal(shared.community.channels[0].lastMessage.text, 'Channel');
    sql.exec('DROP TABLE community_reads');
    const degraded = await run(inbox);
    assert.equal(degraded.community, undefined);
    assert.equal(degraded.totalUnread, 1);
    sql.exec("UPDATE dashboard_players SET user_id='another-account' WHERE username='alice'");
    for (const route of [identity, inbox]) await run(route, 409);
    console.log('PASS portal Worker routing, response headers, identity, one account lookup per inbox, unread summaries, failure isolation and ownership checks');
  } finally {
    await fixture.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
