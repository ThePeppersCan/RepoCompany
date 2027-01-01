'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const desktop = path.resolve(__dirname, '..');

function harness({ hidden = false, electronOverrides = {}, timerOverrides = {} } = {}) {
  const app = Object.assign(new EventEmitter(), {
    isPackaged: false, setName() {}, setAppUserModelId() {}, setPath() {}, getPath: () => desktop,
    getVersion: () => 'test', requestSingleInstanceLock: () => true,
    // Tests drive pending callbacks without starting an actual native window.
    whenReady: () => new Promise(() => {}), quit() {}, exit() {}
  });
  const electron = { app, protocol: { registerSchemesAsPrivileged() {} }, ...electronOverrides };
  const context = vm.createContext({
    require: name => name === 'electron' ? electron : name.startsWith('./') ? require(path.join(desktop, name)) : require(name),
    __dirname: desktop, process: { env: hidden ? { REPO_LAUNCHER_HIDDEN_TEST: '1' } : {} },
    AbortController, AbortSignal, URL, Response, console, setInterval, clearInterval, setTimeout, clearTimeout, setImmediate, clearImmediate, ...timerOverrides
  });
  vm.runInContext(fs.readFileSync(path.join(desktop, 'main.cjs'), 'utf8'), context);
  return { context, app, run: code => vm.runInContext(code, context) };
}

test('late presence broadcasts never inspect notifications after the native window is destroyed', () => {
  const h = harness(); let syncs = 0;
  h.context.shutdownWindow = { isDestroyed: () => true, isVisible() { throw Error('Object has been destroyed'); }, webContents: { isDestroyed: () => false } };
  h.context.notifications = { sync() { syncs++; h.context.shutdownWindow.isVisible(); } };
  h.run('mainWindow=shutdownWindow;messageNotifications=notifications;');
  assert.doesNotThrow(() => h.run('broadcast()')); assert.equal(syncs, 0);
  h.context.shutdownWindow.isDestroyed = () => false;
  h.context.shutdownWindow.isVisible = () => true;
  h.run('broadcastTimer=1;broadcast()'); assert.equal(syncs, 1, 'active notification visibility still updates while state broadcasts are coalesced');
  h.run('quitting=true;broadcast()'); assert.equal(syncs, 1);
});

function portalHarness(options = {}) {
  const h = harness({ hidden: true, ...options });
  const frame = { url: 'https://repocompany.uk/#collection' };
  const contents = { isDestroyed: () => false, mainFrame: frame, send() {}, executeJavaScript: async () => {} };
  const calls = [];
  h.context.fixture = {
    contents,
    account: {
      token: 'TEST_ONLY_ACCESS_TOKEN', identity: 'TEST_ONLY_INTERNAL_ACCOUNT_ID',
      async requireOnline() { if (this.state.status !== 'online') throw Error('Sign in to Repo Company before continuing.'); return this.identity; },
      state: { status: 'online' }, snapshot: () => ({ status: 'online', username: 'LauncherTest', displayName: 'Launcher Test', error: '' })
    },
    library: { snapshot: () => ({ morogue: { status: 'installed', version: '0.1.0' } }), install: async id => { calls.push(id); return { installed: id }; } }
  };
  h.run('portalContents=fixture.contents; account=fixture.account; library=fixture.library;');
  return { ...h, contents, frame, calls, invoke: h.run('portalCommand') };
}

test('signed-out and offline clients cannot open the portal or use interactive library/settings commands', async () => {
  for (const status of ['checking', 'signed-out', 'offline']) {
    const h = portalHarness(); h.context.fixture.account.state.status = status;
    const visible = [];
    h.context.gateWindow = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send() {} } };
    h.context.gateView = { setVisible(value) { visible.push(value); } };
    h.run('mainWindow=gateWindow;portal=gateView;portalReady=true;setPortalVisible(true);');
    assert.equal(visible.at(-1), false);
    for (const action of ['install', 'update', 'uninstall', 'navigate', 'messages', 'automatic-game-updates', 'discord-presence']) await assert.rejects(h.run(`executeCommand(${JSON.stringify(action)},'morogue')`), /Sign in/);
    assert.deepEqual(h.calls, []);
    await assert.rejects(h.invoke({sender:h.contents,senderFrame:h.frame}, 'sign-in', {username:'example',password:'password',create:false}), /unavailable/);
  }
});

test('native login serializes authentication and only reveals the portal after final verification', async () => {
  const h = portalHarness(); let finish; const visibility = [];
  h.context.fixture.account.state.status = 'signed-out';
  let verifications = 0;
  h.context.fixture.account.refreshAfterSignIn = async () => { verifications++; h.context.fixture.account.state.status = 'online'; };
  h.contents.executeJavaScript = () => new Promise(resolve => { finish = resolve; });
  h.context.gateWindow = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send() {} } };
  h.context.gateView = { setVisible(value) { visibility.push(value); } };
  h.run('mainWindow=gateWindow;portal=gateView;portalReady=true;');
  const pending = h.run('signIn({username:"LauncherTest",password:"fixture-password",create:false})');
  await assert.rejects(h.run('signIn({username:"LauncherTest",password:"fixture-password",create:false})'), /already in progress/);
  h.run('account.state.status="online";setPortalVisible(true);');
  assert.equal(visibility.at(-1), false);
  finish({ok:true}); const result = await pending;
  assert.equal(verifications, 1);
  assert.equal(result.signingIn, false); assert.equal(visibility.at(-1), true);
  assert.ok(!JSON.stringify(result).includes('fixture-password'));
  await assert.rejects(h.run('signIn({username:"bad!",password:"fixture-password",create:false})'), /username and password/);
});

test('Current keeps the library hidden through the verified transition and rechecks account state', async () => {
  const h = portalHarness(), visible = [];
  let finish, signal;
  const started = new Promise(resolve => { signal = resolve; });
  h.context.fixture.account.state.status = 'signed-out';
  h.context.fixture.account.refreshAfterSignIn = async () => { h.context.fixture.account.state.status = 'online'; };
  h.contents.executeJavaScript = async () => ({ok:true});
  h.context.gateWindow = { isDestroyed: () => false, webContents: {
    isDestroyed: () => false, send() {},
    executeJavaScript: script => { signal(script); return new Promise(resolve => { finish = resolve; }); }
  } };
  h.context.gateView = { setVisible(value) { visible.push(value); } };
  h.run('mainWindow=gateWindow;portal=gateView;portalReady=true;');
  const login = h.run('signIn({username:"LauncherTest",password:"fixture-password",create:false})');
  assert.equal(await started, 'window.finishCurrentLogin?.()');
  assert.equal(h.run('signingIn'), true);
  h.run('setPortalVisible(true)');
  assert.equal(visible.at(-1), false);
  h.context.fixture.account.state.status = 'signed-out';
  finish(true);
  await assert.rejects(login, /session changed/);
  assert.equal(h.run('signingIn'), false);
  assert.equal(visible.includes(true), false);
});

test('an unresponsive Current animation cannot strand a verified account', async () => {
  const h = portalHarness();
  let limit;
  h.context.setTimeout = (fn, ms) => { limit = ms; return setImmediate(fn); };
  h.context.clearTimeout = clearImmediate;
  h.context.gateWindow = { isDestroyed: () => false, webContents: {
    isDestroyed: () => false, executeJavaScript: () => new Promise(() => {})
  } };
  h.run('mainWindow=gateWindow');
  await h.run('presentVerifiedLogin(portalContents)');
  assert.ok(limit > 0 && limit <= 1000);
});

function demoHarness() {
  const windows = [], scripts = [], verifiedOrigins = [], libraryCalls = [], externalLinks = [];
  function contents() {
    return Object.assign(new EventEmitter(), {
      destroyed: false, mainFrame: { url: '' }, isDestroyed() { return this.destroyed; },
      getURL() { return this.mainFrame.url; }, send() {},
      setWindowOpenHandler(handler) { this.openHandler = handler; }
    });
  }
  class DemoWindow {
    constructor(options) { windows.push(options); throw Error('Demos must use the website account bridge inside the launcher.'); }
  }
  const h = portalHarness({ electronOverrides: {
    BrowserWindow: DemoWindow,
    dialog: { showErrorBox() {}, showMessageBox: async () => { throw Error('Web demos must not show a Morogue run-exit dialog.'); } },
    shell: { openExternal: async url => { externalLinks.push(url); } }
  } });
  h.contents.getURL = () => h.frame.url;
  h.contents.executeJavaScript = async script => { scripts.push(script); return true; };
  h.context.fixture.account.identity = '11111111-2222-4333-8444-555555555555';
  h.context.fixture.account.requireOnline = async origin => { verifiedOrigins.push(origin); return '11111111-2222-4333-8444-555555555555'; };
  h.context.fixture.account.refresh = async () => {};
  h.context.fixture.library = { snapshot: () => ({}) };
  for (const name of ['install', 'update', 'uninstall', 'getInstalled', 'isBusy']) {
    h.context.fixture.library[name] = () => { libraryCalls.push(name); throw Error('Web demos must not access downloaded game installations.'); };
  }
  h.context.fixture.mainWindow = { isDestroyed: () => false, webContents: contents() };
  h.context.fixture.sharedSession = { flushStorageData() {} };
  h.run('mainWindow=fixture.mainWindow; sharedSession=fixture.sharedSession; library=fixture.library; portalReady=true;');
  return { ...h, windows, scripts, verifiedOrigins, libraryCalls, externalLinks, event: { sender: h.contents, senderFrame: h.frame } };
}

function dragonboundPortal(h, { delayScript = false } = {}) {
  const opened = [], loadedScripts = [], frame = { src: '' };
  const overlay = { hidden: true, classList: { contains: name => name === 'is-visible' && !overlay.hidden }, querySelector: () => frame };
  const launcher = {
    launcherBridgeVersion: 1,
    open(options) { opened.push(options.accountId); overlay.hidden = false; frame.src = 'https://dragonbound.repocompany.uk/?source=repocompany&repoBridge=fixture-nonce'; },
    close() { overlay.hidden = true; frame.src = ''; }
  };
  const world = {
    URL, location: { href: 'https://repocompany.uk/' }, dispatchEvent() {}, PageTransitionEvent: class {}, setTimeout, clearTimeout,
    window: { repoAccount: { state: { user: { id: h.context.fixture.account.identity } }, db: { auth: {} } }, demoLibrary: { close() {} } },
    document: {
      getElementById: id => id === 'dragonboundStandaloneOverlay' ? overlay : null,
      createElement: () => ({ remove() {} }),
      head: { append(script) { loadedScripts.push(script); if (!delayScript) finishLoad(); } }
    }
  };
  function finishLoad() { world.window.DragonboundStandaloneLauncher = launcher; loadedScripts.at(-1).onload(); }
  h.contents.executeJavaScript = async script => { h.scripts.push(script); return vm.runInNewContext(script, world); };
  h.run('portalContentsId=17;');
  return { world, opened, loadedScripts, overlay, frame, finishLoad };
}

