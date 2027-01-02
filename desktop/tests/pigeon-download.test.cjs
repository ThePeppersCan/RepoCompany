'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { installers, downloadInstaller } = require('../lib/toolshed-download.cjs');

const name = 'Pigeon-Setup-1.1.0-windows-x64.exe';
const url = 'https://github.com/ThePeppersCan/RepoCompany/releases/download/pigeon-v1.1.0/' + name;
const size = 12398862;
const sha256 = '8a12542b8eab1a58a9dc48e5bf679861df9bdfe2d49abc6623360d7f311fd1e0';

test('Pigeon package, release details, icon and bundled assets agree', async () => {
  const root = path.resolve(__dirname, '../..');
  const bundle = require('../royal-ui/assets.json');
  assert.deepEqual(installers.pigeon, { name: 'Pigeon', file: name, version: '1.1.0', url, size, sha256 });
  assert(Object.isFrozen(installers.pigeon));
  const file = bundle.files.find(x => x.endsWith('-account-toolshed.js'));
  const read = f => fs.readFile(path.join(root, f));
  const script = (await read('desktop/royal-ui' + file)).toString();
  assert.equal(script, (await read('account-toolshed.js')).toString().replaceAll('\r\n', '\n'));
  assert.match(script, /id:'pigeon'.*name:'Pigeon'.*image:'pigeon.png'.*version:'1.1.0'.*size:'12.4 MB'/);
  assert.match(script, /id:'riv'.*name:'RIV'.*version:'0.9.0'/);
  assert.doesNotMatch(script + JSON.stringify(bundle), /repolink/i);
  const icon = '/account-assets/toolshed/pigeon.png';
  assert.equal(bundle.sha256[icon], '44e0cccb8a0215b7db64d994672e697707f228844bc0ca037116989d17572d7a');
  assert.deepEqual(await read(icon), await read('desktop/royal-ui' + icon));
});

test('Pigeon rejects partial, unverified or unexpected downloads and accepts only the reviewed release', async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'toolshed-pigeon-'));
  const destination = path.join(folder, name);
  t.after(async () => {
    assert.equal(path.dirname(folder), path.resolve(os.tmpdir()));
    assert(path.basename(folder).startsWith('toolshed-pigeon-'));
    await fs.rm(folder, { recursive: true, force: true });
  });
  const progress = [], calls = [];
  const options = { destination, url: 'https://example.invalid/ignore', onProgress: (n,total) => progress.push([n,total]) };
  const replies = [
    Response.redirect('https://example.invalid/other'),
    new Response('short'),
    new Response(Buffer.alloc(size + 1)),
    new Response(Buffer.alloc(size)),
    Response.redirect('https://release-assets.githubusercontent.com/asset?sig=fixture'),
    new Response(Buffer.alloc(size))
  ];
  t.mock.method(globalThis, 'fetch', async (asset, opts) => {
    calls.push(String(asset));
    assert.equal(opts.redirect, 'manual');
    return replies.shift();
  });
  for (const id of ['toString', 'pigeons', 'toolshed-pigeon', ['pigeon'], null]) {
    await assert.rejects(downloadInstaller(id, options), /Unknown Toolshed release/);
  }
  assert.equal(calls.length, 0);
  for (const reason of [/redirect/, /verification/, /exceeds/, /verification/]) {
    await assert.rejects(downloadInstaller('pigeon', options), reason);
    assert.deepEqual(await fs.readdir(folder), []);
    assert(progress.every(([n,total]) => n < size && total === size));
  }
  // The success fixture has no installer bytes. Check the exact digest and byte count.
  let bytes = 0;
  t.mock.method(crypto, 'createHash', algorithm => {
    assert.equal(algorithm, 'sha256');
    return { update(chunk) { bytes += chunk.length; }, digest() { assert.equal(bytes, size); return sha256; } };
  });
  assert.equal(await downloadInstaller('pigeon', options), destination);
  assert.deepEqual(calls, [...Array(5).fill(url), 'https://release-assets.githubusercontent.com/asset?sig=fixture']);
  assert.deepEqual(progress.at(-1), [size, size]);
  assert.equal((await fs.stat(destination)).size, size);
  await assert.rejects(downloadInstaller('pigeon', options), { code: 'EEXIST' });
  assert.deepEqual(await fs.readdir(folder), [name]);
  if (process.platform === 'win32') {
    assert.equal(await fs.readFile(destination + ':Zone.Identifier', 'utf8'), '[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=' + url + '\r\n');
  }
});
