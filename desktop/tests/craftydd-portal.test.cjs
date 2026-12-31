'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

// Exercise the isolated preload with the existing Windows settings controls
// already mounted. Native state and the deferred DOM render are separate steps.
function portal() {
  const ipc = new Map(), clicks = [], requests = [], timers = [];
  class Element {
    dataset = {};
    children = [];
    append(child) { child.remove(); child.parentElement = this; this.children.push(child); }
    remove() {
      if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(item => item !== this);
      this.parentElement = null;
    }
    closest(selector) { return selector === 'button,a' ? this : null; }
    matches() { return false; }
    getAttribute() { return null; }
    setAttribute() {}
    addEventListener() {}
  }
  const controls = new Element(), dialog = new Element(), section = new Element();
  dialog.dataset.accountTab = 'settings';
  const check = new Element(), restart = new Element();
  const client = { '#launcher-client-controls': controls, '#launcher-client-check': check, '#launcher-client-restart': restart };
  section.querySelector = selector => client[selector] || new Element();
  const nodes = {
    'account-menu': dialog, 'account-content': new Element(), 'launcher-update-settings': section,
    'launcher-account-style': new Element(), 'launcher-library-tab': new Element()
  };
  const document = {
    documentElement: new Element(), body: new Element(), readyState: 'loading', addEventListener() {},
    getElementById: id => nodes[id], querySelectorAll: () => [], querySelector: () => null,
    createElement: () => new Element()
  };
  const ipcRenderer = {
    on(channel, listener) { ipc.set(channel, listener); },
    invoke(...args) {
      const call = Promise.withResolvers();
      requests.push({ args, ...call });
      return call.promise;
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../portal-preload.cjs'), 'utf8'), {
    process: { isMainFrame: true }, location: { origin: 'https://repocompany.uk' },
    require: () => ({ ipcRenderer }), document, Element, Event, CustomEvent, dispatchEvent() {},
    addEventListener(name, listener) { if (name === 'click') clicks.push(listener); },
    setTimeout(callback) { timers.push(callback); }, clearTimeout() {}
  });
  function click(target, isTrusted = true) {
    for (const listener of clicks) listener({ target, isTrusted, preventDefault() {}, stopImmediatePropagation() {} });
  }
  return {
    dialog, requests, click, check, restart, buttons: () => controls.children,
    update: launcherUpdate => ipc.get('launcher:state')({}, { launcherUpdate }),
    send: account => ipc.get('launcher:state')({}, { account }),
    render: () => timers.splice(0).forEach(callback => callback())
  };
}

const allowed = { status: 'online', canPlayCraftydd: true };
test('Settings disables launcher actions until the native request settles, even before a state event', async () => {
  for (const [button, action] of [['check', 'launcher-update'], ['restart', 'launcher-restart']]) {
    const h = portal();
    h.update({ status: 'ready', canRestart: true }); h.render();
    assert.equal(h[button].disabled, false);
    h.click(h[button]); h.render();
    assert.equal(h[button].disabled, true);
    assert.deepEqual(h.requests[0].args, ['launcher:portal', action, undefined]);
    h.requests[0].resolve();
    await new Promise(setImmediate); h.render();
    assert.equal(h[button].disabled, false);
    h.update({ status: 'downloading', canRestart: false }); h.render();
    assert.equal(h[button].disabled, true);
  }
});

test('only explicit native permission on an online account adds one Craftydd button in client settings', () => {
  const h = portal();
  for (const account of [
    { status: 'online', username: 'CatAsthma', displayName: 'CovidPanda' },
    { status: 'online', canPlayCraftydd: 'true' },
    { ...allowed, status: 'checking' }, { ...allowed, status: 'offline' }, { ...allowed, status: 'signed-out' }
  ]) {
    h.send(account); h.render();
    assert.equal(h.buttons().length, 0);
  }
  h.send(allowed); h.render(); h.send(allowed); h.render();
  assert.equal(h.buttons().length, 1);
  const [button] = h.buttons();
  assert.equal(button.textContent, 'Play Craftydd');
  assert.equal(button.type, 'button');
  h.dialog.dataset.accountTab = 'profile'; h.send(allowed); h.render();
  assert.equal(h.buttons().length, 0);
});

test('only trusted clicks launch, duplicate requests coalesce, and account changes invalidate stale buttons', async () => {
  const h = portal();
  h.send(allowed); h.render();
  const [button] = h.buttons();
  h.click(button, false);
  h.click(Object.create(button));
  assert.equal(h.requests.length, 0);
  h.click(button); h.click(button); h.render();
  assert.equal(button.disabled, true);
  assert.equal(button.textContent, 'Opening Craftydd…');
  assert.equal(h.requests.length, 1);
  assert.deepEqual(h.requests[0].args, ['launcher:portal', 'play-craftydd', undefined]);
  h.requests[0].resolve();
  await new Promise(setImmediate); h.render();
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, 'Play Craftydd');
  h.send({ status: 'online', canPlayCraftydd: false });
  h.click(button); h.render();
  assert.equal(h.buttons().length, 0);
  h.send(allowed); h.render(); h.click(button);
  assert.equal(h.requests.length, 1);
});
