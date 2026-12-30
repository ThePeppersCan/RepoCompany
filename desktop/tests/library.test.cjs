'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { Library, safeRemove } = require('../lib/library.cjs');

const ORIGIN = 'https://morogue.repocompany.uk';
const digest = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

async function fixture(t, { conditional = false } = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'repo-library-test-'));
  t.after(async () => { await fs.rm(directory, { recursive: true, force: true }); });
  const content = Buffer.from('<!doctype html><title>Fixture game</title>');
  let manifest = { schemaVersion: 1, gameId: 'morogue', version: '1.0.0', entry: 'index.html', files: [{ path: 'index.html', size: content.length, sha256: digest(content) }] };
  let body = () => new Response(content);
  const calls = [];
  const game = { id: 'morogue', origin: ORIGIN, entry: 'index.html', manifestUrl: ORIGIN + '/releases/manifest.json' };
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url === game.manifestUrl) {
      if (!conditional) return new Response(JSON.stringify(manifest));
      const etag = 'W/"' + digest(JSON.stringify(manifest)) + '"';
      if (options.headers?.['If-None-Match'] === etag) return new Response(null, { status: 304 });
      return Response.json(manifest, { headers: { ETag: etag, 'Cache-Control': 'no-store' } });
    }
    return body(url, options);
  };
  const root = path.join(directory, 'library');
  const library = new Library({ root, catalog: { games: [game] }, fetchImpl });
  await library.init();
  return { directory, root, library, game, fetchImpl, content, calls, setManifest: value => { manifest = value; }, setBody: fn => { body = fn; }, manifest: () => structuredClone(manifest) };
}

