'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createToolshedAction } = require('../lib/toolshed.cjs');

function setup(result, downloadRiv) {
  const events = [];
  const app = { getPath(key) { assert.equal(key, 'downloads'); return __dirname; } };
  const dialog = {
    async showSaveDialog(parent, options) {
      assert.equal(parent, 'owner');
      assert.equal(options.defaultPath, path.join(__dirname, 'RIV-Setup.exe'));
      assert.match(options.title, /unsigned/);
      return result;
    }
  };
  const invoke = createToolshedAction({ app, dialog, download(id, request) {
    assert.equal(id, 'riv');
    return downloadRiv(request);
  } });
  return {
    run: (destroyed = false) => invoke('riv', 'owner', {
      isDestroyed: () => destroyed, send: (...args) => events.push(args)
    }),
    events
  };
}
const filePath = path.join(__dirname, 'RIV-test-' + process.pid + '.exe');

test('Pigeon opens its own verified save flow and serializes the native dialog with RIV', async () => {
  const events = [], names = [];
  const contents = { isDestroyed: () => false, send: (...args) => events.push(args) };
  const run = createToolshedAction({
    app: { getPath: () => __dirname },
    dialog: { async showSaveDialog(parent, options) {
      names.push(path.basename(options.defaultPath));
      assert.match(options.title, /Pigeon 1\.1\.0 for Windows x64 \(unsigned installer\)/);
      return { filePath };
    } },
    async download(id, { destination, onProgress }) {
      assert.equal(id, 'pigeon');
      assert.equal(destination, filePath);
      onProgress(325, 12398862);
    }
  });
  for (const fake of ['unknown', '__proto__', 'constructor', 'sprout', ['pigeon'], null])
    assert.deepEqual(await run(fake, 'owner', contents), { state: 'error' });
  assert.deepEqual(names, []);
  const save = run('pigeon', 'owner', contents);
  assert.deepEqual(await run('riv', 'owner', contents), { state: 'error' });
  assert.deepEqual(await save, { state: 'saved' });
  assert.deepEqual(names, ['Pigeon-Setup-1.1.0-windows-x64.exe']);
  assert.deepEqual(events, [['launcher:toolshed-pigeon-progress', { received: 325, total: 12398862 }]]);
});

test('Toolshed saves only to the selected name and reports counts without exposing paths', async () => {
  let dest;
  const { run, events } = setup({ filePath }, async ({ destination, onProgress }) => {
    dest = destination;
    onProgress(123, 62355010);
  });
  const first = run();
  assert.deepEqual(await run(), { state: 'error' });
  assert.deepEqual(await first, { state: 'saved' });
  assert.equal(dest, filePath);
  assert.deepEqual(events, [['launcher:toolshed-riv-progress', { received: 123, total: 62355010 }]]);
});
test('Toolshed requires an active view, confirmation and a new executable filename', async () => {
  let requests = 0;
  const download = async () => { ++requests; };
  for (const [result, closed, state] of [
    [{ canceled: true }, false, 'cancelled'], [{ filePath }, true, 'cancelled'],
    [{ filePath: 'relative.exe' }, false, 'error'], [{ filePath: filePath + '.txt' }, false, 'error'],
    [{ filePath: filePath + ':alt.exe' }, false, 'error'], [{ filePath: process.execPath }, false,
      process.platform === 'win32' ? 'exists' : 'error']
  ]) assert.deepEqual(await setup(result, download).run(closed), { state });
  assert.equal(requests, 0);
});
test('Toolshed returns a generic failure then permits a retry', async () => {
  let attempt = 0;
  const { run } = setup({ filePath }, async () => {
    if (!attempt++) throw Error('Cannot write to ' + filePath);
  });
  assert.deepEqual(await run(), { state: 'error' });
  assert.deepEqual(await run(), { state: 'saved' });
});
