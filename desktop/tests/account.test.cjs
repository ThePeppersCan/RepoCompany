'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Account } = require('../lib/account.cjs');
const config = { authOrigin: 'https://auth.test', portalOrigin: 'https://portal.test', authKey: 'public' };
const session = { access_token: 'test-access-token', user: { id: 'player-one' } };
function setup(handler, getSession = async () => session) { return new Account({ config, getSession, fetchImpl: handler }); }
const good = async url => new Response(JSON.stringify(url.includes('/auth/v1/user') ? { id: 'player-one' } : url.includes('/api/dashboard') ? { username: 'Tester', profile: { display_name: 'Test player' } } : { id: 'player-one' }));
test('signed-out access posts only the email request, without a session or account state change', async () => {
  const email = 'tester@example.test';
  const requests = [];
  const account = setup(async (url, options) => {
    requests.push(new Request(url, options));
    return Response.json({ ok: true, message: email, extra: 'private' });
  }, async () => { throw Error('Must not read the stored session'); });
  account.set({ status: 'signed-out' });
  for (const [mode, body] of [['signup', { email, username: 'Player_1', website: '' }], ['recover', { email }]]) {
    const result = await account.requestAccess({ mode, body });
    assert.equal(result.ok, true);
    assert.match(result.message, /inbox|eligible/);
    assert.doesNotMatch(JSON.stringify(result), /tester@|private/);
    const request = requests.shift();
    assert.equal(request.url, config.portalOrigin + '/api/accounts/' + mode);
    assert.equal(request.method, 'POST');
    assert.equal(request.credentials, 'omit');
    assert.equal(request.redirect, 'error');
    assert.equal(request.cache, 'no-store');
    assert.equal(request.headers.get('Origin'), config.portalOrigin);
    assert.equal(request.headers.get('Content-Type'), 'application/json');
    assert.equal(request.headers.has('Authorization'), false);
    assert.deepEqual(await request.json(), body);
    assert.deepEqual(account.snapshot(), { status: 'signed-out' });
  }
});
test('account email requests reject other actions, fields, invalid data and concurrent requests', async () => {
  let calls = 0, release;
  const account = setup(() => { calls++; return new Promise(resolve => { release = resolve; }); });
  const email = 'tester@example.test';
  const recover = { mode: 'recover', body: { email } };
  for (const status of ['checking', 'online', 'offline']) {
    account.set({ status });
    assert.equal((await account.requestAccess(recover)).ok, false);
  }
  account.set({ status: 'signed-out' });
  for (const value of [null, { mode: 'complete', body: { email } }, { mode: '../other', body: { email } },
    { mode: 'recover', body: { email, username: 'Tester' } }, { mode: 'recover', body: { email: 'bad' } },
    { mode: 'signup', body: { email, username: 'a' } }, { mode: 'signup', body: { email, username: 'Player', password: 'ignored' } }])
    assert.equal((await account.requestAccess(value)).ok, false);
  assert.equal(calls, 0);
  const first = account.requestAccess(recover);
  assert.equal((await account.requestAccess(recover)).ok, false);
  assert.equal(calls, 1);
  release(Response.json({ error: email }, { status: 429 }));
  assert.match((await first).error, /wait/);
  const retry = account.requestAccess(recover);
  assert.equal(calls, 2);
  release(Response.json({ error: email }, { status: 503 }));
  const result = await retry;
  assert.equal(result.ok, false);
  assert.doesNotMatch(result.error, /tester@/);
});
test('uses lean profile verification and only falls back on an absent endpoint', async () => {
  for (const status of [200, 404, 401, 403, 409, 503]) {
    const urls = [];
    const account = setup(async url => {
      if (url.startsWith(config.portalOrigin)) urls.push(new URL(url).pathname);
      if (url.endsWith('/identity') && status !== 200) return new Response('{}', {status});
      return good(url);
    });
    const state = await account.refresh();
    assert.deepEqual(urls, status === 404 ? ['/api/dashboard/identity', '/api/dashboard/state'] : ['/api/dashboard/identity']);
    assert.equal(state.status, [200, 404].includes(status) ? 'online' : 'offline');
    if (state.status === 'online') assert.equal(state.displayName, 'Test player');
    else assert.equal(account.token, null);
  }
});
test('verifies existing identity and profile, never publishes tokens in renderer state', async () => {
  const account = setup(good); await account.refresh();
  assert.equal(await account.requireOnline('https://morogue.test'), 'player-one');
  assert.equal(account.snapshot().username, 'Tester');
  assert.ok(!JSON.stringify(account.snapshot()).includes('test-access-token'));
});
test('signed-out, expired, mismatched and unreachable accounts cannot launch', async () => {
  for (const account of [setup(good, async () => null), setup(async () => new Response('{}', { status: 401 })), setup(async () => new Response('{"id":"different-player"}')), setup(async () => { throw new Error('offline'); })]) {
    await assert.rejects(() => account.requireOnline('https://morogue.test'));
    assert.equal(account.identity, null); assert.equal(account.token, null);
  }
});
test('game identity must match verified launcher account', async () => {
  const account = setup(async url => url.includes('/leaderboards/') ? new Response('{"id":"other"}') : good(url));
  await assert.rejects(() => account.requireOnline('https://morogue.test'), /changed/);
});
test('a dropped connection clears main-process credentials and concurrent checks share one request', async () => {
  let offline = false, calls = 0;
  const account = setup(async url => { calls++; if (offline) throw new Error('offline'); return good(url); });
  await Promise.all([account.refresh(), account.refresh()]); assert.equal(calls, 2);
  offline = true; await account.refresh(); assert.equal(account.snapshot().status, 'offline'); assert.equal(account.token, null); assert.equal(account.identity, null);
});