test('only installed games trigger update checks and weak ETags survive a restart', async t => {
  const f = await fixture(t, { conditional: true });
  const other = { ...f.game, id: 'manager', manifestUrl: ORIGIN + '/manager/manifest.json' };
  const catalog = { games: [f.game, other] };
  const library = new Library({ root: f.root, catalog, fetchImpl: f.fetchImpl });
  await library.checkUpdates();
  assert.equal(f.calls.length, 0);
  await library.install('morogue');
  const restarted = new Library({ root: f.root, catalog, fetchImpl: f.fetchImpl });
  f.calls.length = 0;
  const summary = await restarted.checkUpdates();
  assert.deepEqual(f.calls.map(c => c.url), [f.game.manifestUrl]);
  assert.match(f.calls[0].options.headers['If-None-Match'], /^W\//);
  assert.equal(summary.morogue.error, null);
  assert.equal(summary.morogue.availableVersion, '1.0.0');
  assert.equal(summary.manager.availableVersion, null);
  f.setManifest({ ...f.manifest(), version: '2.0.0' });
  assert.equal((await restarted.checkUpdates()).morogue.availableVersion, '2.0.0');
  assert.equal((await restarted.checkUpdates()).morogue.availableVersion, '2.0.0');
  assert.notEqual(f.calls[1].options.headers['If-None-Match'], f.calls[2].options.headers['If-None-Match']);
  await restarted.update('morogue');
  await restarted.install('morogue');
  // A 304 is sufficient to advertise a version, never to activate or repair one.
  assert.equal(f.calls.length, 5);
  for (const call of f.calls.slice(3)) assert.equal(call.options.headers['If-None-Match'], undefined);
  await restarted.uninstall('morogue');
  assert.equal((await restarted.checkUpdates()).morogue.availableVersion, null);
  assert.equal(f.calls.length, 5);
});

test('never trusts a 304 for a fresh install or caches an invalid manifest', async t => {
  const f = await fixture(t, { conditional: true });
  const fetch = f.library.fetchImpl;
  f.library.fetchImpl = async () => new Response(null, { status: 304 });
  await assert.rejects(f.library.install('morogue'), /HTTP 304/);
  f.library.fetchImpl = fetch;
  await f.library.install('morogue');
  f.setManifest({ ...f.manifest(), gameId: 'manager' });
  const failed = await f.library.checkUpdates();
  assert.match(failed.morogue.error, /manifest does not match/);
  assert.match((await f.library.checkUpdates()).morogue.error, /manifest does not match/);
});

test('a check that finishes after uninstall leaves the game uninstalled', async t => {
  const f = await fixture(t);
  await f.library.install('morogue');
  let finish;
  f.library.fetchImpl = () => new Promise(resolve => { finish = resolve; });
  const check = f.library.checkUpdates();
  await f.library.uninstall('morogue');
  finish(Response.json({ ...f.manifest(), version: '2.0.0' }));
  assert.equal((await check).morogue.availableVersion, null);
});

test('installs verified bytes, survives restart, and uninstall preserves account data outside game files', async t => {
  const f = await fixture(t);
  const saves = path.join(f.root, 'account-data'); await fs.mkdir(saves); await fs.writeFile(path.join(saves, 'preferences.json'), '{}');
  await f.library.install('morogue');
  const installed = f.library.getInstalled('morogue');
  assert.equal(await fs.readFile(path.join(installed.directory, 'index.html'), 'utf8'), f.content.toString());
  assert.equal(f.library.snapshot().morogue.status, 'installed');
  assert.ok(f.calls.every(call => call.options.redirect === 'error' && call.options.credentials === 'omit'));
  const restarted = new Library({ root: f.root, catalog: { games: [f.game] }, fetchImpl: f.fetchImpl }); await restarted.init();
  assert.deepEqual(restarted.getInstalled('morogue'), installed);
  await restarted.uninstall('morogue');
  assert.equal(restarted.getInstalled('morogue'), null);
  assert.equal(await fs.readFile(path.join(saves, 'preferences.json'), 'utf8'), '{}');
});

test('parallel downloads are bounded and a failed stream settles every writer before cleanup', {timeout:15000}, async t => {
  const f = await fixture(t), manifest = f.manifest();
  manifest.files = Array.from({ length: 9 }, (_, i) => ({ ...manifest.files[0], path: i ? `assets/${i}.js` : 'index.html' }));
  f.setManifest(manifest);
  let active = 0, peak = 0, completed = 0;
  // Synchronize writers explicitly. File verification can take longer than a
  // fixed delay on Windows, especially when other tests are using the disk.
  const initialBatch = Promise.withResolvers();
  f.setBody((_url, { signal }) => ({ ok: true, body: (async function* () {
    active++; peak = Math.max(peak, active);
    try {
      if (active === 4) initialBatch.resolve();
      await initialBatch.promise;
      if (signal.aborted) throw Object.assign(Error('cancelled'), { name: 'AbortError' });
      yield f.content;
      completed++;
    } finally { active--; }
  })() }));
  await f.library.install('morogue');
  assert.equal(completed, 9); assert.equal(peak, 4); assert.equal(active, 0);
  const previous = f.library.getInstalled('morogue');
  manifest.version = '2.0.0';
  for (const file of manifest.files) file.sha256 = digest(Buffer.alloc(file.size, 99));
  f.setManifest(manifest);
  let started = 0, settled = 0;
  const updateBatch = Promise.withResolvers();
  f.setBody((_url, { signal }) => ({ ok: true, body: (async function* () {
    const index = started++;
    if (started === 4) updateBatch.resolve();
    try {
      if (index === 0) { await updateBatch.promise; yield Buffer.alloc(f.content.length, 88); }
      else { await new Promise(resolve => { if (signal.aborted) resolve(); else signal.addEventListener('abort', resolve, { once: true }); }); throw Object.assign(Error('cancelled'), { name: 'AbortError' }); }
    } finally { await new Promise(resolve => setTimeout(resolve, 10)); settled++; }
  })() }));
  await assert.rejects(f.library.update('morogue'), /checksum/);
  assert.equal(started, 4); assert.equal(settled, started);
  assert.deepEqual(f.library.getInstalled('morogue'), previous);
  assert.deepEqual(await fs.readdir(path.join(f.root, 'games/morogue/staging')), []);
});

test('a checksum failure during an update leaves the previous active version playable', async t => {
  const f = await fixture(t); await f.library.install('morogue'); const previous = f.library.getInstalled('morogue');
  const next = f.manifest(); next.version = '2.0.0'; next.files[0].sha256 = digest(Buffer.alloc(f.content.length, 99));
  f.setManifest(next); f.setBody(() => new Response(Buffer.alloc(f.content.length, 88)));
  await assert.rejects(f.library.update('morogue'), /checksum/);
  assert.deepEqual(f.library.getInstalled('morogue'), previous);
  const pointer = JSON.parse(await fs.readFile(path.join(f.root, 'games/morogue/active.json'), 'utf8')); assert.equal(pointer.version, '1.0.0');
  assert.equal((await fs.readdir(path.join(f.root, 'games/morogue/versions'))).length, 1);
});

test('a one-file change fetches one payload and same-version repair replaces only missing or corrupt files', async t => {
  const f = await fixture(t), next = f.manifest();
  const bytes = Buffer.alloc(1024, 65), changed = Buffer.alloc(1024, 66);
  next.files = Array.from({ length: 100 }, (_, i) => ({
    path: i ? 'assets/' + i + '.txt' : 'index.html', size: bytes.length, sha256: digest(bytes)
  }));
  f.setManifest(next); f.setBody(() => new Response(bytes));
  const previous = await f.library.install('morogue');
  f.calls.length = 0;
  next.version = '2.0.0'; next.files[0].sha256 = digest(changed);
  f.setManifest(next); f.setBody(() => new Response(changed));
  const updated = await f.library.update('morogue');
  assert.deepEqual(f.calls.map(c => c.url), [f.game.manifestUrl, ORIGIN + '/releases/index.html']);
  assert.deepEqual(await fs.readFile(path.join(updated.directory, 'index.html')), changed);
  assert.deepEqual(await fs.readFile(path.join(previous.directory, 'index.html')), bytes);
  assert.equal(f.library.snapshot().morogue.bytes, bytes.length * 100);
  await fs.writeFile(path.join(updated.directory, 'assets/1.txt'), changed);
  await fs.unlink(path.join(updated.directory, 'assets/2.txt'));
  assert.deepEqual(await fs.readFile(path.join(previous.directory, 'assets/1.txt')), bytes, 'no hard links to rollback files');
  f.calls.length = 0;
  f.setBody(() => new Response(bytes));
  const repaired = await f.library.install('morogue');
  assert.deepEqual(f.calls.slice(1).map(c => c.url).sort(), [1,2].map(n => ORIGIN + '/releases/assets/' + n + '.txt'));
  for (const n of [1,2]) assert.deepEqual(await fs.readFile(path.join(repaired.directory, 'assets/' + n + '.txt')), bytes);
  assert.deepEqual(await fs.readFile(path.join(repaired.directory, 'index.html')), changed);
  assert.equal(f.library.snapshot().morogue.bytes, bytes.length * 100);
});

test('successful updates activate an immutable new directory and keep previous files intact', async t => {
  const f = await fixture(t); await f.library.install('morogue'); const previous = f.library.getInstalled('morogue');
  const next = f.manifest(); next.version = '2.0.0'; f.setManifest(next);
  await f.library.checkUpdates(); assert.equal(f.library.snapshot().morogue.availableVersion, '2.0.0');
  await f.library.update('morogue');
  assert.notEqual(f.library.getInstalled('morogue').directory, previous.directory);
  assert.equal(f.library.getInstalled('morogue').version, '2.0.0');
  assert.equal(await fs.readFile(path.join(previous.directory, 'index.html'), 'utf8'), f.content.toString());
});

test('explicit reinstall repairs corrupt files even when the published version is unchanged', async t => {
  const f = await fixture(t); await f.library.install('morogue'); const previous = f.library.getInstalled('morogue');
  await fs.writeFile(path.join(previous.directory, 'index.html'), 'corrupt installation');
  await f.library.install('morogue');
  const repaired = f.library.getInstalled('morogue');
  assert.equal(repaired.version, previous.version); assert.notEqual(repaired.directory, previous.directory);
  assert.equal(await fs.readFile(path.join(repaired.directory, 'index.html'), 'utf8'), f.content.toString());
});

test('failed same-version repair preserves the original active release without replacing any files', async t => {
  const f = await fixture(t), manifest = f.manifest();
  manifest.files.push({ ...manifest.files[0], path: 'missing.txt' });
  f.setManifest(manifest);
  const previous = await f.library.install('morogue');
  await fs.unlink(path.join(previous.directory, 'missing.txt'));
  const pointerPath = path.join(f.root, 'games/morogue/active.json'); const before = await fs.readFile(pointerPath, 'utf8');
  f.setBody(() => new Response(Buffer.alloc(f.content.length, 88)));
  await assert.rejects(f.library.install('morogue'), /checksum/);
  assert.deepEqual(f.library.getInstalled('morogue'), previous); assert.equal(await fs.readFile(pointerPath, 'utf8'), before);
  assert.equal(await fs.readFile(path.join(previous.directory, 'index.html'), 'utf8'), f.content.toString());
});

test('a junction inside an old install is never followed when reusing files', async t => {
  const f = await fixture(t);
  const previous = await f.library.install('morogue');
  const outside = path.join(f.directory, 'outside');
  await fs.mkdir(outside); await fs.writeFile(path.join(outside, 'item.txt'), f.content);
  const link = path.join(previous.directory, 'assets');
  try { await fs.symlink(outside, link, process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) { if (error.code === 'EPERM') { t.skip('Creating links is not permitted on this host.'); return; } throw error; }
  const manifest = f.manifest();
  manifest.version = '2.0.0'; manifest.files.push({ ...manifest.files[0], path: 'assets/item.txt' });
  f.setManifest(manifest);
  await assert.rejects(f.library.update('morogue'), /Linked/);
  assert.deepEqual(f.library.getInstalled('morogue'), previous);
  assert.deepEqual(await fs.readFile(path.join(outside, 'item.txt')), f.content);
  await fs.unlink(link);
});

test('cancels streaming work, removes staging, and never marks partial data installed', async t => {
  const f = await fixture(t);
  let started; const began = new Promise(resolve => { started = resolve; });
  f.setBody((_url, { signal }) => ({ ok: true, body: (async function* () {
    started(); yield f.content.subarray(0, 5);
    await new Promise(resolve => { if (signal.aborted) resolve(); else signal.addEventListener('abort', resolve, { once: true }); });
    yield f.content.subarray(5);
  })() }));
  const install = f.library.install('morogue'); const rejected = assert.rejects(install, { name: 'AbortError' });
  await began; await f.library.cancel('morogue'); await rejected;
  assert.equal(f.library.getInstalled('morogue'), null); assert.equal(f.library.snapshot().morogue.status, 'not-installed');
  assert.deepEqual(await fs.readdir(path.join(f.root, 'games/morogue/staging')), []);
});

test('cancelling an update at verification retains the active pointer', async t => {
  const f = await fixture(t); await f.library.install('morogue'); const previous = f.library.getInstalled('morogue');
  const next = f.manifest(); next.version = '2.0.0'; f.setManifest(next);
  f.library.on('change', snapshot => { if (snapshot.morogue.status === 'verifying') f.library.operations.get('morogue')?.controller.abort(); });
  await assert.rejects(f.library.update('morogue'), { name: 'AbortError' });
  assert.deepEqual(f.library.getInstalled('morogue'), previous);
  assert.equal(f.library.snapshot().morogue.status, 'installed');
});

test('rejects oversized streams and redirected sources without activating them', async t => {
  const f = await fixture(t); f.setBody(() => new Response(Buffer.alloc(f.content.length + 1)));
  await assert.rejects(f.library.install('morogue'), /exceeded/); assert.equal(f.library.getInstalled('morogue'), null);
  f.setBody(() => ({ ok: true, url: 'https://evil.test/data', body: (async function* () { yield f.content; })() }));
  await assert.rejects(f.library.install('morogue'), /trusted HTTPS/);
});

test('unknown ids, traversal and concurrent mutation are rejected before filesystem work', async t => {
  const f = await fixture(t);
  await assert.rejects(f.library.install('../outside')); await assert.rejects(f.library.uninstall('unknown'));
  let release; f.setBody(async () => { await new Promise(resolve => { release = resolve; }); return new Response(f.content); });
  const first = f.library.install('morogue');
  while (!release) await new Promise(resolve => setTimeout(resolve, 5));
  await assert.rejects(f.library.install('morogue'), /in progress/);
  await assert.rejects(f.library.uninstall('morogue'), /Cancel/);
  release(); await first;
});

test('refuses junctions and refuses removal outside the native library root', async t => {
  const f = await fixture(t); const outside = path.join(f.directory, 'outside'); await fs.mkdir(outside); await fs.writeFile(path.join(outside, 'keep.txt'), 'keep');
  await assert.rejects(safeRemove(f.root, outside), /outside/);
  const gameDirectory = path.join(f.root, 'games/morogue');
  try { await fs.symlink(outside, gameDirectory, process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) { if (error.code === 'EPERM') { t.skip('Creating links is not permitted on this host.'); return; } throw error; }
  await assert.rejects(f.library.install('morogue'), /Linked/);
  await assert.rejects(f.library.uninstall('morogue'), /Linked/);
  assert.equal(await fs.readFile(path.join(outside, 'keep.txt'), 'utf8'), 'keep');
  await fs.unlink(gameDirectory);
});

test('loads only explicit development payloads and applies the same integrity verification', async t => {
  const f = await fixture(t), release = path.join(f.directory, 'release'); await fs.mkdir(path.join(release, 'payload'), { recursive: true });
  await fs.writeFile(path.join(release, 'payload/index.html'), f.content); await fs.writeFile(path.join(release, 'manifest.json'), JSON.stringify(f.manifest()));
  const library = new Library({ root: path.join(f.directory, 'dev-library'), catalog: { games: [{ ...f.game, developmentManifest: path.join(release, 'manifest.json') }] }, fetchImpl: async () => { throw new Error('Unexpected network request.'); } });
  await library.init(); await library.install('morogue'); assert.equal(library.getInstalled('morogue').version, '1.0.0');
});
