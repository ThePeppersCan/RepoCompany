'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { openSprout } = require('../lib/sprout.cjs');

const env = { LOCALAPPDATA: 'C:\\Local', SystemRoot: 'C:\\Windows', REPO_SPROUT_PATH: 'C:\\Preview\\Sprout.exe' };
const alias = 'C:\\Local\\Microsoft\\WindowsApps\\Sprout.exe';
const installed = 'C:\\Local\\RepoCompany\\Sprout\\Application\\Sprout.exe';

test('missing Sprout opens the preview without a Windows process, even with a development override', async () => {
  const paths = [];
  let calls = 0;
  const stat = async file => { paths.push(file); throw Error('not installed'); };
  const run = async () => { calls++; };
  assert.equal(await openSprout({ env, stat, run }), false);
  assert.deepEqual(paths, [alias, installed]);
  assert.equal(calls, 0);
});

test('both install markers use the same bounded, hidden package activation, never the discovered file', async () => {
  const calls = [];
  const run = async (...args) => { calls.push(args); return { stdout: 'opened' }; };
  for (const file of [alias, installed]) {
    const stat = async item => item === file ? {} : null;
    assert.equal(await openSprout({ env, stat, run }), true);
  }
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], calls[1]);
  const [exe, argv, options] = calls[0];
  assert.equal(exe, 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
  assert.equal(options.shell, false);
  assert.equal(options.windowsHide, true);
  assert.ok(options.timeout > 0 && options.timeout < 10000);
  assert.ok(argv.includes('-NoProfile') && argv.includes('-NonInteractive'));
  const script = argv.at(-1);
  assert.match(script, /Get-AppxPackage -Name 'RepoCompany\.Sprout'/);
  assert.match(script, /Get-AuthenticodeSignature/);
  assert.match(script, /PackageFamilyName \+ '!Sprout'/);
  assert.doesNotMatch(script, /C:\\Local|C:\\Preview|REPO_SPROUT_PATH/);
});

test('timeouts, failed verification and unknown Windows responses all request the preview', async () => {
  const stat = async () => ({});
  for (const run of [async () => { throw Error('timeout'); }, async () => ({ stdout: 'unavailable' })]) {
    assert.equal(await openSprout({ env, stat, run }), false);
  }
});

function portal({ mainFrame = true, origin = 'https://repocompany.uk' } = {}) {
  const events = [], clicks = [], calls = [], listeners = new Map();
  const document = { documentElement: { dataset: {} }, readyState: 'loading', addEventListener() {} };
  class Element {
    isConnected = true;
    hidden = false;
    closest(selector) { return selector === '.repo-sprout, [data-open-sprout]' ? this : null; }
    getClientRects() { return this.hidden ? [] : [{}]; }
  }
  const ipcRenderer = {
    on(name,listener) {listeners.set(name,listener);},
    invoke(...args) {
      const call = Promise.withResolvers();
      calls.push({ args, ...call });
      return call.promise;
    }
  };
  vm.runInNewContext(readFileSync(path.join(__dirname, '../portal-preload.cjs'), 'utf8'), {
    setTimeout() {}, process: { isMainFrame: mainFrame }, location: { origin }, document, Element, Event, CustomEvent,
    require: () => ({ ipcRenderer }), dispatchEvent: event => events.push(event.type),
    addEventListener(name, handler) { if (name === 'click') clicks.push(handler); }
  });
  const target = new Element();
  return {
    library:()=>listeners.get('launcher:portal-library')(),
    calls, target, ready: document.documentElement.dataset.sproutBridge,
    previews: () => events.filter(event => event === 'repo-sprout-preview').length,
    click: (isTrusted = true) => Promise.all(clicks.map(handler => handler({ target, isTrusted })))
  };
}

test('subframes, foreign pages, hidden controls and synthetic clicks cannot launch Sprout', async () => {
  for (const h of [portal({ mainFrame: false }), portal({ origin: 'https://other.test' })]) {
    assert.equal(h.ready, undefined);
    await h.click();
    assert.equal(h.calls.length, 0);
  }
  const h = portal();
  assert.equal(h.ready, 'ready');
  await h.click(false);
  h.target.hidden = true;
  await h.click();
  assert.equal(h.calls.length, 0);
  assert.equal(h.previews(), 0);
});

test('one trusted click asks only for Sprout and previews only when activation is unavailable', async () => {
  const h = portal();
  const pending = h.click();
  await h.click();
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.calls[0].args, ['launcher:open-sprout']);
  h.calls[0].resolve(true);
  await pending;
  assert.equal(h.previews(), 0);
  const absent = h.click();
  h.calls[1].resolve(false);
  await absent;
  assert.equal(h.previews(), 1);
  const failed = h.click();
  h.calls[2].reject(Error('Windows unavailable'));
  await failed;
  assert.equal(h.previews(), 2);
});

test('navigation supersedes an outstanding Sprout activation', async () => {
  const h = portal();
  const pending = h.click();
  h.library();
  h.calls[0].resolve(false);
  await pending;
  assert.equal(h.previews(), 0);
});