test('only the actual portal top-level frame can invoke native game installation', async () => {
  const h = portalHarness();
  const result = await h.invoke({ sender: h.contents, senderFrame: h.frame }, 'install', 'morogue');
  assert.equal(result.installed, 'morogue'); assert.deepEqual(h.calls, ['morogue']);
  await assert.rejects(h.invoke({ sender: h.contents, senderFrame: h.frame }, 'install', '../morogue'), /Choose a game/);
  assert.deepEqual(h.calls, ['morogue']);
});

test('portal native actions reject forged senders, subframes, wrong origins and missing frames', async () => {
  const h = portalHarness();
  for (const event of [
    { sender: {}, senderFrame: h.frame },
    { sender: h.contents, senderFrame: { url: 'https://repocompany.uk/#collection' } },
    { sender: h.contents, senderFrame: null },
    { sender: h.contents }
  ]) await assert.rejects(h.invoke(event, 'install', 'morogue'), /belongs to the Repo Company website/);
  for (const origin of ['https://repocompany.uk.evil.example/', 'https://morogue.repocompany.uk/', 'http://repocompany.uk/', 'repo-launcher://app/index.html']) {
    h.frame.url = origin;
    await assert.rejects(h.invoke({ sender: h.contents, senderFrame: h.frame }, 'install', 'morogue'), /belongs to the Repo Company website/);
  }
  assert.deepEqual(h.calls, []);
});

test('a trusted portal cannot call shell-only actions or invent native commands', async () => {
  const h = portalHarness(), event = { sender: h.contents, senderFrame: h.frame };
  for (const action of ['window', 'website', 'openPath', 'executeJavaScript', '__proto__', '', null]) {
    await assert.rejects(h.invoke(event, action, 'morogue'), /desktop action is unavailable/);
  }
  assert.deepEqual(h.calls, []);
});

test('portal state exposes only public account and game metadata', async () => {
  const h = portalHarness();
  const value = await h.invoke({ sender: h.contents, senderFrame: h.frame }, 'state');
  assert.equal(value.account.username, 'LauncherTest'); assert.equal(value.catalog.games.length, 7);
  assert.deepEqual(Array.from(value.catalog.games.filter(game => game.delivery === 'hosted'), game => game.id), ['kure']);
  assert.deepEqual(Array.from(value.catalog.games.filter(game => game.delivery === 'download'), game => game.id), ['morogue', 'moratales', 'manager', 'comp-run']);
  assert.deepEqual(Array.from(value.catalog.demos, demo => demo.id), ['deadbeat', 'runners', 'broomflight', 'dragonbound', 'diver', 'goblin', 'rooftops', 'seas', 'sports']);
  assert.equal(value.library.morogue.status, 'installed');
  assert.doesNotMatch(JSON.stringify(value), /TEST_ONLY_ACCESS_TOKEN|TEST_ONLY_INTERNAL_ACCOUNT_ID|access_token|refresh_token|developmentManifest|manifestUrl|approvedOrigins/);
});

test('portal actions reject a destroyed or shutting-down website', async () => {
  const h = portalHarness(), event = { sender: h.contents, senderFrame: h.frame };
  h.contents.isDestroyed = () => true;
  await assert.rejects(h.invoke(event, 'install', 'morogue'), /belongs to the Repo Company website/);
  h.contents.isDestroyed = () => false; h.run('quitting=true;');
  await assert.rejects(h.invoke(event, 'state'), /belongs to the Repo Company website/);
  assert.deepEqual(h.calls, []);
});

test('web demo actions reject forged frames and arbitrary IDs before verifying or opening anything', async () => {
  const h = demoHarness();
  for (const event of [
    { sender: {}, senderFrame: h.frame },
    { sender: h.contents, senderFrame: { url: h.frame.url } },
    { sender: h.contents, senderFrame: null }
  ]) await assert.rejects(h.invoke(event, 'play-web', 'dragonbound'), /belongs to the Repo Company website/);
  for (const id of ['https://dragonbound.repocompany.uk/', '../diver', 'morogue', '__proto__', 'toString', '', null, undefined, {}]) {
    await assert.rejects(h.invoke(h.event, 'play-web', id), /demo/i);
  }
  assert.equal(h.verifiedOrigins.length, 0); assert.equal(h.windows.length, 0); assert.deepEqual(h.scripts, []);
  assert.deepEqual(h.libraryCalls, []); assert.deepEqual(h.externalLinks, []);
});

test('legacy demos and Dragonbound verify the live signed-in account before opening', async () => {
  for (const id of ['runners', 'broomflight', 'diver', 'dragonbound']) {
    for (const status of ['signed-out', 'offline']) {
      const h = demoHarness(); let verifications = 0;
      h.context.fixture.account.state.status = status;
      h.context.fixture.account.requireOnline = async () => { verifications++; throw Error(status === 'offline' ? 'Reconnect to play.' : 'Sign in before playing.'); };
      await assert.rejects(h.invoke(h.event, 'play-web', id), /Reconnect|Sign in/);
      assert.equal(verifications, 1); assert.equal(h.windows.length, 0); assert.deepEqual(h.scripts, []); assert.deepEqual(h.libraryCalls, []);
    }
  }
});

test('Runners mouse capture belongs only to its active, verified game frame', () => {
  const h = portalHarness();
  h.contents.getURL = () => 'https://repocompany.uk/';
  h.context.pointerWindow = { isDestroyed: () => false, isVisible: () => true, isMinimized: () => false, webContents: { isDestroyed: () => false } };
  h.run('mainWindow=pointerWindow;portalViewVisible=true;embeddedDemo={id:"runners",runtime:"runners",contents:fixture.contents,identity:account.identity};');
  const allow = h.run('canUseGamePointer'), details = { isMainFrame: false, requestingUrl: 'https://repocompany.uk/repo-runners/?embedded=1' };
  assert.equal(allow(h.contents, details, 'https://repocompany.uk'), true);
  assert.equal(allow(h.contents, details), true, 'request callbacks need no separate origin argument');
  for (const change of [{ isMainFrame: true }, { isMainFrame: undefined }, { requestingUrl: undefined }, { requestingUrl: 'https://repocompany.uk/' }, { requestingUrl: 'https://repocompany.uk/repo-runners/' }, { requestingUrl: 'https://example.org/repo-runners/?embedded=1' }]) assert.equal(allow(h.contents, { ...details, ...change }), false);
  assert.equal(allow(h.contents, details, 'https://example.org'), false);
  assert.equal(allow({ ...h.contents }, details), false);
  for (const [disable, restore] of [
    ['portalViewVisible=false', 'portalViewVisible=true'],
    ['quitting=true', 'quitting=false'],
    ['account.state.status="offline"', 'account.state.status="online"'],
    ['embeddedDemo.identity="another-user"', 'embeddedDemo.identity=account.identity'],
    ['embeddedDemo.id="broomflight"', 'embeddedDemo.id="runners"'],
    ['pointerWindow.isMinimized=()=>true', 'pointerWindow.isMinimized=()=>false'],
    ['pointerWindow.isVisible=()=>false', 'pointerWindow.isVisible=()=>true'],
    ['pointerWindow.isDestroyed=()=>true', 'pointerWindow.isDestroyed=()=>false']
  ]) { h.run(disable); assert.equal(allow(h.contents, details), false, disable); h.run(restore); }
  h.run('embeddedDemo=null'); assert.equal(allow(h.contents, details), false, 'closing the demo revokes mouse capture');
});

test('Runners, Broomflight and legacy demos open their website runtime without touching installed games', async () => {
  for (const id of ['deadbeat', 'runners', 'broomflight', 'diver', 'goblin', 'rooftops', 'seas', 'sports']) {
    const h = demoHarness(), opened = [];
    const demoUrl = value => value === 'deadbeat' ? 'https://deadbeat-nightmare-dash.fluffy-star-4855.chatgpt.site/' : value === 'runners' ? 'https://repocompany.uk/repo-runners/?embedded=1' : value === 'broomflight' ? 'https://repocompany.uk/broomflight/?embedded=1' : 'https://repocompany.uk/legacy-runtime.html?dashboard=' + value;
    const dialog = { open: false, querySelector: () => frame }, frame = { src: '' };
    const portalWorld = {
      URL, location: { href: 'https://repocompany.uk/' }, dispatchEvent() {}, PageTransitionEvent: class {},
      document: { getElementById: () => dialog, querySelector: () => frame },
      window: {
        repoAccount: { state: { user: { id: h.context.fixture.account.identity } } },
        demoLibrary: { close() {} },
        repoLegacy: {
          async close() { dialog.open = false; },
          async open(value) { opened.push(value); frame.src = demoUrl(value); dialog.open = true; }
        }
      }
    };
    h.contents.executeJavaScript = async script => vm.runInNewContext(script, portalWorld);
    h.run('portalContentsId=17;');
    const frameAllowed = value => {
      let result;
      h.run('handlePortalRequest')({ webContentsId: 17, resourceType: 'subFrame', url: demoUrl(value) }, decision => { result = !decision.cancel; });
      return result;
    };
    assert.equal(frameAllowed(id), false, 'the account requirement also blocks direct iframe launches');
    await h.invoke(h.event, 'play-web', id);
    await h.invoke(h.event, 'play-web', id);
    assert.deepEqual(opened, [id], 'repeat Play does not restart the current demo');
    assert.equal(h.verifiedOrigins.length, 2, 'even repeated Play verifies the live account');
    assert.equal(frameAllowed(id), true);
    assert.equal(frameAllowed(id === 'diver' ? 'sports' : 'diver'), false, 'the grant permits only the selected demo');
    assert.deepEqual(Array.from(h.run('state()').running), [id]);
    assert.equal(h.windows.length, 0); assert.deepEqual(h.libraryCalls, []); assert.deepEqual(h.run('state()').library, {});
    dialog.open = false;
    await h.invoke(h.event, 'web-demo-closed', id);
    assert.deepEqual(Array.from(h.run('state()').running), []);
    assert.equal(frameAllowed(id), false, 'closing the website demo revokes its iframe grant');
  }
});

test('Dragonbound uses the existing portal account through its fixed iframe bridge without installing a game', async () => {
  const h = demoHarness(), portal = dragonboundPortal(h);
  portal.world.window.DragonboundStandaloneLauncher = { open() { throw Error('The unversioned website bridge must be replaced with the bundled guarded bridge.'); } };
  const frameAllowed = (resourceType = 'subFrame') => {
    let allowed;
    h.run('handlePortalRequest')({ webContentsId: 17, resourceType, url: 'https://dragonbound.repocompany.uk/?source=repocompany&repoBridge=fixture-nonce' }, result => { allowed = !result.cancel; });
    return allowed;
  };
  assert.equal(frameAllowed(), false);
  await h.invoke(h.event, 'play-web', 'dragonbound');
  await h.invoke(h.event, 'play-web', 'dragonbound');
  assert.equal(h.verifiedOrigins.length, 2); assert.equal(h.windows.length, 0);
  assert.deepEqual(portal.opened, [h.context.fixture.account.identity], 'repeat Play preserves the existing authenticated frame');
  assert.equal(portal.loadedScripts.length, 1); assert.equal(portal.loadedScripts[0].src, '/__repo-launcher/dragonbound-web.js');
  assert.equal(portal.world.window.repoSupabaseClient, portal.world.window.repoAccount.db);
  assert.equal(frameAllowed(), true); assert.equal(frameAllowed('mainFrame'), false);
  assert.deepEqual(h.externalLinks, []); assert.deepEqual(h.libraryCalls, []);
  assert.deepEqual(Array.from(h.run('state()').running), ['dragonbound']);
  portal.overlay.hidden = true;
  await h.invoke(h.event, 'web-demo-closed', 'dragonbound');
  assert.equal(frameAllowed(), false); assert.equal(h.run('games.size'), 0);
  assert.deepEqual(Array.from(h.run('state()').running), []); assert.deepEqual(h.libraryCalls, []);
});