test('sign-out or account switching while verification is pending never publishes stale credentials', async () => {
  for (const after of [null, { access_token: 'other', user: { id: 'other-player' } }]) {
    let current = session;
    const account = setup(async url => { const response = await good(url); if (url.includes('/api/dashboard')) current = after; return response; }, async () => current);
    await assert.rejects(() => account.requireOnline());
    assert.equal(account.token, null); assert.equal(account.identity, null);
  }
});

test('sign-in verifies once and waits for any older session check before verifying', async () => {
  let requests = 0;
  const first = Promise.withResolvers();
  let old = false;
  const account = setup(url => { requests++; return good(url); }, async () => old ? first.promise : session);
  await account.refreshAfterSignIn();
  assert.equal(requests, 2);
  old = true;
  const previous = account.refresh();
  old = false;
  const pending = account.refreshAfterSignIn();
  first.resolve(null);
  await previous;
  await pending;
  assert.equal(requests, 4);
  assert.equal(account.identity, session.user.id);
});

test('identity and profile checks overlap without trusting a partial result', async () => {
  for (const first of ['profile', 'identity']) {
    const checks = { profile: Promise.withResolvers(), identity: Promise.withResolvers() };
    const started = new Set();
    const account = setup(async url => {
      const key = url.includes('/auth/') ? 'identity' : 'profile';
      started.add(key);
      await checks[key].promise;
      return good(url);
    });
    const pending = account.refresh();
    await new Promise(setImmediate);
    assert.deepEqual(started, new Set(['identity', 'profile']));
    checks[first].resolve();
    await new Promise(setImmediate);
    assert.equal(account.identity, null);
    assert.equal(account.snapshot().status, 'checking');
    checks[first === 'profile' ? 'identity' : 'profile'].resolve();
    await pending;
    assert.equal(account.snapshot().status, 'online');
  }
});

test('invalid credentials promptly cancel an outstanding profile read', async () => {
  let cancelled = false;
  const account = setup(async (url, { signal }) => {
    if (url.includes('/auth/')) return new Response('{}', {status: 401});
    return new Promise((_, reject) => signal.addEventListener('abort', () => {
      cancelled = true;
      reject(signal.reason);
    }));
  });
  await account.refresh();
  assert.equal(cancelled, true);
  assert.equal(account.snapshot().status, 'signed-out');
  assert.equal(account.token, null);
});

test('social and reward notifications avoid duplicate checks but rotations, actions and sign-out are honored', async () => {
  let current = session, calls = 0;
  const account = setup(url => { calls++; return good(url); }, async () => current);
  await account.refresh();
  for (let i = 0; i < 10; i++) await account.refreshIfSessionChanged();
  assert.equal(calls, 2);
  await account.requireOnline();
  assert.equal(calls, 4);
  current = { ...session, access_token: 'refreshed-token' };
  await account.refreshIfSessionChanged();
  assert.equal(calls, 6);
  assert.equal(account.token, current.access_token);
  current = null;
  await account.refreshIfSessionChanged();
  assert.equal(account.snapshot().status, 'signed-out');
  assert.equal(account.identity, null);
  assert.equal(account.token, null);
});
