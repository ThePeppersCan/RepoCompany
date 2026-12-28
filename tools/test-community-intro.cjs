'use strict';
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const {chromium} = require('playwright');
const {createFixture} = require('./messaging-test-server.cjs');

(async () => {
  const fixture = await createFixture(), browser = await chromium.launch({channel: 'msedge', headless: true});
  try {
    const context = await fixture.browserContext(browser, 'alice'), page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6500);
    const out = path.resolve(__dirname, '../../intro-qa');
    fs.mkdirSync(out, {recursive: true});
    await page.clock.install();
    await page.addInitScript(() => {
      window.__micRequests = 0;
      navigator.mediaDevices.getUserMedia = async () => { window.__micRequests++; throw Error('Opening chat must not request a microphone'); };
    });
    const intro = page.locator('.repo-wibs-opening'), drawer = page.locator('#repo-messages');
    const body = intro.locator('.wibs-body'), layout = page.locator('.rc-layout');
    async function load(reducedMotion = 'no-preference') {
      await page.emulateMedia({reducedMotion});
      await page.goto(fixture.base);
      await page.waitForFunction(() => window.repoCommunity && window.repoAccount.state.user && document.documentElement.dataset.repoAuth === 'ready');
    }
    async function firstOpen() {
      await load();
      await page.evaluate(() => repoMessaging.open());
      await intro.waitFor();
    }
    const setVisible = visible => page.evaluate(visible => {
      document.documentElement.dataset.repoPortalVisible = String(visible);
      dispatchEvent(new CustomEvent('repo-launcher-portal-visibility', {detail: {visible}}));
    }, visible);
    await load();
    // Advance animation frames explicitly so slow CI and screenshots cannot miss the short intro.
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.locator('.repo-message-launch').click();
    await intro.waitFor();
    assert.equal(await intro.locator('button, p').count(), 0, 'The opening has no visible text or Skip button');
    assert.equal(await intro.evaluate(node => document.activeElement === node), true);
    assert.equal(await layout.evaluate(node => node.inert), true);
    const before = await body.getAttribute('d');
    await page.clock.runFor(480);
    assert.notEqual(await body.getAttribute('d'), before, 'The approved mascot must animate');
    assert(await page.evaluate(() => {
      const first = document.querySelector('.repo-wibs-opening');
      repoMessaging.open();
      return first === document.querySelector('.repo-wibs-opening');
    }), 'Already-open chat must not restart the intro');
    await page.screenshot({path: path.join(out, 'wibs-community-opening.png')});
    await page.clock.runFor(700);
    assert.equal(await intro.count(), 1, 'Intro still active at 1180 ms');
    await page.clock.runFor(60);
    assert.equal(await intro.count(), 0, 'Intro should finish after 1200 ms plus frame scheduling');
    assert.equal(await layout.evaluate(node => node.inert), false);
    assert(await drawer.evaluate(node => node.contains(document.activeElement)), 'Focus returns inside the Wibs workspace');
    assert.equal(await page.evaluate(() => window.__micRequests), 0);
    const brand = page.locator('.rc-community-identity'), mascot = brand.locator('.rc-wibs-brand');
    assert.equal(await brand.innerText(), '');
    assert.equal(await brand.getAttribute('aria-label'), 'Wibs');
    assert.equal(await brand.locator('.publisher-mark').count(), 0);
    const brandBox = await brand.boundingBox(), mascotBox = await mascot.boundingBox();
    assert(mascotBox.width >= 90);
    assert(Math.abs(mascotBox.x + mascotBox.width / 2 - (brandBox.x + brandBox.width / 2)) < 1);
    await brand.hover();
    const animating = () => mascot.evaluate(node => node.classList.contains('is-animating'));
    assert(await animating());
    const paw = mascot.locator('.wibs-rightPaw'), still = await paw.getAttribute('transform');
    await page.clock.runFor(1600);
    assert.notEqual(await paw.getAttribute('transform'), still);
    await page.screenshot({path: path.join(out, 'wibs-sidebar-hover-preview.png')});
    await page.clock.runFor(850);
    assert.equal(await animating(), false, 'Sidebar animation should stop even when the pointer stays over it');
    await page.mouse.move(1200, 600);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await brand.hover();
    assert.equal(await animating(), false);
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await page.mouse.move(1200, 600);
    await page.evaluate(() => { repoMessaging.close(); repoMessaging.open(); });
    assert.equal(await intro.count(), 0, 'Reopening Wibs on the same page should skip the intro');
    assert(await drawer.evaluate(node => node.open));
    assert.equal(await layout.evaluate(node => node.inert), false);

    // Each remaining scenario needs the first opening of a fresh document.
    await load();
    await page.evaluate(() => { document.documentElement.dataset.repoLauncher = 'true'; repoMessaging.open(); });
    await intro.waitFor();
    await page.clock.runFor(120);
    await setVisible(false);
    const paused = await body.getAttribute('d');
    await page.clock.runFor(1500);
    assert.equal(await body.getAttribute('d'), paused);
    await setVisible(true);
    await page.clock.runFor(250);
    assert.notEqual(await body.getAttribute('d'), paused);
    await page.evaluate(() => repoMessaging.close());
    await intro.waitFor({state: 'detached'});

    await firstOpen();
    await page.keyboard.press('Escape');
    await intro.waitFor({state: 'detached'});
    assert.equal(await drawer.evaluate(node => node.open), false);
    await load('reduce');
    await page.evaluate(() => repoMessaging.open());
    assert.equal(await intro.count(), 0);
    assert.equal(await layout.evaluate(node => node.inert), false);
    await firstOpen();
    await page.emulateMedia({reducedMotion: 'reduce'});
    await intro.waitFor({state: 'detached'});
    assert.equal(await layout.evaluate(node => node.inert), false);
    await firstOpen();
    await page.evaluate(() => { repoAccount.state.user = null; dispatchEvent(new Event('repo-account-state')); });
    await intro.waitFor({state: 'detached'});
    assert.equal(await drawer.evaluate(node => node.open), false, 'Signing out cancels the opening');
    assert.deepEqual(errors, []);
    console.log('PASS Wibs 1.2 s once per page, focus, finite hover, no microphone, visibility pause, close, logout, Escape and reduced motion.');
  } finally { await browser.close(); await fixture.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