test('a delayed Dragonbound bridge cannot open after an account switch or failed script load', async () => {
  for (const failure of ['account-switch', 'script-error']) {
    const h = demoHarness(), portal = dragonboundPortal(h, { delayScript: true });
    const pending = h.invoke(h.event, 'play-web', 'dragonbound');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(portal.loadedScripts.length, 1);
    if (failure === 'account-switch') {
      h.context.fixture.account.identity = '66666666-2222-4333-8444-555555555555';
      portal.world.window.repoAccount.state.user.id = h.context.fixture.account.identity;
      h.run('accountChanged();'); portal.finishLoad();
    } else portal.loadedScripts[0].onerror();
    await assert.rejects(pending, /account changed|could not connect/);
    assert.deepEqual(portal.opened, []); assert.equal(h.run('embeddedDemo'), null); assert.deepEqual(h.libraryCalls, []);
  }
});

test('web demos cannot finish launching after the verified account changes or the launcher closes', async () => {
  for (const id of ['runners', 'broomflight', 'diver', 'dragonbound']) {
    for (const change of ['account', 'shutdown']) {
      const h = demoHarness(); let resolveAccount;
      h.context.fixture.account.requireOnline = () => new Promise(resolve => { resolveAccount = resolve; });
      const pending = h.invoke(h.event, 'play-web', id);
      if (change === 'account') h.context.fixture.account.identity = '66666666-2222-4333-8444-555555555555';
      else h.run('quitting=true;');
      resolveAccount('11111111-2222-4333-8444-555555555555');
      await assert.rejects(pending, /account changed|launcher is closing/);
      assert.equal(h.windows.length, 0); assert.deepEqual(h.scripts, []); assert.deepEqual(h.libraryCalls, []);
    }
  }
});

test('lost or switched accounts close web demos and revoke their runtime grants', async () => {
  for (const id of ['runners', 'broomflight', 'diver', 'dragonbound']) {
    for (const change of ['signed-out', 'offline', 'switch-account']) {
      const h = demoHarness();
      const portal = id === 'dragonbound' ? dragonboundPortal(h) : null;
      await h.invoke(h.event, 'play-web', id);
      if (change === 'switch-account') h.context.fixture.account.identity = '66666666-2222-4333-8444-555555555555';
      else h.context.fixture.account.state.status = change;
      h.run('accountChanged();');
      assert.deepEqual(Array.from(h.run('state()').running), []);
      assert.equal(h.run('games.size'), 0); assert.equal(h.run('embeddedDemo'), null);
      assert.equal(h.windows.length, 0); assert.deepEqual(h.libraryCalls, []);
      if (portal) { assert.equal(portal.overlay.hidden, true); assert.equal(portal.world.window.__repoLauncherDemoTicket, undefined); }
      else assert.match(h.scripts.at(-1), /repoLegacy\?\.close/);
    }
  }
});

test('legacy runtime URLs cannot bypass the demo gate through missing, unknown or encoded routes', () => {
  const h = demoHarness(); h.run('portalContentsId=17;');
  const request = (pathname, resourceType = 'subFrame') => {
    let cancelled;
    h.run('handlePortalRequest')({ webContentsId: 17, resourceType, url: 'https://repocompany.uk' + pathname }, result => { cancelled = result.cancel; });
    return cancelled;
  };
  for (const pathname of ['/legacy-runtime.html', '/legacy-runtime.html?dashboard=', '/legacy-runtime.html?dashboard=unknown', '/%6cegacy-runtime.html?dashboard=diver', '/legacy-runtime.html?dashboard=broomflight', '/broomflight', '/broomflight/', '/broomflight/index.html', '/%62roomflight/?embedded=1', '/legacy-runtime.html?dashboard=runners', '/repo-runners', '/repo-runners/', '/repo-runners/index.html', '/%72epo-runners/?embedded=1']) {
    assert.equal(request(pathname), true, pathname);
  }
  for (const collection of ['binder', 'slabs', 'pack']) {
    assert.equal(request('/legacy-runtime.html?dashboard=' + collection), false, 'existing collection tools remain usable');
    assert.equal(request('/legacy-runtime.html?dashboard=' + collection, 'mainFrame'), true, 'the collection runtime stays inside its website frame');
  }
  assert.deepEqual(h.scripts, []); assert.deepEqual(h.libraryCalls, []);
});

test('same-account refresh does not interrupt a demo opening, but sign-out cancels its pending launch', async () => {
  for (const signOut of [false, true]) {
    const h = demoHarness(); let finishOpen;
    h.contents.executeJavaScript = async script => {
      h.scripts.push(script);
      return script.includes('await window.repoLegacy.open(') ? new Promise(resolve => { finishOpen = resolve; }) : true;
    };
    const opening = h.invoke(h.event, 'play-web', 'diver');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(typeof finishOpen, 'function');
    h.run('accountChanged();');
    assert.equal(h.scripts.length, 1, 'same-account refresh does not reconcile a frame before it opens');
    if (signOut) h.context.fixture.account.state.status = 'signed-out';
    h.run('accountChanged();'); finishOpen(true);
    if (signOut) {
      await assert.rejects(opening, /demo could not open/);
      assert.equal(h.run('embeddedDemo'), null);
    } else {
      await opening;
      assert.equal(h.run('embeddedDemo.id'), 'diver');
      assert.equal(h.run('embeddedDemo.opening'), false);
    }
    assert.deepEqual(h.libraryCalls, []);
  }
});

test('pending portal failure after native view destruction does not touch destroyed handles', async () => {
  const h = harness(); let rejectLoad, touched = 0;
  const contents = { isDestroyed: () => false, send() {}, loadURL: () => new Promise((_resolve, reject) => { rejectLoad = reject; }) };
  h.context.handles = { contents, portal: { setVisible() { touched++; throw new Error('Destroyed native view'); } } };
  h.run('portalContents=handles.contents; portal=handles.portal;');
  const pending = h.run('loadPortal()');
  h.run('quitting=true; portalContents=null; portal=null; mainWindow=null;');
  rejectLoad(new Error('net::ERR_ABORTED'));
  await pending;
  assert.equal(touched, 0);
});

test('account lookup after portal destruction returns unavailable without reading the native view', async () => {
  const h = harness();
  h.context.destroyedPortal = { get webContents() { throw new Error('Destroyed view getter'); } };
  h.run('portal=destroyedPortal; portalContents=null; portalReady=true;');
  await assert.rejects(h.run('portalSession()'), /Portal unavailable/);
});

test('an in-flight account lookup rejection remains handled when the portal closes', async () => {
  const h = harness(); let rejectLookup;
  h.context.contents = { isDestroyed: () => false, getURL: () => 'https://repocompany.uk/', executeJavaScript: () => new Promise((_resolve, reject) => { rejectLookup = reject; }) };
  h.run('portalContents=contents; portalReady=true;');
  const pending = h.run('portalSession()');
  const rejected = assert.rejects(pending, /Destroyed frame/);
  h.run('quitting=true; portalContents=null; portalReady=false;');
  rejectLookup(new Error('Destroyed frame'));
  await rejected;
});

test('hidden native tests never reveal or focus the launcher through library navigation', () => {
  const h = harness({ hidden: true }); let revealed = 0;
  h.context.window = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send() {} }, show() { revealed++; }, focus() { revealed++; }, isMinimized: () => false };
  h.run('mainWindow=window; selectLibrary("morogue"); showWindow(mainWindow);');
  assert.equal(revealed, 0);
});

test('late navigation after shutdown is rejected without using a destroyed window', async () => {
  const h = harness();
  h.run('quitting=true; mainWindow=null; portal=null; portalContents=null;');
  await assert.rejects(h.run('navigate("account")'), /launcher is closing/);
  assert.doesNotThrow(() => h.run('selectLibrary("morogue"); bounds(); broadcast();'));
});

test('an aborted older portal load cannot replace a newer Account navigation with Library', async () => {
  const h = harness(); const pending = [];
  h.context.contents = { isDestroyed: () => false, send() {}, loadURL: () => new Promise((resolve, reject) => pending.push({ resolve, reject })) };
  h.run('portalContents=contents; view="account";');
  const first = h.run('loadPortal("#collection")');
  const second = h.run('loadPortal("#account/profile")');
  pending[0].reject(new Error('net::ERR_ABORTED')); await first;
  assert.equal(h.run('view'), 'account'); assert.equal(h.run('portalError'), ''); assert.equal(h.run('portalLoading'), true);
  pending[1].resolve(); await second;
  assert.equal(h.run('view'), 'account'); assert.equal(h.run('portalLoading'), false);
});

test('background game frames are denied without leaving Account, while top-level Play selects the right game', () => {
  const h = harness({ hidden: true });
  h.run('portalContentsId=17; view="account";');
  const handle = h.run('handlePortalRequest');
  let cancelled = false;
  handle({ webContentsId: 17, resourceType: 'subFrame', url: 'https://moratales.repocompany.uk/' }, result => { cancelled = result.cancel; });
  assert.equal(cancelled, true); assert.equal(h.run('view'), 'account'); assert.equal(h.run('selectedGame'), null);
  handle({ webContentsId: 17, resourceType: 'mainFrame', url: 'https://moratales.repocompany.uk/' }, result => { cancelled = result.cancel; });
  assert.equal(cancelled, true); assert.equal(h.run('view'), 'library'); assert.equal(h.run('selectedGame'), 'moratales');
  assert.equal(h.run('selectedGameRevision'), 1);
  h.run('selectLibrary("moratales");');
  assert.equal(h.run('selectedGameRevision'), 2);
});

test('only the exact appearance bridge can load behind the launcher website', () => {
  const h = harness({ hidden: true }); h.run('portalContentsId=17; view="account";');
  const handle = h.run('handlePortalRequest');
  for (const [pathname, allowed] of [['/interface/vampire-survivor/character-bridge.html', true], ['/interface/vampire-survivor/index.html', false], ['/preview.html', false]]) {
    let cancelled;
    handle({ webContentsId: 17, resourceType: 'subFrame', url: 'https://moratales.repocompany.uk' + pathname }, result => { cancelled = result.cancel; });
    assert.equal(cancelled, !allowed); assert.equal(h.run('view'), 'account');
  }
});

