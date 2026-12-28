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
      this.host = options.host;
      this.interruptions = 0;
      const frame = document.createElement('iframe');
      frame.id = id;
      // Only the provider owns these controls. Exercise real pointer hit tests
      // inside the iframe and report changes via its existing event channel.
      if (options.playerVars.controls === 1) frame.srcdoc =
        '<button style="position:absolute;top:4px;right:4px" onclick="this.nextElementSibling.hidden=false">Playback Settings</button>' +
        '<div id="options" hidden><button onclick="parent.provider.report(\'medium\')">360p</button>' +
        '<button onclick="parent.provider.report(\'hd1080\')">1080p</button></div>';
      document.getElementById(id).replaceWith(frame);
      window.provider = this;
    }
    report(data) { this.events.onPlaybackQualityChange({data}); }
    pauseVideo() { this.interruptions++; super.pauseVideo(); }
    stopVideo() { this.interruptions++; super.stopVideo(); }
    loadVideoById(opts) {
      super.loadVideoById(opts);
      this.captions = true;
      this.events.onApiChange();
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
  const native = room.frameLocator('#youtubePlayer');
  const settings = native.getByRole('button', {name:'Playback Settings'});
  assert.equal(await room.evaluate(() => provider.host), 'https://www.youtube-nocookie.com');
  assert.equal(await room.evaluate(() => testRoom.playerVars.controls), 1);
  assert(await room.locator('#screenShield').isHidden());
  assert.equal(await quality.textContent(), '720p');
  const before = await player.boundingBox();
  const gear = await settings.elementHandle();
  const interruptions = await room.evaluate(() => provider.interruptions);
  await quality.click();
  assert.equal(await quality.getAttribute('aria-expanded'), 'true');
  assert.match(await menu.innerText(), /Settings.*Quality/);
  assert.match(await menu.innerText(), /on this device/);
  assert((await menu.boundingBox()).y >= before.y + before.height - 1);
  await settings.click();
  for (const label of ['360p','1080p']) {
    await native.getByRole('button', {name:label}).click();
    assert.equal(await menu.locator('output').textContent(), label);
    assert.equal(await quality.textContent(), label);
    assert.deepEqual(await player.boundingBox(), before);
    assert(await frame.evaluate(e => e.isConnected));
    assert(await gear.evaluate(e => e.isConnected), 'The provider did not reload');
  }
  await menu.getByRole('button', {name:'Close quality help'}).click();
  assert.equal(await quality.getAttribute('aria-expanded'), 'false');
  assert(await quality.evaluate(button => button === document.activeElement));
  await page.keyboard.press('q');
  await menu.waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert.equal(await room.evaluate(() => provider.interruptions), interruptions);
  assert.deepEqual(await room.evaluate(() => [testRoom.counts.plays, testRoom.counts.jumps,
    provider.captions, testRoom.snapshot.room.revision, provider.playing]), [2,0,false,2,true]);
  const full = room.locator('#fullscreen');
  await full.click();
  await room.waitForSelector('html.video-fullscreen');
  assert(await full.isHidden());
  assert(await settings.isVisible());
  assert(await menu.isHidden());
  await page.keyboard.press('Escape');
  await room.waitForSelector('html:not(.video-fullscreen)');
  for (const [width, height] of [[320,568],[360,740],[568,320],[390,844],[768,1024],[1024,768],[1920,1080]]) {
    await page.setViewportSize({width,height});
    const bounds = async target => {
      const box = await target.boundingBox();
      assert(box, 'The control should be visible at ' + width);
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1);
      return box;
    };
    for (const target of [quality, cc, full, settings]) await bounds(target);
    assert(await full.evaluate(button => {
      const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.top + 1));
    }), 'The seek bar must not intercept Fullscreen at ' + width);
    const area = await bounds(player);
    assert(area.width >= 200 && area.height >= 200);
    await quality.click();
    assert((await bounds(menu)).y >= area.y + area.height - 1);
    assert(await menu.evaluate(tip => tip.scrollHeight <= tip.clientHeight && tip.scrollWidth <= tip.clientWidth));
    assert(await frame.evaluate(e => e.isConnected));
    await menu.locator('button').click();
  }
  await room.evaluate(() => testRoom.update(s => s.room.playback.video_id = 'vdo:fixture'));
  await cc.waitFor({state:'hidden'});
  assert(await quality.isHidden());
  assert.equal(await room.locator('.app').evaluate(el => el.style.getPropertyValue('--room-poster')), '');
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch(process.platform === 'win32' ? {channel:'msedge'} : {});
  try { await test(browser); console.log('Reparty viewer controls passed'); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
