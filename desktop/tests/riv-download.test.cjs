'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { downloadInstaller } = require('../lib/toolshed-download.cjs');
const downloadRiv = options => downloadInstaller('riv', options);

const RELEASE = 'https://github.com/ThePeppersCan/RIV-Releases/releases/download/v0.9.0/RIV-Setup.exe';
const ASSET = 'https://release-assets.githubusercontent.com/github-production-release-asset/123/abc?sig=example';
const SIZE = 62355010;
const SHA256 = '30f41f812459f23a6fd5ef8d8af830cdf9d583c92745aa595a84c7487892cff2';

async function fixture(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'riv-download-test-'));
  t.after(async () => {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    assert.ok(path.basename(directory).startsWith('riv-download-test-'));
    await fs.rm(directory, { recursive: true, force: true });
  });
  const destination = path.join(directory, 'RIV-Setup.exe'), requests = [], replies = [], progress = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(String(url));
    assert.equal(options.redirect, 'manual');
    assert.ok(options.signal instanceof AbortSignal);
    assert.ok(replies.length, 'unexpected request');
    return replies.shift()(options);
  });
  const save = () => downloadRiv({ destination, onProgress: (received, total) => progress.push([received, total]) });
  return { directory, destination, requests, replies, progress, save };
}

// Exercise the real byte limit, stream, file and publication code offline,
// without embedding an executable or adding a production test override.
function payload(bytes = SIZE) {
  const chunk = new Uint8Array(1024 * 1024);
  return new Response(new ReadableStream({
    pull(controller) {
      if (!bytes) return controller.close();
      const part = chunk.subarray(0, bytes);
      bytes -= part.length;
      controller.enqueue(part);
    }
  }));
}

function simulateVerifiedDigest(t) {
  let hashed = 0;
  t.mock.method(crypto, 'createHash', algorithm => {
    assert.equal(algorithm, 'sha256');
    return {
      update(chunk) { hashed += chunk.length; },
      digest(format) {
        assert.equal(format, 'hex');
        assert.equal(hashed, SIZE);
        return SHA256;
      }
    };
  });
}

test('uses the fixed version and one HTTPS asset redirect, publishing only verified bytes', async t => {
  const f = await fixture(t);
  simulateVerifiedDigest(t);
  // All chunks arriving in a single interval should only emit start and finish.
  t.mock.method(performance, 'now', () => 10);
  f.replies.push(() => Response.redirect(ASSET), () => payload());
  assert.equal(await f.save(), f.destination);
  assert.deepEqual(f.requests, [RELEASE, ASSET]);
  assert.deepEqual(await fs.readdir(f.directory), ['RIV-Setup.exe']);
  assert.equal((await fs.stat(f.destination)).size, SIZE);
  assert.deepEqual(f.progress, [[0, SIZE], [SIZE, SIZE]]);
  if (process.platform === 'win32') {
    const marker = await fs.readFile(f.destination + ':Zone.Identifier', 'utf8');
    assert.match(marker, /^\[ZoneTransfer\]\r\nZoneId=3\r\n/);
    assert.ok(marker.includes('HostUrl=' + RELEASE));
    assert.ok(!marker.includes('sig='));
  }
});

test('uses exclusive copy on filesystems without hard links or alternate data streams', async t => {
  const f = await fixture(t);
  simulateVerifiedDigest(t);
  const unsupported = () => { throw Object.assign(Error('Not supported'), { code: 'ENOTSUP' }); };
  t.mock.method(fs, 'link', unsupported);
  if (process.platform === 'win32') t.mock.method(fs, 'writeFile', unsupported);
  const copy = t.mock.method(fs, 'copyFile');
  f.replies.push(() => payload());
  await f.save();
  assert.equal(copy.mock.callCount(), 1);
  assert.equal(copy.mock.calls[0].arguments[2], fs.constants.COPYFILE_EXCL);
  assert.equal((await fs.stat(f.destination)).size, SIZE);
  assert.deepEqual(await fs.readdir(f.directory), ['RIV-Setup.exe']);
});

test('refuses an existing destination or a colliding temporary file before any request', async t => {
  const f = await fixture(t);
  await fs.writeFile(f.destination, 'original');
  await assert.rejects(f.save(), { code: 'EEXIST' });
  assert.equal(await fs.readFile(f.destination, 'utf8'), 'original');
  t.mock.method(crypto, 'randomUUID', () => 'collision');
  const existingPart = path.join(f.directory, '.riv-collision.part');
  await fs.writeFile(existingPart, 'other download');
  await assert.rejects(downloadRiv({ destination: path.join(f.directory, 'other.exe') }), { code: 'EEXIST' });
  assert.equal(await fs.readFile(existingPart, 'utf8'), 'other download');
  assert.deepEqual(f.requests, []);
});

test('does not overwrite a file created while downloading or report completion', async t => {
  const f = await fixture(t);
  simulateVerifiedDigest(t);
  f.replies.push(async () => {
    await fs.writeFile(f.destination, 'created later');
    return payload();
  });
  await assert.rejects(f.save(), { code: 'EEXIST' });
  assert.equal(await fs.readFile(f.destination, 'utf8'), 'created later');
  assert.deepEqual(await fs.readdir(f.directory), ['RIV-Setup.exe']);
  assert.ok(f.progress.at(-1)[0] < SIZE);
});

test('rejects alternate hosts, credentials, downgrade, nonstandard ports and redirect chains', async t => {
  const f = await fixture(t);
  for (const location of [
    'http://release-assets.githubusercontent.com/x', 'https://release-assets.githubusercontent.com.example.org/x',
    'https://user@release-assets.githubusercontent.com/x', 'https://release-assets.githubusercontent.com:8443/x',
    'https://github.com/other/release', 'not-a-url'
  ]) {
    f.replies.push(() => new Response(null, { status: 302, headers: { location } }));
    await assert.rejects(f.save(), /redirect/);
    assert.deepEqual(f.requests.splice(0), [RELEASE]);
  }
  f.replies.push(() => Response.redirect(ASSET), () => Response.redirect(ASSET));
  await assert.rejects(f.save(), /response/);
  assert.deepEqual(f.requests, [RELEASE, ASSET]);
  assert.deepEqual(await fs.readdir(f.directory), []);
});

test('rejects bad headers, short or oversized streams and wrong SHA-256 without leaving files', async t => {
  const f = await fixture(t);
  for (const [reply, reason] of [
    [() => new Response('unavailable', { status: 503 }), /response/],
    [() => new Response('x', { headers: { 'content-length': '1' } }), /response/],
    [() => new Response('x', { headers: { 'content-encoding': 'gzip' } }), /response/],
    [() => payload(123), /verification/],
    [() => payload(SIZE + 1), /exceeds/],
    [() => payload(), /verification/],
    [() => { throw Error('connection lost'); }, /connection lost/]
  ]) {
    f.replies.push(reply);
    await assert.rejects(f.save(), reason);
    assert.deepEqual(await fs.readdir(f.directory), []);
    assert.ok(f.progress.at(-1)[0] < SIZE);
  }
});

test('aborts a stalled request and removes its partial file', async t => {
  const f = await fixture(t);
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) =>
    schedule(callback, ms === 30000 ? 1 : ms, ...args));
  f.replies.push(({ signal }) => new Promise((resolve, reject) => {
    const deadline = schedule(() => reject(Error('request did not abort')), 1000);
    signal.addEventListener('abort', () => { clearTimeout(deadline); reject(signal.reason); }, { once: true });
  }));
  await assert.rejects(f.save(), { name: 'AbortError' });
  assert.deepEqual(await fs.readdir(f.directory), []);
});