test('game session IPC is account-bound and close waits for a durable save', async () => {
  const h = portalHarness({ hidden: true });
  const identity = '11111111-2222-4333-8444-555555555555';
  let saved = 0, closed = 0, failure = false;
  const frame = { url: 'https://manager.repocompany.uk/' };
  const contents = { isDestroyed: () => closed > 0, mainFrame: frame, close() { closed++; }, executeJavaScript: async () => { saved++; if (failure) throw Error('Storage full'); return true; } };
  h.context.gameWindow = { __gameId: 'manager', __accountId: identity, view: { setVisible() {}, setBounds() {} }, webContents: contents };
  h.context.fixture.mainWindow = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send() {} }, contentView: { removeChildView() {} }, getContentSize: () => [1200, 800], isFullScreen: () => false };
  h.context.fixture.library.checkUpdates = async () => {};
  h.context.fixture.account.identity = identity;
  h.context.fixture.account.requireOnline = async () => h.context.fixture.account.identity;
  h.context.fixture.account.refresh = async () => {};
  h.contents.getURL = () => 'https://repocompany.uk/';
  h.contents.executeJavaScript = async () => ({ access_token: h.context.fixture.account.token, user: { id: h.context.fixture.account.identity } });
  h.run('mainWindow=fixture.mainWindow; portalReady=true; games.set("manager",gameWindow);');
  const invoke = h.run('gameCommand'), event = { sender: contents, senderFrame: frame };
  assert.equal((await invoke(event, 'session')).user.id, identity);
  h.context.fixture.account.identity = '66666666-2222-4333-8444-555555555555';
  await assert.rejects(invoke(event, 'session'), /account changed/);
  await assert.rejects(invoke({ sender: contents, senderFrame: { ...frame } }, 'session'), /belongs to the game/);
  failure = true;
  await assert.rejects(invoke(event, 'exit'), /Storage full/); assert.equal(closed, 0);
  failure = false;
  await invoke(event, 'exit'); assert.equal(saved, 2); assert.equal(closed, 1);
});

test('COMP-RUN cannot obtain a Repo Company access token through direct game IPC', async () => {
  const h = portalHarness({ hidden: true });
  const frame = { url: 'https://comp-run.fluffy-star-4855.chatgpt.site/' };
  const contents = { isDestroyed: () => false, mainFrame: frame };
  h.context.gameWindow = { __gameId: 'comp-run', __accountId: h.context.fixture.account.identity, webContents: contents };
  h.context.fixture.mainWindow = { isDestroyed: () => false, webContents: { isDestroyed: () => false } };
  let accountReads = 0, portalReads = 0;
  h.context.fixture.account.requireOnline = async () => { accountReads++; return h.context.fixture.account.identity; };
  h.contents.executeJavaScript = async () => { portalReads++; throw Error('Session must not be read'); };
  h.run('mainWindow=fixture.mainWindow; games.set("comp-run",gameWindow);');
  await assert.rejects(h.run('gameCommand')({ sender: contents, senderFrame: frame }, 'session'), /does not use Repo Company account sessions/);
  assert.equal(accountReads, 0); assert.equal(portalReads, 0);
});

test('automatic update sweeps deduplicate checks and skip running games and active library operations', async () => {
  const h = harness(); let resolveCheck, checks = 0, updates = 0, busy = false;
  h.context.libraryFixture = {
    checkUpdates: () => { checks++; return new Promise(resolve => { resolveCheck = resolve; }); },
    snapshot: () => ({ morogue: { version: '1.0.0', availableVersion: '2.0.0' } }),
    isBusy: () => busy,
    update: async () => { updates++; }
  };
  h.run('library=libraryFixture;');
  const first = h.run('checkAndApplyUpdates()'); const second = h.run('checkAndApplyUpdates()');
  assert.equal(first, second); resolveCheck(); await first; assert.equal(checks, 1); assert.equal(updates, 1);
  h.run('games.set("morogue", {});');
  const running = h.run('checkAndApplyUpdates()'); resolveCheck(); await running; assert.equal(updates, 1);
  h.run('games.clear();'); busy = true;
  const installing = h.run('checkAndApplyUpdates()'); resolveCheck(); await installing; assert.equal(updates, 1);
  busy = false;
  const closing = h.run('checkAndApplyUpdates()'); h.run('quitting=true;'); resolveCheck(); await closing; assert.equal(updates, 1);
});

test('device update preference accepts only a boolean from the trusted launcher or portal frame', async () => {
  const h = portalHarness(); let enabled = true, writes = 0;
  h.context.fixture.preferences = { snapshot: () => ({ automaticGameUpdates: enabled }), async setAutomaticGameUpdates(value) { writes++; enabled = value; } };
  h.run('preferences=fixture.preferences;');
  const event = { sender: h.contents, senderFrame: h.frame };
  for (const bad of [{ sender: {}, senderFrame: h.frame }, { sender: h.contents, senderFrame: { url: h.frame.url } }]) await assert.rejects(h.invoke(bad, 'automatic-game-updates', false), /belongs to/);
  for (const value of ['false', 0, null, {}, undefined]) await assert.rejects(h.invoke(event, 'automatic-game-updates', value), /on or off/);
  assert.equal(writes, 0);
  const result = await h.invoke(event, 'automatic-game-updates', false);
  assert.equal(result.preferences.automaticGameUpdates, false); assert.equal(writes, 1);
  h.context.fixture.account.state.status = 'signed-out'; h.context.fixture.account.identity = null;
  assert.equal(h.run('state()').preferences.automaticGameUpdates, false);
  h.context.fixture.account.state.status = 'online'; h.context.fixture.account.identity = 'another-account';
  assert.equal(h.run('state()').preferences.automaticGameUpdates, false, 'switching accounts does not reset a device preference');
  h.run('quitting=true;');
  await assert.rejects(h.invoke(event, 'automatic-game-updates', true), /belongs to/);
  assert.equal(writes, 1);
});

test('opt-out still checks versions and allows explicit update or repair without automatically installing', async () => {
  const h = harness(); let enabled = false, checks = 0; const actions = [];
  h.run('account={requireOnline:async()=>"fixture-user"};');
  h.context.updateFixture = {
    preferences: { snapshot: () => ({ automaticGameUpdates: enabled }) },
    library: { async checkUpdates() { checks++; }, snapshot: () => ({ morogue: { version: '1.0.0', availableVersion: '2.0.0' } }), isBusy: () => false, async update(id) { actions.push('update:' + id); }, async install(id) { actions.push('repair:' + id); } }
  };
  h.run('preferences=updateFixture.preferences; library=updateFixture.library;');
  await h.run('checkAndApplyUpdates()');
  assert.equal(checks, 1); assert.deepEqual(actions, []);
  await h.run('executeCommand("update","morogue")'); await h.run('executeCommand("install","morogue")');
  assert.deepEqual(actions, ['update:morogue', 'repair:morogue']);
  enabled = true; await h.run('checkAndApplyUpdates()');
  assert.deepEqual(actions, ['update:morogue', 'repair:morogue', 'update:morogue']);
});

