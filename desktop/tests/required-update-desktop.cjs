'use strict';
// Real native views and IPC, isolated fixture account; installer is never run.
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const { _electron } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const output = path.resolve(process.env.REPO_UPDATE_QA_OUTPUT || path.join(root, 'qa/required-update'));
  await fs.mkdir(output, { recursive: true });
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'repo-required-update-'));
  const env = { ...process.env, REPO_LAUNCHER_TEST_PROFILE: profile, REPO_LAUNCHER_FIXTURES: '1', REPO_LAUNCHER_HIDDEN_TEST: '1' }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({ executablePath: require('electron'), args: [root, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'], env });
  const child = app.process(); let timeout;
  try {
    // The hidden website view can be reported before the native shell.
    const errors = [], deadlineForShell = Date.now() + 30000;
    let shell;
    while (!shell && Date.now() < deadlineForShell) {
      shell = app.context().pages().find(page => page.url() === 'repo-launcher://app/index.html');
      if (!shell) await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(shell, 'The native launcher shell did not open');
    shell.on('pageerror', error => errors.push(error.message));
    const cdp = await app.context().newCDPSession(shell);
    cdp.on('Page.screencastFrame', frame => void cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {}));
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 20, maxWidth: 640, maxHeight: 360 });
    await shell.locator('#sign-in-form').waitFor({ state: 'visible' });
    const controlsGap = () => shell.locator('.window-controls').evaluate(e => Math.round(innerWidth - e.getBoundingClientRect().right));
    const resize = async (width, height) => {
      await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [width, height]);
      await shell.waitForFunction(([w, h]) => Math.abs(innerWidth - w) <= 2 && Math.abs(innerHeight - h) <= 2,
        [width, height], { timeout: 5000 });
    };
    const ribbonMoving = () => shell.locator('.ever-shine').evaluateAll(nodes => nodes.some(node =>
      node.checkVisibility({ checkOpacity: true }) && node.getAnimations({ subtree: true })
        .some(animation => animation instanceof CSSAnimation && animation.playState === 'running')));
    async function captureUpdate(filename) {
      const issues = await shell.locator('.website-fallback[data-phase="updating"]').evaluate(async surface => {
        await document.fonts.ready;
        const problems = [], frame = surface.getBoundingClientRect();
        if ([frame.x, frame.y, frame.right - innerWidth, frame.bottom - innerHeight].some(n => Math.abs(n) > 1))
          problems.push('update surface does not fill the entire window');
        const controls = document.querySelectorAll('.titlebar .window-controls button');
        if (controls.length !== 3) problems.push('missing native window controls');
        for (const button of controls) {
          const r = button.getBoundingClientRect();
          if (!button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
            problems.push(button.dataset.window + ' control obstructed');
        }
        const boxes = [];
        for (const selector of ['.window-controls', '.brand-motion', '#update-title', '#update-version', '#update-stage',
          '#update-percent', '#update-progress', '#update-message', '#update-note', '#update-retry']) {
          const el = document.querySelector(selector);
          if (!el.checkVisibility() || (el.matches('#update-note, #update-percent') && !el.textContent.trim())) continue;
          const r = el.getBoundingClientRect();
          if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
            problems.push(selector + ' outside viewport');
          for (const [name, b] of boxes) {
            if (Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 &&
                Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1)
              problems.push(selector + ' overlaps ' + name);
          }
          boxes.push([selector, r]);
        }
        return problems;
      });
      await shell.screenshot({ path: path.join(output, filename) });
      assert.deepEqual(issues, [], filename + ': ' + issues.join(', '));
    }
    assert.equal(await controlsGap(), 0, 'window buttons sit at the right while signed out');
    await shell.locator('#sign-in-username').fill('LauncherTest'); await shell.locator('#sign-in-password').fill('fixture-password'); await shell.locator('#sign-in-submit').click();
    await shell.waitForFunction(async () => (await repoLauncher.getState()).account.status === 'online');
    await app.evaluate(({ app, BrowserWindow, webContents }) => {
      if (app.isPackaged || !process.env.REPO_LAUNCHER_TEST_PROFILE) throw Error('Isolated development profile required');
      const { RequiredUpdate } = process.mainModule.require(app.getAppPath() + '/lib/required-update.cjs');
      const { LauncherUpdater } = process.mainModule.require(app.getAppPath() + '/lib/updater.cjs');
      const observe = RequiredUpdate.prototype.observe;
      RequiredUpdate.prototype.observe = function (value) { this.enabled = !!globalThis.enableRequiredFixture; return observe.call(this, value); };
      globalThis.fixtureUpdate = { status: 'downloading', progress: .63, version: '0.1.10' };
      LauncherUpdater.prototype.check = async function () { this.set(globalThis.fixtureUpdate); return this.snapshot(); };
      const fs = process.mainModule.require('node:fs'), path = process.mainModule.require('node:path');
      LauncherUpdater.prototype.applyOnQuit = async function (options) {
        const result = { restart: options.restart, windows: BrowserWindow.getAllWindows().length };
        await new Promise(resolve => setTimeout(resolve, 100)); result.contents = webContents.getAllWebContents().length;
        fs.writeFileSync(path.join(app.getPath('userData'), 'handoff.json'), JSON.stringify(result)); return true;
      };
    });
    // Reproduces the screenshot: status visible, game toolbar hidden, controls right.
    await shell.evaluate(() => repoLauncher.checkLauncherUpdates());
    await shell.locator('#download-status').waitFor({ state: 'visible' });
    for (const width of [1100, 1480, 1920]) {
      await app.evaluate(({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0].setSize(width, 940), width);
      assert.equal(await shell.locator('.window-controls').evaluate(e => Math.round(innerWidth - e.getBoundingClientRect().right)), 0);
    }
    await resize(1480, 940);
    await shell.emulateMedia({ reducedMotion: 'no-preference' });
    await app.evaluate(() => { globalThis.enableRequiredFixture = true; });
    await shell.evaluate(() => repoLauncher.checkLauncherUpdates());
    await shell.locator('#update-panel').waitFor({ state: 'visible' });
    assert.equal(await controlsGap(), 0, 'window buttons sit at the right during an update');
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].contentView.children[0].getVisible()), false);
    await shell.keyboard.press('Escape');
    assert.match(await shell.evaluate(async () => { try { await repoLauncher.navigate('home'); return 'bypassed'; } catch (e) { return e.message; } }), /updating/);
    assert.equal(await shell.locator('#update-progress').getAttribute('value'), '0.63');
    assert.equal(await shell.locator('h2#update-title').isVisible(), true);
    assert.match(await shell.locator('#update-title').innerText(), /updating\s+repo\s+company/i);
    assert.match(await shell.locator('#update-version').innerText(), /0\.1\.10/);
    assert.match(await shell.locator('#update-stage').innerText(), /downloading/i);
    assert.equal((await shell.locator('#update-percent').innerText()).trim(), '63%');
    assert.equal(await shell.locator('#update-message[role="status"][aria-live="polite"]').isVisible(), true);
    assert.equal((await shell.locator('#update-note').textContent()).trim(), '', 'No game is active');
    await shell.waitForFunction(() => { const v = document.querySelector('.website-fallback .rc-playing video'); return v && v.currentTime > .2; }, null, { polling: 100, timeout: 8000 });
    assert.equal(await ribbonMoving(), true, 'Evergreen ribbon is animated during download');
    await captureUpdate('updating.png');
    // Capture one complete motion loop for a contact sheet and reviewable GIF.
    if (process.env.REPO_CAPTURE_MOTION === '1') {
      const box = await shell.locator('.brand-loader').boundingBox();
      const clip = { x: box.x - 60, y: box.y - 60, width: box.width + 120, height: box.height + 120 };
      const frames = []; const start = Date.now();
      while (Date.now() - start < 4400) {
        const file = 'motion-' + String(frames.length).padStart(3, '0') + '.png';
        frames.push({ file, time: Date.now() - start }); await shell.screenshot({ path: path.join(output, file), clip }); await shell.waitForTimeout(35);
      }
      await fs.writeFile(path.join(output, 'frames.json'), JSON.stringify(frames));
    }
    await resize(1100, 720);
    await captureUpdate('updating-min.png');
    await shell.emulateMedia({ reducedMotion: 'reduce' });
    // Stops within a frame or two, but a busy machine can deliver the change late. It must then stay stopped.
    await shell.waitForFunction(() => !document.querySelector('.website-fallback .rc-playing'), null, { polling: 20, timeout: 2000 }); await shell.waitForTimeout(300);
    assert.equal(await shell.locator('.website-fallback .rc-playing').count(), 0);
    assert.equal(await ribbonMoving(), false, 'reduced motion stops the Evergreen ribbon');
    await captureUpdate('updating-reduced-motion.png');
    await shell.emulateMedia({ reducedMotion: 'no-preference' });
    await app.evaluate(() => { globalThis.fixtureUpdate = { status: 'error' }; }); await shell.evaluate(() => repoLauncher.checkLauncherUpdates());
    await shell.locator('#update-retry').waitFor({ state: 'visible' }); assert.equal(await shell.locator('#sign-in-form').isVisible(), false);
    assert.equal(await shell.locator('#update-retry').isEnabled(), true);
    await captureUpdate('update-error-min.png');
    await app.evaluate(() => { globalThis.fixtureUpdate = { status: 'ready', version: '0.1.10' }; }); await shell.locator('#update-retry').click();
    await shell.waitForFunction(async () => (await repoLauncher.getState()).requiredUpdate.phase === 'countdown');
    const deadline = await shell.evaluate(async () => (await repoLauncher.getState()).requiredUpdate.restartAt);
    await shell.waitForFunction(() => /^\d+s$/i.test(document.querySelector('#update-percent').textContent.trim()), null, { timeout: 2000 });
    assert.equal(await shell.locator('#update-retry').isVisible(), false);
    assert.match(await shell.locator('#update-stage').innerText(), /restarting in/i);
    const timer = () => shell.evaluate(() => ({
      seconds: parseInt(document.querySelector('#update-percent').textContent, 10),
      fraction: document.querySelector('#update-progress').value
    }));
    const first = await timer();
    assert.ok(first.seconds > 0 && first.seconds <= 10 && first.fraction > 0 && first.fraction <= 1);
    await captureUpdate('restart-countdown-min.png');
    await resize(1480, 940);
    await shell.waitForFunction(seconds => parseInt(document.querySelector('#update-percent').textContent, 10) < seconds,
      first.seconds, { timeout: 2500 });
    const next = await timer();
    assert.ok(next.fraction < first.fraction && Math.abs(next.fraction * 10 - next.seconds) <= 1, 'meter tracks time remaining');
    await captureUpdate('restart-countdown.png');
    await shell.reload(); await shell.waitForFunction(() => window.repoLauncher);
    assert.equal(await shell.evaluate(async () => (await repoLauncher.getState()).requiredUpdate.restartAt), deadline);
    // Keep the original countdown deadline. Allow Windows to finish releasing
    // the isolated browser processes after the verified restart handoff.
    const exited = new Promise((resolve, reject) => {
      if (child.exitCode !== null) return resolve(child.exitCode);
      timeout = setTimeout(() => reject(Error('Mandatory update failed to close')), 90000);
      child.once('exit', resolve);
    });
    assert.equal(await exited, 0); clearTimeout(timeout);
    assert.deepEqual(JSON.parse(await fs.readFile(path.join(profile, 'handoff.json'), 'utf8')), { restart: true, windows: 0, contents: 0 });
    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ passed: true, deadline, profile, checks: ['controls right at three widths', 'native portal hidden and commands locked', 'Evergreen full window and unobstructed controls at default and minimum sizes', 'actual version and progress', 'ribbon and glass motion with reduced motion fallback', 'failure stays locked and retry works', 'restart seconds and meter count down', 'renderer reload preserves deadline', 'automatic close and restart handoff after native contents disposal'] }, null, 2));
    console.log('PASS mandatory native update, progress, retry, countdown, renderer reload, safe automatic restart; no real installer run.');
  } finally { clearTimeout(timeout); if (child.exitCode === null) await app.evaluate(({ app }) => app.exit(99)).catch(() => {}); }
})().catch(error => { console.error(error); process.exitCode = 1; });
