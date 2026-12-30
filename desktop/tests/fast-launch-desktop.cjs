'use strict';
// Exercise the actual shell, isolated portal preload and game view. Only
// authentication, the disc animation and the installed document are fixtures.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright');
const root = path.resolve(__dirname, '..');

async function animate(page) {
  const session = await page.context().newCDPSession(page);
  session.on('Page.screencastFrame', f => void session.send('Page.screencastFrameAck', {sessionId:f.sessionId}).catch(() => {}));
  await session.send('Page.startScreencast', {format:'jpeg', quality:20, maxWidth:320, maxHeight:180});
}

async function run() {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'repo-play-test-'));
  let app;
  try {
    const installId = randomUUID(), game = path.join(profile, 'library/games/manager');
    const version = path.join(game, 'versions', installId);
    await fs.mkdir(version, {recursive:true});
    await fs.writeFile(path.join(version, 'index.html'), '<!doctype html><head><title>Installed fixture</title></head><body>Ready</body>');
    await fs.writeFile(path.join(game, 'active.json'), JSON.stringify({schemaVersion:1, gameId:'manager', version:'1.0.0', entry:'index.html', installId}));
    await fs.writeFile(path.join(profile, 'preferences.json'), JSON.stringify({version:1, automaticGameUpdates:false, discordPresence:false}));
    const env = {...process.env, REPO_LAUNCHER_FIXTURES:'1', REPO_LAUNCHER_HIDDEN_TEST:'1', REPO_LAUNCHER_TEST_PROFILE:profile};
    delete env.ELECTRON_RUN_AS_NODE;
    app = await _electron.launch({executablePath:require('electron'), args:[root, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'], env});
    const shell = await app.firstWindow();
    await animate(shell);
    await shell.locator('#sign-in-form').waitFor({state:'visible'});
    await shell.waitForFunction(async () => (await repoLauncher.getState()).account.status === 'signed-out');
    await shell.evaluate(() => repoLauncher.signIn('LauncherTest', 'fixture-password'));
    const portal = app.context().pages().find(p => p.url().startsWith('https://repocompany.uk/'));
    assert(portal);
    await animate(portal);
    await portal.evaluate(() => {
      document.documentElement.dataset.repoLaunchPresentation = '1';
      document.body.insertAdjacentHTML('beforeend', '<button data-note="Play" data-game-url="https://manager.repocompany.uk/">Play</button>');
      window.presentations = [];
      addEventListener('repo-launch-presentation', event => presentations.push(event.detail));
    });
    await app.evaluate(({dialog}) => { dialog.showMessageBox = async () => ({response:1}); });
    const checks = () => app.evaluate(() => globalThis.__repoLauncherTestServices.stats.requests.filter(url => url.endsWith('/api/dashboard/identity')).length);
    const state = () => shell.evaluate(() => repoLauncher.getState());
    for (const fast of [false, true]) {
      if (fast) {
        await portal.evaluate(() => {
          document.body.insertAdjacentHTML('beforeend', '<dialog id="account-menu" data-account-tab="settings"><div id="account-content"></div></dialog>');
          document.getElementById('account-menu').showModal();
        });
        const toggle = portal.getByRole('switch', {name:'Fast launch'});
        await toggle.waitFor({timeout:5000});
        assert.equal(await toggle.getAttribute('aria-checked'), 'false');
        await toggle.click();
        await portal.locator('#launcher-fast-launch-toggle[aria-checked=true]:enabled').waitFor({timeout:5000});
        assert.equal((await state()).preferences.fastLaunch, true);
        await portal.evaluate(() => document.getElementById('account-menu').close());
      }
      const button = portal.locator('[data-launcher-cta="manager"][aria-label="Velmora Manager: Play"]');
      await button.waitFor({timeout:5000});
      const before = await checks();
      await button.click({timeout:5000});
      if (!fast) {
        await portal.waitForFunction(() => presentations.length === 1, null, {timeout:2500});
        // Hold the presentation until verification has started. A sequential
        // implementation would be blocked waiting for the ready event here.
        const deadline = Date.now() + 2500;
        while (await checks() === before && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
        assert.equal(await checks(), before + 1);
        assert.equal((await state()).activeGame, null);
        await portal.evaluate(() => dispatchEvent(new CustomEvent('repo-launch-presentation-ready', {detail:presentations[0]})));
      }
      const until = Date.now() + 10000;
      while (!(await state()).gameVisible && Date.now() < until) await new Promise(resolve => setTimeout(resolve, 40));
      assert((await state()).gameVisible);
      const {activeGame} = await state();
      assert.equal(activeGame.id, 'manager');
      assert.equal(activeGame.introLoops, fast ? 0 : 1);
      assert.equal(await portal.evaluate(() => presentations.length), 1);
      assert.equal(await checks(), before + 1);
      const current = await app.evaluate(({webContents}) => webContents.getAllWebContents().map(w => [w.getURL(),w.getTitle(),w.isAudioMuted()]));
      assert(current.some(([url, title, muted]) => url.startsWith('https://manager.repocompany.uk/') && title === 'Installed fixture' && !muted));
      await shell.evaluate(() => repoLauncher.exitGame());
      assert.equal((await state()).activeGame, null);
      console.log('PASS', fast ? 'Fast launch without disc or logo' : 'Verified during disc, one logo loop');
    }
  } finally {
    if (app) {
      await app.evaluate(({app}) => app.exit(0)).catch(() => {});
      await app.close().catch(() => {});
    }
    const real = await fs.realpath(profile);
    assert.equal(path.dirname(real), await fs.realpath(os.tmpdir()));
    assert(path.basename(real).startsWith('repo-play-test-'));
    await fs.rm(real, {recursive:true, force:true, maxRetries:5, retryDelay:200});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