test('disabling automatic updates during a sweep lets its active transfer finish but starts no next game', async () => {
  const h = harness(); let enabled = true, complete; const updates = [];
  h.context.updateFixture = {
    preferences: { snapshot: () => ({ automaticGameUpdates: enabled }) },
    library: { checkUpdates: async () => {}, snapshot: () => ({ morogue: { version: '1', availableVersion: '2' }, moratales: { version: '1', availableVersion: '2' } }), isBusy: () => false, update(id) { updates.push(id); return new Promise(resolve => { complete = resolve; }); } }
  };
  h.run('preferences=updateFixture.preferences; library=updateFixture.library;');
  const sweep = h.run('checkAndApplyUpdates()'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(updates, ['morogue']); enabled = false; complete(); await sweep;
  assert.deepEqual(updates, ['morogue']);
});

test('a game closing during another update is revisited immediately after that transfer finishes', async () => {
  const h = harness(); const versions = { morogue: { version: '1', availableVersion: '2' }, moratales: { version: '1', availableVersion: '2' } };
  let completeOther, checks = 0; const updates = [];
  h.context.updateFixture = { async checkUpdates() { checks++; }, snapshot: () => versions, isBusy: () => false, async update(id) { updates.push(id); if (id === 'moratales') await new Promise(resolve => { completeOther = resolve; }); versions[id].version = '2'; } };
  h.run('library=updateFixture; games.set("morogue",{});');
  const sweep = h.run('checkAndApplyUpdates()'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(updates, ['moratales']);
  h.run('games.delete("morogue");'); const afterClose = h.run('checkAndApplyUpdates({reschedule:true})');
  assert.equal(sweep, afterClose); completeOther(); await sweep;
  assert.equal(checks, 2); assert.deepEqual(updates, ['moratales', 'morogue']);
});

test('Discord visibility is a device boolean protected by the portal sender boundary', async () => {
  const h = portalHarness(); let enabled = true; const calls = [];
  h.context.fixture.preferences = { snapshot: () => ({ automaticGameUpdates: true, discordPresence: enabled }), async setDiscordPresence(value) { enabled = value; } };
  h.context.fixture.discord = { setEnabled: value => calls.push(value), snapshot: () => ({ enabled, status: enabled ? 'idle' : 'disabled' }) };
  h.run('preferences=fixture.preferences; discordPresence=fixture.discord;');
  const event = { sender: h.contents, senderFrame: h.frame };
  await assert.rejects(h.invoke({ sender: h.contents, senderFrame: { url: h.frame.url } }, 'discord-presence', false), /belongs to/);
  for (const value of ['false', {}, 0]) await assert.rejects(h.invoke(event, 'discord-presence', value), /on or off/);
  const result = await h.invoke(event, 'discord-presence', false);
  assert.equal(result.preferences.discordPresence, false); assert.equal(result.discordPresence.status, 'disabled');
  assert.deepEqual(calls, [false]); assert.doesNotMatch(JSON.stringify(result.discordPresence), /TEST_ONLY|token|username|score|account/i);
});

function nativePresenceHarness({ pendingLoad = false, completeManagerIntro = true } = {}) {
  const windows = [], activity = []; let checks = 0;
  class GameView {
    constructor(options) {
      windows.push(this); this.destroyed = false; this.options = options; this.visible = false;
      this.webContents = Object.assign(new EventEmitter(), {
        mainFrame: { url: 'about:blank' }, isDestroyed: () => this.destroyed, getURL() { return this.mainFrame.url; }, send() {}, setWindowOpenHandler() {}, focus() { this.emit('focus'); },
        // General lifecycle tests emulate the shell completing its intro; the
        // explicit intro tests below exercise both readiness orders themselves.
        loadURL: async url => { this.webContents.mainFrame.url = url; activity.push('loaded'); if (completeManagerIntro && url.startsWith('https://manager.repocompany.uk/')) h.run('currentGame().finishIntro()'); if (pendingLoad) await new Promise((resolve, reject) => { this.finishLoad = resolve; this.failLoad = reject; }); },
        close: () => { this.destroyed = true; this.webContents.emit('destroyed'); }, executeJavaScript: async () => true,
        setAudioMuted: value => { this.muted = value; }
      });
    }
    setVisible(value) { this.visible = value; }
    setBackgroundColor() {}
    setBounds(value) { this.bounds = value; }
    close() { this.webContents.close(); }
  }
  const dialogs = { response: 1, showErrorBox() {}, async showMessageBox() { return { response: this.response }; } };
  const h = portalHarness({ electronOverrides: { WebContentsView: GameView, BrowserWindow: class { constructor() { throw Error('Playing must not create another native window.'); } }, dialog: dialogs } });
  h.context.fixture.account.identity = 'original-account';
  h.context.fixture.account.requireOnline = async () => 'original-account';
  h.context.fixture.account.refresh = async () => {};
  h.context.fixture.library = { getInstalled: () => ({ version: '1', entry: 'index.html' }), snapshot: () => ({ manager: { status: 'installed', version: '1' } }), isBusy: () => false, async checkUpdates() { checks++; } };
  h.context.fixture.discord = { snapshot: () => ({ enabled: true, status: 'idle' }), gameStarted: id => activity.push('start:' + id), gameFocused: id => activity.push('focus:' + id), gameStopped: id => activity.push('stop:' + id) };
  const children = [], portal = { visible: true, setVisible(value) { this.visible = value; }, setBounds(value) { this.bounds = value; } };
  h.context.fixture.mainWindow = { isDestroyed: () => false, shown: true, focused: true, minimized: false, isVisible() { return this.shown; }, isFocused() { return this.focused; }, isMinimized() { return this.minimized; }, webContents: { isDestroyed: () => false, send() {} }, contentView: { addChildView: child => children.push(child), removeChildView: child => { const index = children.indexOf(child); if (index >= 0) children.splice(index, 1); } }, getContentSize: () => [1480, 940], fullscreen: false, isFullScreen() { return this.fullscreen; }, setFullScreen(value) { this.fullscreen = value; } };
  h.context.fixture.portal = portal;
  h.context.fixture.sharedSession = { flushStorageData() {} };
  h.run('library=fixture.library; discordPresence=fixture.discord; mainWindow=fixture.mainWindow; sharedSession=fixture.sharedSession; portal=fixture.portal; portalReady=true;');
  return { ...h, windows, activity, checks: () => checks, GameView, children, portal, dialogs };
}

test('Craftydd uses verified usernames only, with no public library, arbitrary URL or subframe route', async () => {
  const h = nativePresenceHarness();
  const sender = { sender: h.contents, senderFrame: h.frame };
  const user = h.context.fixture.account;
  user.state.displayName = 'CatAsthma';
  for (const username of ['Test', 'CatAsthma_', 'CovidPanda2', '']) {
    user.state.username = username;
    assert.equal(h.run('state().account.canPlayCraftydd'), false);
    await assert.rejects(h.invoke(sender, 'play-craftydd', 'CovidPanda'), /unavailable/);
  }
  user.state.username = 'CovidPanda';
  assert.equal(h.run('state().catalog.games.some(g => g.id === "craftydd")'), false);
  await assert.rejects(h.invoke(sender, 'play', 'craftydd'), /library/);
  await assert.rejects(h.invoke({ ...sender, senderFrame: {} }, 'play-craftydd'), /website/);
  user.requireOnline = async () => { user.state.username = 'Other'; return user.identity; };
  await assert.rejects(h.invoke(sender, 'play-craftydd'), /unavailable/);
  user.state.username = 'CatAsthma'; user.state.status = 'offline';
  assert.equal(h.run('state().account.canPlayCraftydd'), false);
  assert.equal(h.windows.length, 0);
});

test('Craftydd opens one hosted view per session with game controls and releases it on account change', async () => {
  for (const username of ['CatAsthma', 'CovidPanda', 'covidpanda']) {
    const h = nativePresenceHarness();
    const sender = { sender: h.contents, senderFrame: h.frame };
    const user = h.context.fixture.account;
    user.state.username = username;
    assert.equal(h.run('state().account.canPlayCraftydd'), true);
    await Promise.all([h.invoke(sender, 'play-craftydd', 'https://example.com/'), h.invoke(sender, 'play-craftydd')]);
    assert.equal(h.windows.length, 1);
    const game = h.windows[0];
    assert.equal(game.webContents.getURL(), 'https://craftydd.repocompany.uk/');
    const request = require('../lib/protocol.cjs').createHandler({
      config: h.run('gameProtocolConfig()'), library: h.context.fixture.library, desktopRoot: desktop,
      fetchNetwork: async req => new Response(new URL(req.url).pathname)
    });
    for (const path of ['/', '/opening.mp4', '/api/lobbies']) {
      const result = await request(new Request('https://craftydd.repocompany.uk' + path));
      assert.equal(await result.text(), path);
    }
    game.webContents.id = 77;
    const intercept = h.run('handlePortalRequest');
    for (const [webContentsId,resourceType,denied] of [[77,'mainFrame',false],[15,'mainFrame',true],[77,'subFrame',true]]) {
      const blocked = await new Promise(done => intercept({webContentsId,resourceType,url:game.webContents.getURL()},r=>done(r.cancel)));
      assert.equal(blocked,denied);
    }
    assert.equal(game.options.webPreferences.preload, undefined);
    assert.equal(game.options.webPreferences.sandbox, true);
    assert.equal(game.options.webPreferences.nodeIntegration, false);
    assert.equal(h.run('state().activeGame.name'), 'Craftydd');
    assert.equal(h.run('canUseGamePointer(currentGame().webContents,{isMainFrame:true,requestingUrl:craftydd.origin})'), true);
    assert.equal(h.run('canUseGamePointer(currentGame().webContents,{isMainFrame:false,requestingUrl:craftydd.origin})'), false);
    await h.run('executeCommand("window", "fullscreen")');
    assert.equal(game.bounds.y, 0);
    game.webContents.emit('before-input-event', { preventDefault: () => assert.fail('Game must receive Escape') }, { type: 'keyDown', key: 'Escape' });
    game.webContents.executeJavaScript = () => assert.fail('Hosted game asked for a bridge');
    if (username === 'CatAsthma') await h.run('exitCurrentGame()');
    else { user.identity = 'other'; h.run('accountChanged()'); }
    assert.equal(game.destroyed, true);
    assert.equal(h.run('currentGame()'), null);
  }
});

test('KURE plays the hosted game in one account-scoped native view and exits without an installation', async () => {
  const h = nativePresenceHarness();
  h.context.fixture.library.getInstalled = () => assert.fail('Hosted play requested installed files');
  h.context.fixture.library.isBusy = () => assert.fail('Hosted play requested a download');
  const sender = { sender: h.contents, senderFrame: h.frame };
  await Promise.all([h.invoke(sender, 'play', 'kure'), h.invoke(sender, 'play', 'kure')]);
  assert.equal(h.windows.length, 1);
  const game = h.windows[0];
  assert.equal(game.webContents.getURL(), 'https://kure.repocompany.uk/');
  assert.equal(game.options.webPreferences.session, h.context.fixture.sharedSession);
  assert.equal(game.options.webPreferences.preload, undefined);
  assert.equal(game.visible, true);
  assert.equal(h.portal.visible, false);
  game.webContents.executeJavaScript = () => assert.fail('Hosted game asked for the installed-game bridge');
  await h.run('exitCurrentGame()');
  assert.equal(game.destroyed, true);
  assert.equal(h.run('currentGame()'), null);
  assert.equal(h.portal.visible, true);
});

test('KURE fills the client in fullscreen and restores the toolbar in windowed mode', async () => {
  const h = nativePresenceHarness();
  await h.run('play("kure")');
  const game = h.windows[0], window = h.context.fixture.mainWindow;
  const check = y => {
    const [width, height] = window.getContentSize();
    assert.deepEqual({ ...game.bounds }, { x: 0, y, width, height: height - y });
  };
  check(44);
  await h.run('executeCommand("window", "fullscreen")');
  assert.equal(window.isFullScreen(), true);
  check(0);
  window.getContentSize = () => [1920, 1080];
  h.run('bounds()'); check(0);
  let prevented = false;
  game.webContents.emit('before-input-event', { preventDefault() { prevented = true; } }, { type: 'keyDown', key: 'Escape' });
  assert.equal(prevented, true);
  assert.equal(window.isFullScreen(), false);
  h.run('bounds()'); check(44);
  game.webContents.emit('enter-html-full-screen'); check(0);
  game.webContents.emit('leave-html-full-screen'); check(44);
  await h.run('exitCurrentGame()');
});

test('successful native game start, focus and close drive only the corresponding Discord game activity', async () => {
  const h = nativePresenceHarness(), { windows, activity } = h;
  await h.run('play("manager")');
  assert.deepEqual(activity, ['loaded', 'start:manager']);
  windows[0].webContents.emit('focus'); windows[0].close(); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(activity, ['loaded', 'start:manager', 'focus:manager', 'stop:manager']);
  assert.equal(h.checks(), 1, 'closing the real game lifecycle initiates deferred update checks');
  assert.equal(h.run('games.size'), 0);
});

test('a ready game DOM starts Discord while optional assets keep loadURL pending', async () => {
  const h = nativePresenceHarness({ pendingLoad: true }); let finished = false;
  const opening = h.run('play("manager")').then(() => { finished = true; });
  await new Promise(resolve => setImmediate(resolve));
  const game = h.windows[0];
  assert.equal(finished, false); assert.deepEqual(h.activity, ['loaded']);
  game.webContents.emit('dom-ready');
  assert.equal(finished, false, 'activity cannot wait for the full load promise');
  assert.deepEqual(h.activity, ['loaded', 'start:manager']);
  game.webContents.emit('dom-ready'); game.finishLoad(); await opening;
  assert.deepEqual(h.activity, ['loaded', 'start:manager'], 'DOM events and the completed-load fallback register only once');
  game.close();
});

test('closed, crashed or replaced game pages cannot resurrect Discord through late readiness or load completion', async () => {
  for (const ending of ['closed', 'crashed-before-ready', 'crashed-after-ready', 'replaced']) {
    const h = nativePresenceHarness({ pendingLoad: true });
    const opening = h.run('play("manager")');
    await new Promise(resolve => setImmediate(resolve));
    const game = h.windows[0];
    if (ending === 'crashed-after-ready') game.webContents.emit('dom-ready');
    if (ending === 'closed') game.close();
    else if (ending.startsWith('crashed')) game.webContents.emit('render-process-gone', {}, { reason: 'crashed' });
    else { const view = new h.GameView(); h.context.replacement = { __gameId: 'manager', view, webContents: view.webContents }; h.run('games.set("manager",replacement);'); }
    const before = [...h.activity];
    game.webContents.emit('dom-ready'); game.finishLoad(); await opening;
    assert.deepEqual(h.activity, before, ending + ': a stale page cannot restart activity');
    if (ending === 'crashed-after-ready') assert.deepEqual(h.activity, ['loaded', 'start:manager', 'stop:manager']);
    if (ending === 'replaced') {
      game.close();
      assert.equal(h.run('games.get("manager")'), h.context.replacement, 'the old closed event cannot delete its replacement');
      assert.deepEqual(h.activity, before, 'the old page cannot clear its replacement activity');
    }
  }
});

test('Discord readiness ignores another origin, launcher shutdown and failed main-document loads', async () => {
  for (const outcome of ['wrong-origin', 'shutdown', 'failed-document', 'rejected-load']) {
    const h = nativePresenceHarness({ pendingLoad: true });
    const opening = h.run('play("manager")');
    await new Promise(resolve => setImmediate(resolve));
    const game = h.windows[0];
    if (outcome === 'wrong-origin') game.webContents.mainFrame.url = 'https://repocompany.uk/';
    else if (outcome === 'shutdown') h.run('quitting=true;');
    else {
      game.webContents.emit('dom-ready');
      assert.deepEqual(h.activity, ['loaded', 'start:manager']);
      if (outcome === 'failed-document') game.webContents.emit('did-fail-load', {}, -105, 'Failed', game.webContents.getURL(), true);
      else {
        game.failLoad(Error('Document load failed'));
        await assert.rejects(opening, /could not open/);
        game.webContents.emit('dom-ready');
        assert.deepEqual(h.activity, ['loaded', 'start:manager', 'stop:manager']);
        continue;
      }
    }
    game.webContents.emit('dom-ready'); game.finishLoad(); await opening;
    assert.deepEqual(h.activity, outcome === 'failed-document' ? ['loaded', 'start:manager', 'stop:manager'] : ['loaded']);
  }
});

test('downloaded games occupy one isolated native view with the original session and account preload', async () => {
  const h = nativePresenceHarness();
  await h.run('play("manager")');
  const view = h.windows[0], preferences = view.options.webPreferences;
  assert.equal(h.windows.length, 1); assert.deepEqual(h.children, [view]);
  assert.equal(view.visible, true); assert.equal(h.portal.visible, false);
  assert.deepEqual({ ...view.bounds }, { x: 0, y: 44, width: 1480, height: 896 });
  assert.equal(view.webContents.getURL(), 'https://manager.repocompany.uk/');
  assert.equal(preferences.session, h.context.fixture.sharedSession);
  assert.equal(preferences.sandbox, true); assert.equal(preferences.contextIsolation, true); assert.equal(preferences.nodeIntegration, false);
  assert.match(preferences.preload, /game-preload\.cjs$/); assert.ok(preferences.additionalArguments.includes('--repo-account-id=original-account'));
  await assert.rejects(h.run('play("moratales")'), /Close your current game/);
  await h.run('play("manager")'); assert.equal(h.windows.length, 1, 'repeated Play focuses the existing view');
  const publicState = h.run('state()'); assert.equal(publicState.activeGame.name, 'Velmora Manager'); assert.equal(publicState.gameVisible, true);
  assert.doesNotMatch(JSON.stringify(publicState.activeGame), /original-account|webContents|preload/);
});

test('a failed adventure save retains the live game; retry closes its view before restoring the portal', async () => {
  const h = nativePresenceHarness(); await h.run('play("manager")');
  const view = h.windows[0]; let saves = 0, complete;
  view.webContents.executeJavaScript = async () => { saves++; throw Error('Save service unavailable'); };
  await assert.rejects(h.run('exitCurrentGame()'), /Save service unavailable/);
  assert.equal(view.destroyed, false); assert.equal(view.visible, true); assert.equal(h.portal.visible, false); assert.equal(h.run('games.size'), 1);
  view.webContents.executeJavaScript = () => { saves++; return new Promise(resolve => { complete = resolve; }); };
  const exiting = h.run('exitCurrentGame()'); await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.run('state()').activeGame.closing, true); assert.equal(view.destroyed, false);
  complete(true); await exiting; await new Promise(resolve => setImmediate(resolve));
  assert.equal(saves, 2); assert.equal(view.destroyed, true); assert.equal(view.visible, false); assert.equal(h.children.length, 0);
  assert.equal(h.portal.visible, true); assert.equal(h.run('games.size'), 0); assert.equal(h.checks(), 1);
  assert.equal(h.run('state()').activeGame, null);
});

test('Morogue exit closes immediately without a warning, saving or retaining a hidden run', async () => {
  const h = nativePresenceHarness();
  h.run('portalSession=async()=>({user:{id:"original-account"}});');
  await h.run('play("morogue")'); const view = h.windows[0];
  await h.run('executeCommand("game-intro-complete",currentGame().introId)');
  view.webContents.executeJavaScript = () => { throw Error('Morogue must never save an unfinished run.'); };
  h.dialogs.showMessageBox = async () => { throw Error('Morogue exit must not show a confirmation.'); };
  await h.run('exitCurrentGame()');
  assert.equal(view.destroyed, true); assert.equal(h.run('games.size'), 0); assert.equal(h.portal.visible, true);
  assert.deepEqual(h.activity, ['loaded', 'start:morogue', 'stop:morogue']);
});

test('fast launch keeps the game muted and hidden until DOM ready, without waiting for an intro', async () => {
  for(const id of ['moratales','morogue','manager']){
    const h=nativePresenceHarness({pendingLoad:true,completeManagerIntro:false});
    h.run('preferences={snapshot:()=>({fastLaunch:true})};portalSession=async()=>({user:{id:account.identity}});');
    const opening=h.run('play('+JSON.stringify(id)+')');
    await new Promise(r=>setImmediate(r));
    const view=h.windows[0];
    assert.equal(view.visible,false);assert.equal(view.muted,true);
    assert.equal(h.run('state().activeGame.introId'),null);
    view.webContents.emit('dom-ready');
    assert.equal(view.visible,true);assert.equal(view.muted,false);
    view.finishLoad();await opening;view.close();
  }
});

test('fast launch can be cancelled before DOM readiness without prompting for a save', async () => {
  const h=nativePresenceHarness({pendingLoad:true,completeManagerIntro:false});
  h.run('preferences={snapshot:()=>({fastLaunch:true})}');
  h.dialogs.showMessageBox=async()=>{throw Error('Unready games cannot save.');};
  const opening=h.run('play("manager")');
  await new Promise(r=>setImmediate(r));
  const view=h.windows[0];
  await h.run('exitCurrentGame()');
  view.finishLoad();await opening;
  assert.equal(view.destroyed,true);
  assert.equal(h.run('games.size'),0);
  assert.deepEqual(h.activity,['loaded','stop:manager']);
});

test('quick workspace actions wait until the portal finishes loading the community scripts', async () => {
  for(const [command,name] of [['messages','repoMessaging'],['wibsworth','repoWibsworth'],['reparty','repoReparty']]){
    const h=nativePresenceHarness(),calls=[];
    const window={repoCommunityPending:true,[name]:{open:()=>calls.push('open')}};
    h.contents.executeJavaScript=script=>vm.runInNewContext(script,{window,setTimeout:resume=>{
      calls.push('wait');window.repoCommunityPending=false;resume();
    }});
    await h.run('executeCommand('+JSON.stringify(command)+')');
    assert.deepEqual(calls,['wait','open']);
  }
});

test('a prepared launch checks once, is bound to its game and rejects stale sessions and replays', async () => {
  const h=nativePresenceHarness(),sender={sender:h.contents,senderFrame:h.frame};
  let checks=0;
  h.context.fixture.account.requireOnline=async()=>{checks++;return 'original-account';};
  h.run('portalSession=async()=>({user:{id:account.identity},access_token:account.token})');
  await assert.rejects(h.invoke({...sender,senderFrame:{}},'prepare-play','manager'),/belongs to/);
  const ticket=await h.invoke(sender,'prepare-play','manager');
  assert.equal(typeof ticket,'string');assert.equal(h.windows.length,0);
  await assert.rejects(h.invoke(sender,'play',{id:'moratales',ticket}),/expired/);
  await h.invoke(sender,'play',{id:'manager',ticket});
  assert.equal(checks,1);assert.equal(h.windows.length,1);
  h.windows[0].close();
  await assert.rejects(h.invoke(sender,'play',{id:'manager',ticket}),/expired/);
  const stale=await h.invoke(sender,'prepare-play','manager');
  h.run('account.token="rotated"');
  await assert.rejects(h.invoke(sender,'play',{id:'manager',ticket:stale}),/account changed/);
  assert.equal(h.windows.length,1);
});

test('All three games require both their own completed intro and a ready game document', async () => {
  for (const gameId of ['morogue','moratales','manager']) for (const first of ['document','intro']) {
    const h=nativePresenceHarness({pendingLoad:true,completeManagerIntro:false});h.run('portalSession=async()=>({user:{id:"original-account"}});');
    const opening=h.run('play('+JSON.stringify(gameId)+')');await new Promise(r=>setImmediate(r));const view=h.windows[0];
    assert.equal(h.run('state().activeGame.introLoops'),1);
    assert.equal(view.visible,false);assert.equal(view.muted,true);assert.equal(h.run('state().gameVisible'),false);
    await h.run('executeCommand("game-intro-complete","stale")');assert.equal(view.visible,false);
    await assert.rejects(h.run('openMessages()'),/Wait for your game/);
    if(first==='document')view.webContents.emit('dom-ready');else await h.run('executeCommand("game-intro-complete",currentGame().introId)');
    assert.equal(view.visible,false);assert.deepEqual(h.activity,['loaded']);
    if(first==='document')await h.run('executeCommand("game-intro-complete",currentGame().introId)');else view.webContents.emit('dom-ready');
    assert.equal(view.visible,true);assert.equal(view.muted,false);assert.equal(h.run('state().gameVisible'),true);
    view.finishLoad();await opening;assert.deepEqual(h.activity,['loaded','start:'+gameId]);view.close();
  }
});

test('cancelling the intro returns to the library and late completion cannot revive the game', async()=>{
  const h=nativePresenceHarness();h.run('portalSession=async()=>({user:{id:"original-account"}});');await h.run('play("morogue")');
  const id=h.run('currentGame().introId'),view=h.windows[0];await h.run('exitCurrentGame()');
  await h.run('executeCommand("game-intro-complete",'+JSON.stringify(id)+')');
  assert.equal(view.destroyed,true);assert.equal(view.visible,false);assert.equal(h.run('games.size'),0);assert.equal(h.portal.visible,true);assert.ok(!h.activity.includes('start:morogue'));
});

test('messages can reveal the preserved portal and return to the same game without saving, quitting or restarting it', async () => {
  const h = nativePresenceHarness(); await h.run('play("manager")'); const view = h.windows[0], record = h.run('currentGame()');
  const scripts = []; h.contents.executeJavaScript = async script => { scripts.push(script); };
  view.webContents.executeJavaScript = () => { throw Error('Opening messages must not close or save the game.'); };
  await h.run('executeCommand("messages")');
  assert.equal(view.visible, true); assert.equal(view.destroyed, false); assert.equal(h.portal.visible, true); assert.equal(h.run('state()').messageOverlay, true);
  assert.match(scripts[0], /repoMessaging.*open/);
  await h.run('executeCommand("resume-game")');
  assert.equal(h.run('currentGame()'), record); assert.equal(h.windows.length, 1); assert.equal(view.visible, true); assert.equal(h.portal.visible, false);
  assert.equal(h.run('state()').gameVisible, true); assert.deepEqual(h.activity, ['loaded', 'start:manager']);
  await h.run('executeCommand("messages")');
  await h.run('executeCommand("social-state",{unread:0,callActive:false,open:true})');
  await h.run('executeCommand("social-state",{unread:0,callActive:false,open:false})');
  assert.equal(h.run('state()').messageOverlay,false);assert.equal(view.visible,true);assert.equal(h.portal.visible,false);
});

test('Wibsworth opens the preserved portal and workspace switches keep the game and playback mounted', async () => {
  const h=nativePresenceHarness();await h.run('play("manager")');const record=h.run('currentGame()'),game=h.windows[0],scripts=[];
  h.contents.executeJavaScript=async script=>scripts.push(script);
  await h.run('executeCommand("wibsworth")');
  assert(scripts.some(script=>script.includes('repoWibsworth.open()')));
  await h.run('executeCommand("workspace-view","wibsworth")');
  assert.equal(h.portal.bounds.width,h.context.fixture.mainWindow.getContentSize()[0]);
  assert.equal(h.run('currentGame()'),record);assert.equal(game.destroyed,false);
  await assert.rejects(h.run('executeCommand("workspace-view","https://elsewhere.invalid")'),/Unknown workspace/);
  await h.run('executeCommand("workspace-view","wibs")');
  assert.equal(h.run('currentGame()'),record);assert.equal(h.portal.visible,true);
  await h.run('executeCommand("resume-game")');assert.equal(h.portal.visible,false);assert.equal(game.visible,true);
});

test('Collection stays full width after social panels close and preserves the game, playback and call', async () => {
  const h=nativePresenceHarness();await h.run('play("manager")');const record=h.run('currentGame()'),game=h.windows[0];
  await h.run('openReparty()');
  await h.run('executeCommand("media-state",{reparty:{open:true,active:true,playing:true,volume:42,title:"Forest radio"},voice:{active:true}})');
  await h.run('executeCommand("social-state",{unread:0,callActive:true,open:true})');
  await h.run('navigate("home")');
  await h.run('executeCommand("media-state",{reparty:{open:false,active:true,playing:true,volume:42,title:"Forest radio"},voice:{active:true}})');
  await h.run('executeCommand("social-state",{unread:0,callActive:true,open:false})');
  assert.equal(h.portal.visible,true);assert.equal(h.run('portalNavigation'),true);assert.equal(h.run('state().view'),'home');assert.equal(h.run('state().gameVisible'),false);
  assert.equal(h.run('currentGame()'),record);assert.equal(game.destroyed,false);assert.equal(h.run('state().media.reparty.playing'),true);assert.equal(h.run('state().social.callActive'),true);
  assert.equal(h.portal.bounds.width,h.context.fixture.mainWindow.getContentSize()[0]);
  await h.run('executeCommand("resume-game")');assert.equal(h.run('currentGame()'),record);assert.equal(h.portal.visible,false);assert.equal(h.run('state().gameVisible'),true);assert.equal(h.run('portalNavigation'),false);
});

test('shell controls cannot be invoked by the remote portal and social status accepts only bounded public fields', async () => {
  const h = portalHarness(), event = { sender: h.contents, senderFrame: h.frame };
  for (const action of ['exit-game', 'resume-game', 'messages']) await assert.rejects(h.invoke(event, action), /unavailable/);
  for (const value of [{ unread: -1, callActive: false }, { unread: 1000, callActive: true }, { unread: 1.5, callActive: true }, { unread: 0, callActive: 'yes' }, { unread: 0, callActive: true, token: 'secret' }, { unread: 0, callActive: false, incomingCall: 'true' }]) await assert.rejects(h.invoke(event, 'social-state', value), /Invalid message status/);
  const value = { unread: 3, callActive: true, incomingCall: true, open: false };
  await assert.rejects(h.invoke({ sender: {}, senderFrame: h.frame }, 'social-state', value), /belongs to/);
  await h.invoke(event, 'social-state', value); assert.deepEqual({ ...h.run('state()').social }, value);
});

test('portal account notifications leave game update checks and external scans to login, refresh and timers', async () => {
  const h = nativePresenceHarness(), sender = { sender: h.contents, senderFrame: h.frame };
  let sessions = 0, scans = 0;
  h.context.fixture.account.refreshIfSessionChanged = async () => { sessions++; };
  h.context.activity = { tick() { scans++; }, snapshot() { return {}; } };
  h.run('externalActivity=activity; previousConnectionStatus="signed-out"; accountChanged()');
  await h.run('updateSweep');
  assert.equal(h.checks(), 1);
  assert.equal(scans, 1);
  h.run('accountChanged()');
  for (let i = 0; i < 4; i++) await h.invoke(sender, 'account-changed');
  assert.equal(sessions, 4);
  assert.equal(h.checks(), 1);
  assert.equal(scans, 1);
  await h.invoke(sender, 'refresh');
  assert.equal(h.checks(), 2);
  h.run('account.state.status="signed-out";accountChanged()');
  assert.equal(scans, 2);
  assert.equal(h.portal.visible, false);
});

test('Reparty clock and duplicate inbox samples keep playback synchronized without window layout or broadcasts', async () => {
  const h = nativePresenceHarness(), sender = { sender: h.contents, senderFrame: h.frame };
  let broadcasts = 0, layouts = 0, position = 0;
  h.context.fixture.mainWindow.getContentSize = () => { layouts++; return [1480, 940]; };
  h.context.broadcastState = () => { broadcasts++; };
  h.context.playback = { update(room) { position = room.suno.position; } };
  h.run('broadcast=broadcastState; sunoPlayback=playback');
  const media = { reparty: { active: true, open: true, suno: { id: 'c72dcf81-5611-4c75-9a62-07a9c9e51fa8', position: 0, sampledAt: 1, playing: true } }, voice: {} };
  await h.invoke(sender, 'media-state', media);
  for (let i = 1; i <= 20; i++) {
    media.reparty.suno.position = i;
    await h.invoke(sender, 'media-state', media);
    await h.invoke(sender, 'social-state', { unread: 0, callActive: false });
  }
  assert.equal(position, 20);
  assert.equal(layouts, 1);
  assert.equal(broadcasts, 1);
  media.voice.active = true;
  await h.invoke(sender, 'media-state', media);
  await h.invoke(sender, 'social-state', { unread: 1, callActive: false });
  assert.equal(broadcasts, 3);
  assert.equal(layouts, 1);
});

test('portal visibility distinguishes the foreground inbox from a running hidden website', async () => {
  const h = nativePresenceHarness(), notifications = [], host = h.context.fixture.mainWindow;
  const surfaces = [];
  h.contents.send = (channel, value) => {
    if (channel === 'launcher:portal-visibility') notifications.push(value);
    if (channel === 'launcher:portal-surface') surfaces.push(value);
  };
  h.run('setPortalVisible(true)'); assert.equal(h.run('state()').portalVisible, true);
  await h.run('play("manager")'); assert.equal(h.run('state()').portalVisible, false);
  await h.run('openMessages()'); assert.equal(h.run('state()').portalVisible, true);
  host.focused = false; h.run('notifyPortalVisibility()'); assert.equal(h.run('state()').portalVisible, false);
  host.focused = true; host.minimized = true; h.run('notifyPortalVisibility()'); assert.equal(h.run('state()').portalVisible, false);
  host.minimized = false; h.run('notifyPortalVisibility()'); assert.equal(h.run('state()').portalVisible, true);
  host.shown = false; h.run('notifyPortalVisibility()'); assert.equal(h.run('state()').portalVisible, false);
  host.shown = true; h.run('notifyPortalVisibility()'); assert.equal(h.run('state()').portalVisible, true);
  await h.run('executeCommand("resume-game")'); assert.equal(h.run('state()').portalVisible, false);
  assert.deepEqual(notifications, [true, false, true, false, true, false, true, false]);
  assert.deepEqual(surfaces, [true, false, true, false, true, false, true, false]);
  assert.equal(h.windows[0].destroyed, false, 'visibility signals do not stop game or call lifecycles');
});

test('restoring Reparty repaints the existing portal after native restore without reloading playback', async () => {
  const h = nativePresenceHarness(), host = h.context.fixture.mainWindow, events = new EventEmitter();
  host.on = events.on.bind(events); let shellPaints = 0, portalPaints = 0, layouts = 0;
  host.webContents.invalidate = () => shellPaints++;
  h.contents.invalidate = () => portalPaints++;
  h.contents.loadURL = h.contents.reload = () => { throw Error('Restoring must preserve the page and its playback.'); };
  host.getContentSize = () => { layouts++; return [1480, 940]; };
  h.run('setPortalVisible(true); companionState.reparty={...companionState.reparty,open:true,active:true,playing:true}; watchWindowVisibility(mainWindow); bounds();');
  const playback = h.run('companionState.reparty'), surface = h.run('portalContents'), originalBounds = h.portal.bounds;
  host.minimized = true; events.emit('minimize');
  h.run('bounds()'); assert.equal(layouts, 1); assert.equal(h.portal.bounds, originalBounds);
  assert.equal(h.run('state().portalVisible'), false);
  host.minimized = false; events.emit('restore'); events.emit('show');
  assert.equal(portalPaints, 0, 'native restore finishes before repaint');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(shellPaints, 1); assert.equal(portalPaints, 1); assert.equal(layouts, 2);
  assert.equal(h.run('portalContents'), surface); assert.equal(h.run('companionState.reparty'), playback);
  assert.equal(h.run('state().portalVisible'), true); assert.equal(h.run('portalReady'), true);
  assert.deepEqual({ ...h.portal.bounds }, { x: 0, y: 44, width: 1480, height: 896 });
});

test('a queued restore does not paint a window that was hidden, minimized or closed again', async () => {
  for (const state of ['hidden','minimized','destroyed','quitting']) {
    const h = nativePresenceHarness(), host = h.context.fixture.mainWindow;
    host.webContents.invalidate = h.contents.invalidate = () => { throw Error('The window is no longer available to paint.'); };
    h.run('setPortalVisible(true); restoreWindowViews();');
    if (state === 'hidden') host.shown = false;
    if (state === 'minimized') host.minimized = true;
    if (state === 'destroyed') host.isDestroyed = () => true;
    if (state === 'quitting') h.run('quitting=true;');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.run('restorePaint'), null);
  }
});

