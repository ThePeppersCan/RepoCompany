'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require('playwright'), {createFixture} = require('./messaging-test-server.cjs');

(async () => {
  const fixture = await createFixture(), browser = await chromium.launch({channel: 'msedge', headless: true});
  try {
    const context = await fixture.browserContext(browser, 'alice'), page = await context.newPage(), errors = [];
    // A release checkout can use the same generated launcher scripts as the
    // portal integration test without building a second dist directory.
    if (process.env.PORTAL_CACHE) {
      for (const file of ['repo-login-template.js','repo-game-loader.js']) {
        await context.route(fixture.base + '/' + file, route =>
          route.fulfill({path: path.resolve(process.env.PORTAL_CACHE, file)}));
      }
    }
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6500);
    await context.route('**/reparty/?*', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><title>Reparty room fixture</title><button>Player</button>'}));
    const out = path.resolve(__dirname, '../../intro-qa');
    fs.mkdirSync(out, {recursive: true});
    const intro = page.locator('.repo-reparty-opening'), name = intro.locator('.name');
    const frame = page.locator('#repo-reparty iframe');
    const stage = intro.locator('.stage');
    const time = () => stage.evaluate(el => el.getAnimations()[0].currentTime);
    const blocked = () => frame.evaluate(node => Boolean(node.closest('[inert]')));
    async function load(reducedMotion = 'no-preference') {
      await page.emulateMedia({reducedMotion});
      await page.goto(fixture.base);
      await page.waitForFunction(() => window.repoReparty && window.repoAccount.state.user && document.documentElement.dataset.repoAuth === 'ready');
    }
    const setVisible = visible => page.evaluate(visible => {
      document.documentElement.dataset.repoPortalVisible = String(visible);
      dispatchEvent(new CustomEvent('repo-launcher-portal-visibility', {detail: {visible}}));
    }, visible);
    await load();
    await page.getByRole('button', {name: 'Reparty', exact: true}).first().click();
    await intro.waitFor();
    assert(await intro.evaluate(node => document.activeElement === node));
    assert.equal(await blocked(), true);
    assert.equal(await name.textContent(), 'Reparty');
    assert.equal(await intro.locator('.reparty-morph').count(), 0);
    assert.equal(await stage.evaluate(el => el.getAnimations()[0].effect.getComputedTiming().endTime), 1550);
    // Seek the compositor tracks together. A slow screenshot or a busy CPU
    // must not turn the wordmark assertion into a race with dismissal.
    await intro.evaluate(host => {
      for (const node of host.shadowRoot.querySelectorAll('*')) {
        for (const track of node.getAnimations()) {
          track.pause();
          track.currentTime = 1120;
        }
      }
    });
    assert.equal(await name.evaluate(el => getComputedStyle(el).opacity), '1');
    assert(await page.evaluate(() => {
      const first = document.querySelector('.repo-reparty-opening');
      repoReparty.open();
      return first === document.querySelector('.repo-reparty-opening');
    }), 'An open workspace should not restart the intro');
    await page.screenshot({path: path.join(out, 'reparty-logo-transition.png')});
    await setVisible(true);
    await intro.waitFor({state:'detached'});
    assert.equal(await blocked(), false);
    assert(await frame.evaluate(node => node === document.activeElement), 'Player focus should be restored');
    await page.evaluate(() => { repoReparty.close(); repoReparty.open(); });
    assert.equal(await intro.count(), 0, 'Reopening Reparty on the same page should skip the intro');
    assert(await page.locator('#repo-reparty').evaluate(node => node.open));
    assert.equal(await blocked(), false);

    await load();
    await page.evaluate(() => repoReparty.open());
    await intro.waitFor();
    await setVisible(false);
    await stage.evaluate(async el => { await el.getAnimations()[0].ready; });
    const paused = await time();
    await page.waitForTimeout(1300);
    assert.equal(await time(), paused);
    await setVisible(true);
    await page.waitForTimeout(200);
    assert((await time()) > paused);
    await page.keyboard.press('Escape');
    await intro.waitFor({state: 'detached'});
    assert.equal(await page.locator('#repo-reparty').evaluate(node => node.open), false);

    await load('reduce');
    await page.evaluate(() => repoReparty.open());
    assert.equal(await intro.count(), 0);
    assert.equal(await blocked(), false);
    await load();
    await page.evaluate(() => repoReparty.open());
    await intro.waitFor();
    await page.emulateMedia({reducedMotion: 'reduce'});
    await intro.waitFor({state: 'detached'});
    assert.equal(await blocked(), false);
    assert.deepEqual(errors, []);
    console.log('PASS Reparty premiere once per page, wordmark, focus, visibility pause, Escape and reduced motion.');
  } finally { await browser.close(); await fixture.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
