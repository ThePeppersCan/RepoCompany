'use strict';
// Native titlebar integration. A hidden fixture window always takes the
// preview path and can never start a locally installed copy of Sprout.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { _electron } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = require('../config.cjs')(root).portalOrigin;

async function test() {
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'royal-ui/assets.json'), 'utf8'));
  const asset = suffix => {
    const matches = manifest.files.filter(name => name.endsWith(suffix));
    assert.equal(matches.length, 1, 'Expected one bundled ' + suffix);
    return origin + matches[0];
  };
  const qa = path.join(root, 'qa');
  await fs.mkdir(qa, {recursive:true});
  const profile = await fs.mkdtemp(path.join(qa, 'sprout-'));
  const env = {...process.env, REPO_LAUNCHER_FIXTURES:'1', REPO_LAUNCHER_HIDDEN_TEST:'1', REPO_LAUNCHER_TEST_PROFILE:profile};
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({ executablePath:require('electron'), args:[root], env, timeout:30000 });
  try {
    const shell = await app.firstWindow();
    shell.setDefaultTimeout(10000);
    await shell.waitForFunction(() => window.repoLauncher);
    assert.equal(await app.evaluate(({app, BrowserWindow}) => !app.isPackaged && !!globalThis.__repoLauncherTestServices &&
      app.getPath('userData') === process.env.REPO_LAUNCHER_TEST_PROFILE && BrowserWindow.getAllWindows().every(w => !w.isVisible())), true);
    let portal;
    for (let i=0; i<200 && !portal; i++) {
      portal = app.context().pages().find(p => p.url().startsWith(origin+'/'));
      if (!portal) await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert(portal, 'The isolated portal did not open');
    portal.setDefaultTimeout(10000);
    const errors = [];
    for (const page of [shell,portal]) page.on('pageerror', error => errors.push(error.message));
    await portal.locator('#sign-in').evaluate(b => b.click());
    await shell.evaluate(() => window.repoLauncher.refresh());
    assert.equal((await shell.evaluate(() => window.repoLauncher.getState())).account.status, 'online');
    assert.equal(await portal.evaluate(() => document.documentElement.dataset.sproutBridge), 'ready');

    // The fixture has no hotbar. Give the production header factory its normal
    // mount point and obtain all launcher code through the real HTTPS handler.
    if (!await portal.locator('button.repo-sprout').count()) {
      await portal.evaluate(() => {
        window.repoAccount.state ??= {};
        window.repoOpening ??= () => ({}); // Absent Wibs intro service in the test portal.
        window.repoMessaging ??= {close(){}}; // No chat services in the sign-in fixture.
        const controls = document.createElement('nav');
        controls.className = 'repo-header-controls';
        controls.innerHTML = '<span data-mascot-divider></span>';
        document.body.prepend(controls);
      });
      await portal.addScriptTag({url:origin+manifest.nextCommunity});
      await portal.addStyleTag({content:'.repo-header-controls > button.repo-sprout{width:36px;height:36px;background:center/contain no-repeat url("'+asset('/toolshed/sprout.svg')+'")}'});
    }
    if (!await portal.evaluate(() => !!window.RoyalToolshed)) {
      await portal.addStyleTag({url:asset('-account-toolshed.css')});
      await portal.addScriptTag({url:asset('-account-toolshed.js')});
    }
    const title = name => shell.locator('.titlebar').getByRole('button', {name, exact:true});
    const leaf = portal.locator('.repo-header-controls button.repo-sprout');
    const preview = portal.locator('#sprout-preview');
    assert.deepEqual(errors, []);
    await leaf.waitFor();
    for (const keyboard of [false,true]) {
      // Start away from Collection so a stale hash cannot satisfy the test.
      await title('Open profile').click();
      await portal.waitForFunction(() => location.hash === '#account/profile');
      // Cover both the initial hash fallback and the loaded Collection service.
      if (keyboard) await portal.evaluate(() => {
        window.__collectionOpens = 0;
        window.repoCollection = {open() {
          window.__collectionOpens++;
          location.hash = '#collection';
          dispatchEvent(new Event('repo-collection-open'));
        }};
      });
      await portal.emulateMedia({reducedMotion:keyboard?'no-preference':'reduce'});
      if (keyboard) await leaf.press('Enter');
      else await leaf.click();
      await preview.waitFor();
      assert.equal(await preview.evaluate(dialog => dialog.matches(':modal')), true);
      assert.equal(await preview.locator('iframe').getAttribute('sandbox'), 'allow-scripts');
      const frame = preview.frameLocator('iframe');
      const child = await frame.locator('html.launcher [data-scene="aurora"][aria-pressed="true"]').evaluate(() => ({
        url:location.origin+location.pathname, origin:window.origin, node:typeof require, bridge:typeof window.repoLauncher
      }));
      assert.deepEqual(child, {url:asset('/toolshed/sprout.html'),origin:'null',node:'undefined',bridge:'undefined'});
      await preview.evaluate(dialog => {
        window.__sproutClose = '';
        window.__sproutExit = [];
        window.addEventListener('repo-sprout-dismiss', () => {
          window.__sproutExit = dialog.getAnimations().filter(a => a.effect.getTiming().fill === 'forwards')
            .map(a => [a.effect.getTiming().duration, a.effect.getKeyframes().at(-1).opacity]);
        }, {once:true});
        dialog.addEventListener('close', () => { window.__sproutClose = dialog.returnValue; }, {once:true});
      });
      assert.equal(await preview.locator('button[aria-label="Home · Collection"]').count(),0);
      // Only the native titlebar sends
      // launcher:portal-section and dismisses the preview with reason "shell".
      const home = title('Home · Collection');
      if (keyboard) await home.press('Enter');
      else await home.click();
      await preview.waitFor({state:'detached'});
      await portal.waitForFunction(() => location.hash === '#collection');
      assert.equal(await portal.evaluate(() => window.__sproutClose), 'shell');
      assert.deepEqual(await portal.evaluate(() => window.__sproutExit), keyboard ? [[360, '0']] : []);
      if (keyboard) assert.equal(await portal.evaluate(() => window.__collectionOpens), 1);
      assert.equal(portal.frames().some(f => f.url().startsWith(asset('/toolshed/sprout.html'))), false);
      const state = await shell.evaluate(() => window.repoLauncher.getState());
      assert.equal(state.view,'home');
      assert.equal(state.account.status,'online');
    }
    assert.deepEqual(errors, []);
    console.log('PASS: hidden Electron hotbar Sprout, sandboxed bundled preview and native Home return by mouse and keyboard.');
  } finally {
    await app.close();
  }
}
test().catch(error => { console.error(error); process.exitCode=1; });
