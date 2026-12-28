'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require('playwright'), {createFixture} = require('./messaging-test-server.cjs');

(async () => {
  const fixture = await createFixture(), browser = await chromium.launch({channel: 'msedge', headless: true});
  try {
    const context = await fixture.browserContext(browser, 'alice'), page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6500);
    await context.route('**/reparty/?*', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><title>Reparty room fixture</title><button>Player</button>'}));
    const out = path.resolve(__dirname, '../../intro-qa');
    fs.mkdirSync(out, {recursive: true});
    await page.clock.install();
    const intro = page.locator('.repo-reparty-opening'), piece = intro.locator('.reparty-morph>path').first();
    const rest = intro.locator('.motion-rest'), frame = page.locator('#repo-reparty iframe');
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
    // Use the browser clock to test the last few frames of the 900 ms animation reliably.
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.getByRole('button', {name: 'Reparty', exact: true}).first().click();
    await intro.waitFor();
    assert(await intro.evaluate(node => document.activeElement === node));
    const initial = await piece.getAttribute('d');
    assert.equal(await blocked(), true);
    await page.clock.runFor(400);
    assert.notEqual(await piece.getAttribute('d'), initial);
    assert.equal(await rest.getAttribute('opacity'), '0', 'TV should replace the logo');
    assert(await page.evaluate(() => {
      const first = document.querySelector('.repo-reparty-opening');
      repoReparty.open();
      return first === document.querySelector('.repo-reparty-opening');
    }), 'An open workspace should not restart the intro');
    await page.screenshot({path: path.join(out, 'reparty-logo-transition.png')});
    await page.clock.runFor(495);
    assert.equal(await rest.getAttribute('opacity'), '1', 'Logo should return just before reveal');
    await page.clock.runFor(45);
    assert.equal(await intro.count(), 0, 'Intro should finish after 900 ms plus frame scheduling');
    assert.equal(await blocked(), false);
    assert(await frame.evaluate(node => node === document.activeElement), 'Player focus should be restored');
    await page.evaluate(() => { repoReparty.close(); repoReparty.open(); });
    assert.equal(await intro.count(), 0, 'Reopening Reparty on the same page should skip the intro');
    assert(await page.locator('#repo-reparty').evaluate(node => node.open));
    assert.equal(await blocked(), false);

    await load();
    await page.evaluate(() => repoReparty.open());
    await intro.waitFor();
    await page.clock.runFor(160);
    await setVisible(false);
    const paused = await piece.getAttribute('d');
    await page.clock.runFor(1200);
    assert.equal(await piece.getAttribute('d'), paused);
    await setVisible(true);
    await page.clock.runFor(240);
    assert.notEqual(await piece.getAttribute('d'), paused);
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
    console.log('PASS Reparty 0.9 s once per page, logo-to-TV and return, focus, visibility pause, Escape and reduced motion.');
  } finally { await browser.close(); await fixture.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