test('restoring a game or a signed-out client never reveals the hidden portal', async () => {
  const h = nativePresenceHarness(), host = h.context.fixture.mainWindow;
  let portalPaints = 0, gamePaints = 0;
  host.webContents.invalidate = () => {};
  h.contents.invalidate = () => portalPaints++;
  await h.run('play("manager")');
  h.windows[0].webContents.invalidate = () => gamePaints++;
  h.run('restoreWindowViews()'); await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.portal.visible, false); assert.equal(portalPaints, 0); assert.equal(gamePaints, 1);
  h.run('messageOverlay=true;setPortalVisible(true);account.state.status="signed-out";restoreWindowViews();');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.portal.visible, false); assert.equal(portalPaints, 0);
});

test('closing a game preserves Wibs background checks and audio until launcher shutdown', async () => {
  const h=nativePresenceHarness(),signals=[];let disposed=0,cancelled=0;
  h.context.audioFixture={sync(){},dispose(){disposed++;}};h.context.backgroundMarker={};
  h.context.clearInterval=timer=>{if(timer===h.context.backgroundMarker)cancelled++;};
  h.run('notificationAudio=audioFixture;backgroundMessageTimer=backgroundMarker;');
  await h.run('play("manager")');await h.run('exitCurrentGame()');assert.equal(disposed,0);assert.equal(cancelled,0);
  h.contents.send=channel=>signals.push(channel);h.context.fixture.mainWindow.minimized=true;
  h.run('pollBackgroundMessages()');assert(signals.includes('launcher:background-messages'));
  signals.length=0;h.context.fixture.mainWindow.minimized=false;h.run('pollBackgroundMessages()');assert.equal(signals.length,0);
  h.run('discordPresence=null;quitApproved=true');h.app.emit('before-quit',{preventDefault(){}});assert.equal(disposed,1);assert.equal(cancelled,1);
});

