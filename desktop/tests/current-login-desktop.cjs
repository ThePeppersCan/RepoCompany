'use strict';
// Run from desktop with node tests/current-login-desktop.cjs. RC_CURRENT_QA is
// an optional screenshot directory. Only the in-memory fixture handles sign-in.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { _electron } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(__dirname, '..');
const output = process.env.RC_CURRENT_QA && path.resolve(process.env.RC_CURRENT_QA);
const url = 'repo-launcher://app/index.html';
const current = '.website-fallback[data-current="true"]';
const wave = '.current-art .current-wave canvas';

// Compare pixels rather than requiring a particular animation implementation.
// A hidden or detached canvas may also be released entirely.
async function waveChanges(page) {
  return page.evaluate(async selector => {
    const sample = document.createElement('canvas');
    sample.width = 160; sample.height = 100;
    const ctx = sample.getContext('2d', {willReadFrequently: true});
    function read() {
      const surface = document.querySelector(selector);
      if (!surface?.width || !surface.height) return '';
      ctx.clearRect(0, 0, sample.width, sample.height);
      ctx.drawImage(surface, 0, 0, sample.width, sample.height);
      return sample.toDataURL();
    }
    const start = read();
    for (let i = 0; i < 3; i++) {
      await new Promise(resolve => setTimeout(resolve, 145));
      if (start !== read()) return true;
    }
    return false;
  }, wave);
}

async function checkLayout(page) {
  const issues = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(document.querySelector('#sign-in-form').getAnimations({subtree:true})
      .filter(motion => motion.effect.getTiming().iterations !== Infinity).map(motion => motion.finished));
    const problems = [];
    const frame = document.querySelector('.website-fallback').getBoundingClientRect();
    if ([frame.x, frame.y, frame.right - innerWidth, frame.bottom - innerHeight].some(n => Math.abs(n) > 1))
      problems.push('login surface does not fill the native window');
    const items = ['.brand-loader', '.current-name', '#sign-in-username', '#sign-in-password',
      '#password-visibility', '#sign-in-submit', '#sign-in-mode', '#sign-in-reset'];
    if (!document.querySelector('#sign-in-error').hidden) items.push('#sign-in-error');
    const buttons = document.querySelectorAll('.window-controls button');
    if (buttons.length !== 3) problems.push('expected all three window controls');
    for (const b of buttons) {
      if (!b.getAttribute('aria-label')?.trim() || b.tabIndex < 0 || b.disabled)
        problems.push(b.dataset.window + ' lacks an accessible name or keyboard access');
      items.push('.window-controls [data-window="' + b.dataset.window + '"]');
    }
    const controls = [];
    for (const selector of items) {
      const el = document.querySelector(selector), r = el?.getBoundingClientRect();
      if (!el?.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}) || !r.width || !r.height) {
        problems.push(selector + ' is not visible');
        continue;
      }
      if (r.left < -1 || r.top < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1)
        problems.push(selector + ' extends past the window');
      if (el.matches('input,button')) {
        if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          problems.push(selector + ' is obstructed');
        for (const [other, rect] of controls) {
          if (selector === '#password-visibility' && other === '#sign-in-password') continue;
          if (Math.min(r.right, rect.right) - Math.max(r.left, rect.left) > 1 &&
              Math.min(r.bottom, rect.bottom) - Math.max(r.top, rect.top) > 1)
            problems.push(selector + ' overlaps ' + other);
        }
        controls.push([selector, r]);
      }
    }
    if (document.querySelector('.current-name').getBoundingClientRect().right >
        document.querySelector('#sign-in-username').getBoundingClientRect().left)
      problems.push('wordmark intrudes on the form');
    return problems;
  });
  assert.deepEqual(issues, []);
}

