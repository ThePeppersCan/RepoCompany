'use strict';
// node tools/test-reparty-viewer-controls.cjs <Studio build> [path to baseline live/]
// A provider double exercises the shipped room module with no network access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {fixture} = require('./test-reparty-low-power.cjs');
const build = path.resolve(process.argv[2]);
const live = path.resolve(process.argv[3] || path.join(build, 'live'));
const origin = 'https://reparty.test';

function provider() {
  YT.Player = class extends YT.Player {
    constructor(id, options) {
      super(id, options);
      this.events = options.events;
      const frame = document.createElement('iframe');
      frame.id = id;
      document.getElementById(id).replaceWith(frame);
      window.provider = this;
    }
    loadVideoById(opts) {
      super.loadVideoById(opts);
      this.captions = true;
      this.events.onApiChange();
      this.events.onPlaybackQualityChange({data:'hd720'});
    }
    // YouTube can return an empty track list even with automatic captions.
    getOption() { return []; }
    loadModule() { this.captions = true; }
    unloadModule() { this.captions = false; }
  };
}

async function test(browser) {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/') return route.fulfill({contentType:'text/html', body:
      '<style>body,dialog,iframe{display:block;margin:0;padding:0;border:none;width:100vw;height:100vh}</style>' +
      '<dialog id="repo-reparty" open><iframe allow="fullscreen" src="/reparty/?embedded=1"></iframe></dialog>'});
    if (url.pathname === '/vendor/supabase.js') return route.fulfill({contentType:'text/javascript',
      body:'(' + fixture.toString() + ')();(' + provider.toString() + ')();'});
    if (url.pathname === '/api/reparty-profiles') return route.fulfill({json:{profiles:[]}});
    const file = url.pathname === '/reparty/' ? '/reparty/index.html' : url.pathname;
    for (const dir of [path.join(build, 'optimized'), live]) {
      const source = path.join(dir, file);
      if (fs.existsSync(source) && fs.statSync(source).isFile()) return route.fulfill({path:source});
    }
    return route.abort();
  });
  await page.goto(origin);
  const room = page.frames()[1];
  const cc = room.locator('#studioCaptions'), quality = room.locator('#studioQuality');
  const menu = room.locator('#studioQualityOptions');
  await room.waitForFunction(() => window.provider?.captions === false);
  assert.equal(await cc.getAttribute('aria-pressed'), 'false');
  await cc.click();
  assert(await room.evaluate(() => provider.captions));
  await room.evaluate(() => testRoom.update(s => {
    s.room.playback.video_id = s.room.playlists[0].items[0].video_id = 'babcdefghij';
  }));
  await room.waitForFunction(() => provider.id === 'babcdefghij');
  assert(await room.evaluate(() => provider.captions));
  await page.keyboard.press('v');
  assert.equal(await room.evaluate(() => provider.captions), false);

  const player = room.locator('#youtubePlayer'), frame = await player.elementHandle();
  for (const [mode, expected] of [['higher',1920],['saver',640],['auto',1280]]) {
    await quality.click();
    assert.equal(await menu.locator('output').textContent(), '720p');
    await menu.locator('[data-mode=' + mode + ']').click();
    assert.equal(await player.evaluate(e => e.clientWidth), expected);
    assert.equal(Math.round((await player.boundingBox()).width), 1280);
    assert(await frame.evaluate(e => e.isConnected));
  }
  assert.deepEqual(await room.evaluate(() => [testRoom.counts.plays, testRoom.counts.jumps, provider.captions]), [2,0,false]);
  await room.locator('#fullscreen').click();
  await room.waitForSelector('html.video-fullscreen');
  await quality.click();
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert(await room.locator('html.video-fullscreen').count());
  await page.keyboard.press('Escape');
  await room.waitForSelector('html:not(.video-fullscreen)');
  for (const [width, height] of [[320,568],[568,320],[390,844],[1024,768]]) {
    await page.setViewportSize({width,height});
    await quality.click();
    for (const target of [menu, quality, cc, room.locator('#fullscreen')]) {
      const box = await target.boundingBox();
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1);
    }
    await page.keyboard.press('Escape');
  }
  await room.evaluate(() => testRoom.update(s => s.room.playback.video_id = 'vdo:fixture'));
  await cc.waitFor({state:'hidden'});
  assert(await quality.isHidden());
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch(process.platform === 'win32' ? {channel:'msedge'} : {});
  try { await test(browser); console.log('Reparty viewer controls passed'); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