test('game crashes destroy the view and restore the portal, while a later load completion cannot revive it', async () => {
  const h = nativePresenceHarness({ pendingLoad: true }), opening = h.run('play("manager")');
  await new Promise(resolve => setImmediate(resolve)); const view = h.windows[0];
  view.webContents.emit('dom-ready'); view.webContents.emit('render-process-gone', {}, { reason: 'crashed' });
  assert.equal(view.destroyed, true); assert.equal(h.portal.visible, true); assert.equal(h.children.length, 0); assert.equal(h.run('games.size'), 0);
  view.finishLoad(); await opening; assert.deepEqual(h.activity, ['loaded', 'start:manager', 'stop:manager']);
});

test('launcher checks run on startup and thirty-minute schedule, deduplicate, and stop at shutdown', async () => {
  const intervals = [], timeouts = [];
  const h = harness({ timerOverrides: {
    setInterval(fn, delay) { const timer = { fn, delay, unref() {} }; intervals.push(timer); return timer; },
    clearInterval(timer) { if (timer) timer.cancelled = true; },
    setTimeout(fn, delay) { const timer = { fn, delay, unref() {} }; timeouts.push(timer); return timer; },
    clearTimeout(timer) { if (timer) timer.cancelled = true; }
  } });
  let checks = 0, complete;
  h.context.updateFixture = { snapshot: () => ({ status: 'current' }), check() { checks++; return new Promise(resolve => { complete = resolve; }); } };
  h.run('updater=updateFixture; startLauncherUpdateChecks(); startLauncherUpdateChecks();');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(checks, 1); assert.equal(intervals.length, 1); assert.equal(intervals[0].delay, 30 * 60 * 1000);
  intervals[0].fn(); assert.equal(checks, 1); complete(); await h.run('launcherCheckPending');
  intervals[0].fn(); await new Promise(resolve => setImmediate(resolve)); assert.equal(checks, 2);
  complete(); await h.run('launcherCheckPending');
  h.run('scheduleLauncherReconnect(); scheduleLauncherReconnect();');
  assert.equal(timeouts.length, 1); assert(timeouts[0].delay > 29000 && timeouts[0].delay <= 30000);
  h.run('quitting=true; stopLauncherUpdateChecks();');
  assert.equal(intervals[0].cancelled, true); assert.equal(timeouts[0].cancelled, true);
  intervals[0].fn(); timeouts[0].fn(); await new Promise(resolve => setImmediate(resolve)); assert.equal(checks, 2);
});

