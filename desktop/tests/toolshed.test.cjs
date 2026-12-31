'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRivAction } = require('../lib/toolshed.cjs');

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
  const invoke = createRivAction({ app, dialog, downloadRiv });
  return {
    run: (destroyed = false) => invoke('owner', {
      isDestroyed: () => destroyed, send: (...args) => events.push(args)
    }),
    events
  };
}
const filePath = path.join(__dirname, 'RIV-test-' + process.pid + '.exe');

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