async function run() {
  if (output) await fs.mkdir(output, {recursive: true});
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'repo-current-login-'));
  const env = {...process.env, REPO_LAUNCHER_FIXTURES: '1', REPO_LAUNCHER_HIDDEN_TEST: '1',
    REPO_LAUNCHER_TEST_PROFILE: profile};
  delete env.ELECTRON_RUN_AS_NODE;
  let app;
  try {
    app = await _electron.launch({executablePath: require('electron'), env,
      args: [root, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
        '--disable-background-timer-throttling']});
    assert.ok(await app.evaluate(({app}, dir) => !app.isPackaged && app.getPath('userData') === dir &&
      !!globalThis.__repoLauncherTestServices, profile), 'an isolated fixture profile is required');
    const context = app.context();
    const deadline = Date.now() + 25000;
    let page;
    while (!page && Date.now() < deadline) {
      page = context.pages().find(p => p.url() === url);
      if (!page) await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(page, 'Native launcher renderer failed to load');
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // A hidden Electron window needs a compositor consumer for real video frames.
    const cdp = await context.newCDPSession(page);
    cdp.on('Page.screencastFrame', ({sessionId}) =>
      void cdp.send('Page.screencastFrameAck', {sessionId}).catch(() => {}));
    await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 15, maxWidth: 480, maxHeight: 300});
    const portal = script => app.evaluate(({webContents}, code) => {
      const fixture = webContents.getAllWebContents().find(w => w.getURL().startsWith('https://repocompany.uk/'));
      if (!fixture || !globalThis.__repoLauncherTestServices) throw Error('Missing in-memory portal');
      return fixture.executeJavaScript(code);
    }, script);
    const portalVisible = () => app.evaluate(({BrowserWindow}) =>
      BrowserWindow.getAllWindows()[0].contentView.children[0].getVisible());
    const capture = async name => {
      if (output) await page.screenshot({path: path.join(output, name + '.png')});
    };
    const resize = async (w, h) => {
      await app.evaluate(({BrowserWindow}, size) => BrowserWindow.getAllWindows()[0].setSize(...size), [w, h]);
      await page.waitForFunction(([w, h]) => Math.abs(innerWidth - w) <= 2 && Math.abs(innerHeight - h) <= 2, [w,h]);
    };
    const playing = () => page.waitForFunction(() => {
      const v = document.querySelector('.website-fallback .brand-loader .rc-playing video');
      return v && !v.paused && v.currentTime > .12;
    }, null, {polling: 50});
    const stopped = async reason => {
      await page.waitForFunction(() => [...document.querySelectorAll('.website-fallback video')].every(v => v.paused),
        null, {polling: 50});
      await page.waitForTimeout(200);
      assert.equal(await waveChanges(page), false, 'wave still running ' + reason);
    };
    const user = page.locator('#sign-in-username'), password = page.locator('#sign-in-password');
    const eye = page.locator('#password-visibility'), submit = page.locator('#sign-in-submit');
    const error = page.locator('#sign-in-error');
    const focus = id => page.waitForFunction(id => document.activeElement?.id === id, id);
    const passwordCleared = async () => {
      assert.equal(await password.inputValue(), '');
      assert.equal(await password.getAttribute('type'), 'password');
      assert.equal(await eye.getAttribute('aria-pressed'), 'false');
    };

    await page.emulateMedia({reducedMotion: 'no-preference'});
    await page.locator(current + ' #sign-in-form').waitFor();
    await page.locator(wave).waitFor();
    await focus('sign-in-username');
    assert.equal(await portalVisible(), false);
    assert.match(await page.locator(current + ' .current-name').innerText(), /Repo\s+Company/i);
    assert.equal(await page.evaluate(async () => (await repoLauncher.getState()).account.status), 'signed-out');
    await resize(1480, 940);
    await playing();
    assert.ok(await waveChanges(page), 'the glass wave should animate before login');
    await checkLayout(page);
    await capture('current-login');
    await resize(1100, 720);
    await checkLayout(page);
    await capture('current-login-min');
    await page.emulateMedia({reducedMotion: 'reduce'});
    await stopped('with reduced motion');
    await checkLayout(page);
    await capture('current-login-reduced');
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await playing();
    assert.ok(await waveChanges(page), 'motion should resume after reduced motion is disabled');

    await user.fill('LauncherTest');
    await user.press('Tab');
    await focus('sign-in-password');
    await password.fill('invalid-fixture');
    await eye.click();
    assert.equal(await password.getAttribute('type'), 'text');
    assert.equal(await eye.getAttribute('aria-pressed'), 'true');
    assert.match(await eye.getAttribute('aria-label'), /hide/i);
    await submit.click();
    await error.waitFor();
    assert.match(await error.innerText(), /invalid login/i);
    assert.equal(await error.getAttribute('role'), 'alert');
    assert.equal(await user.inputValue(), 'LauncherTest');
    assert.equal(await portalVisible(), false);
    await passwordCleared();
    await focus('sign-in-password');
    await checkLayout(page);
    await capture('current-login-error-min');

    // Hold only the fixture response. The real preload, IPC, validation,
    // successful session refresh and portal visibility gate remain in use.
    await portal(`{
      const signIn = window.repoAccount.signIn;
      const hold = new Promise(resolve => { window.releaseCurrentLogin = resolve; });
      window.repoAccount.signIn = async (...args) => {
        await hold;
        return signIn(...args);
      };
      true;
    }`);
    await resize(1480, 940);
    await password.fill('fixture-password');
    await password.press('Enter');
    await page.locator(current + '[data-current-state="pending"]').waitFor();
    assert.equal(await page.evaluate(async () => (await repoLauncher.getState()).signingIn), true);
    assert.equal(await portalVisible(), false);
    assert.equal(await error.isVisible(), false);
    assert.ok(await submit.isDisabled() || !(await submit.isVisible()), 'must prevent duplicate login');
    assert.equal(await page.locator(current).isVisible(), true);
    await page.waitForFunction(() => +getComputedStyle(document.querySelector('.current-feedback')).opacity === 1);
    await capture('current-signing-in');
    await portal('window.releaseCurrentLogin(); true');
    await page.locator('.website-fallback[data-current-state="success"]').waitFor({state: 'visible'});
    assert.equal(await portalVisible(), false, 'native portal waits for the verified exit animation');
    assert.equal(await page.locator('.current-pending').isVisible(), false);
    assert.equal(await page.locator('.companion-toolbar').isVisible(), false);
    if (output) await page.waitForFunction(() => getComputedStyle(document.querySelector('.current-orbit svg')).strokeDashoffset === '0px');
    await capture('current-login-success');
    await page.locator('.website-fallback').waitFor({state: 'hidden'});
    assert.equal(await page.evaluate(async () => {
      const s = await repoLauncher.getState();
      return s.account.status === 'online' && !s.signingIn && !s.entryVisible;
    }), true);
    assert.equal(await portalVisible(), true);
    await passwordCleared();
    await stopped('after the native portal takes over');
    assert.deepEqual(errors, []);
    console.log('PASS Current login: native window bounds, controls, animation and reduced motion, focus and password reset, invalid login, retry, success and portal handoff.');
  } finally {
    if (app) await app.close();
    const dir = await fs.realpath(profile);
    assert.equal(path.dirname(dir).toLowerCase(), (await fs.realpath(os.tmpdir())).toLowerCase());
    assert.ok(path.basename(dir).startsWith('repo-current-login-'));
    await fs.rm(dir, {recursive: true, force: true, maxRetries: 6, retryDelay: 200});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