test('launcher restart requires a ready update and no game, demo, call or library operation', async () => {
  const h = nativePresenceHarness(); let ready = false, busy = false, quit = 0;
  h.app.quit = () => { quit++; };
  h.context.updateFixture = { snapshot: () => ({ status: ready ? 'ready' : 'downloading', version: '2.0.0' }) };
  h.context.fixture.library.isBusy = () => busy;
  h.run('updater=updateFixture;');
  assert.throws(() => h.run('requestLauncherRestart()'), /not ready/); ready = true;
  for (const [setup, reset, message] of [
    ['games.set("manager",{__gameId:"manager"})', 'games.clear()', /Close your game/],
    ['embeddedDemo={id:"diver"}', 'embeddedDemo=null', /Close your game/],
    ['socialState.callActive=true', 'socialState.callActive=false', /Finish your call/]
  ]) {
    h.run(setup); assert.throws(() => h.run('requestLauncherRestart()'), message); assert.equal(h.run('state()').launcherUpdate.canRestart, false); h.run(reset);
  }
  busy = true; assert.throws(() => h.run('requestLauncherRestart()'), /downloads/); busy = false;
  assert.equal(quit, 0); assert.equal(h.run('state()').launcherUpdate.canRestart, true);
  h.run('requestLauncherRestart()'); assert.equal(quit, 1); assert.equal(h.run('launcherRestartRequested'), true); assert.equal(h.run('quitApproved'), true);
});

test('launcher update never bypasses a failed adventure save or a cancelled window close', async () => {
  const h = nativePresenceHarness(); let quit = 0, installed = 0;
  h.app.quit = () => { quit++; };
  h.context.updateFixture = { snapshot: () => ({ status: 'ready' }), async applyOnQuit() { installed++; } };
  h.run('updater=updateFixture;'); await h.run('play("manager")');
  const game = h.windows[0]; game.webContents.executeJavaScript = async () => { throw Error('Durable save failed'); };
  let prevented = 0; h.context.closeEvent = { preventDefault() { prevented++; } };
  await h.run('handleMainWindowClose(closeEvent)');
  assert.equal(quit, 0); assert.equal(installed, 0); assert.equal(game.destroyed, false); assert.equal(h.run('quitApproved'), false);
  h.dialogs.response = 0; await h.run('handleMainWindowClose(closeEvent)');
  assert.equal(prevented, 2); assert.equal(quit, 0); assert.equal(installed, 0);
});

test('an approved launcher close waits for the adventure save, then applies only after disposing its view', async () => {
  const h = nativePresenceHarness(), order = []; let finishSave;
  h.app.quit = () => order.push('quit-requested');
  h.context.updateFixture = { snapshot: () => ({ status: 'ready' }), async applyOnQuit(options) { assert.equal(h.run('games.size'), 0); order.push('apply:' + options.restart); }, dispose() {} };
  h.context.closeEvent = { preventDefault() {} }; h.run('updater=updateFixture;');
  await h.run('play("manager")'); const view = h.windows[0];
  view.webContents.executeJavaScript = () => { order.push('save-started'); return new Promise(resolve => { finishSave = () => { order.push('save-finished'); resolve(true); }; }); };
  const closing = h.run('handleMainWindowClose(closeEvent)'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(order, ['save-started']); assert.equal(h.run('quitApproved'), false); assert.equal(view.destroyed, false);
  finishSave(); await closing;
  assert.deepEqual(order, ['save-started', 'save-finished', 'quit-requested']); assert.equal(view.destroyed, false);
  h.run('quitting=true; disposeGame(currentGame()); mainWindow=null; finishLauncherQuit(closeEvent);');
  await h.run('launcherQuitPending');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.destroyed, true); assert.deepEqual(order, ['save-started', 'save-finished', 'quit-requested', 'apply:false', 'quit-requested']);
});

test('safe quit settles cancelled downloads before applying once, even when installer requests another quit', async () => {
  const h = harness(), order = []; let settle, busy = true, prevented = 0, quits = 0;
  h.context.closeEvent = { preventDefault() { prevented++; } };
  h.context.libraryFixture = { snapshot: () => ({}), isBusy: id => id === 'manager' && busy, cancel() { order.push('cancel-started'); return new Promise(resolve => { settle = () => { busy = false; order.push('cancel-settled'); resolve(); }; }); } };
  h.context.updateFixture = { async applyOnQuit(options) { order.push('apply:' + options.restart); h.app.emit('will-quit', h.context.closeEvent); return true; }, dispose() { order.push('disposed'); } };
  h.app.quit = () => { quits++; h.app.emit('will-quit', h.context.closeEvent); };
  h.run('library=libraryFixture; updater=updateFixture; quitting=true; quitApproved=true;');
  h.app.emit('will-quit', h.context.closeEvent); h.app.emit('will-quit', h.context.closeEvent);
  assert.deepEqual(order, ['cancel-started']); assert.equal(quits, 0);
  settle(); await h.run('launcherQuitPending');
  assert.equal(quits, 0, 'the final quit must wait until Electron unwinds its cancelled will-quit event');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(order, ['cancel-started', 'cancel-settled', 'apply:false', 'disposed']); assert.equal(quits, 1); assert.equal(prevented, 3);
  h.app.emit('will-quit', h.context.closeEvent); assert.equal(prevented, 3, 'the final quit must be allowed through');
});

test('explicit restart is passed only after safe quit, and an update failure cannot trap the launcher open', async () => {
  for (const fails of [false, true]) {
    const h = harness(); let quits = 0, disposed = 0; const seen = [];
    h.context.closeEvent = { preventDefault() {} };
    h.context.updateFixture = { async applyOnQuit(options) { seen.push(options.restart); if (fails) throw Error('Installer verification failed'); return true; }, dispose() { disposed++; } };
    h.app.quit = () => { quits++; };
    h.run('updater=updateFixture; quitting=true; quitApproved=true; launcherRestartRequested=true; finishLauncherQuit(closeEvent);');
    await h.run('launcherQuitPending'); assert.deepEqual(seen, [true]); assert.equal(disposed, 1); assert.equal(quits, 0);
    await new Promise(resolve => setImmediate(resolve)); assert.equal(quits, 1);
  }
});

test('mandatory updates hide native games and portal, reject actions, and survive late game DOM/account events', async () => {
  const h = nativePresenceHarness({ pendingLoad: true });
  const opening = h.run('play("manager")'); await new Promise(resolve => setImmediate(resolve));
  const game = h.windows[0];
  h.run('requiredUpdate.enabled=true; requiredUpdate.observe({status:"downloading",version:"0.1.10"}); setPortalVisible(true); focusGame(currentGame());');
  game.webContents.emit('dom-ready'); game.finishLoad(); await opening;
  assert.equal(h.portal.visible, false); assert.equal(game.visible, false);
  assert.equal(h.run('state()').entryVisible, true); assert.equal(h.run('state()').gameVisible, false);
  for (const action of ['play', 'play-web', 'navigate', 'messages', 'resume-game', 'install', 'update', 'automatic-game-updates', 'sign-in']) {
    await assert.rejects(h.run(`executeCommand(${JSON.stringify(action)},"manager")`), /updating/);
  }
  assert.equal(h.run('gameConnection(currentGame()).status'), 'updating');
  h.run('requiredUpdate.dispose();');
});

test('mandatory restart saves before disposing; a failed save keeps the native game intact and locked for retry', async () => {
  const h = nativePresenceHarness(); let fail = true, quits = 0;
  await h.run('play("manager")'); const game = h.windows[0];
  game.webContents.executeJavaScript = async () => { if (fail) throw Error('Storage unavailable'); return true; };
  h.app.quit = () => { quits++; };
  h.context.updateFixture = { snapshot: () => ({ status: 'ready' }) };
  h.run('updater=updateFixture; requiredUpdate.enabled=true; requiredUpdate.observe({status:"ready"});');
  await h.run('requiredUpdate.install()');
  assert.equal(quits, 0); assert.equal(game.destroyed, false); assert.equal(h.run('requiredUpdate.state.phase'), 'save-error');
  fail = false; await h.run('requiredUpdate.install()');
  assert.equal(game.destroyed, true); assert.equal(h.run('games.size'), 0); assert.equal(h.run('launcherRestartRequested'), true); assert.equal(quits, 1);
  h.run('requiredUpdate.dispose();');
});
