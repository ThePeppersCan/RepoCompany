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
  testRoom.players = [];
  testRoom.actions = [];
  const createClient = supabase.createClient;
  supabase.createClient = (...args) => {
    const client = createClient(...args);
    const rpc = client.rpc;
    client.rpc = (name, params) => {
      if (params?.p_action) testRoom.actions.push(params.p_action);
      return rpc(name, params);
    };
    return client;
  };
  YT.Player = class extends YT.Player {
    constructor(id, options) {
      const events = Object.fromEntries(Object.entries(options.events).map(([name, handler]) =>
        [name, event => handler({target:this, ...event})]));
      super(id, {...options, events});
      this.host = options.host;
      this.controls = options.playerVars.controls;
      this.destroyed = false;
      this.position = 0;
      const frame = document.createElement('iframe');
      frame.id = id;
      // Only the provider owns these controls. Exercise real pointer hit tests
      // inside the iframe and report changes via its existing event channel.
      if (options.playerVars.controls === 1) frame.srcdoc =
        '<button style="position:absolute;top:4px;right:4px" onclick="this.nextElementSibling.hidden=false">Playback Settings</button>' +
        '<div id="options" hidden><button onclick="parent.provider.report(\'medium\')">360p</button>' +
        '<button onclick="parent.provider.report(\'hd1080\')">1080p</button></div>';
      document.getElementById(id).replaceWith(frame);
      this.frame = frame;
      testRoom.players.push(this);
      window.provider = this;
    }
    getIframe() { return this.frame; }
    destroy() {
      if (this.destroyed) throw Error('Player destroyed twice');
      this.destroyed = true;
      this.frame.remove();
    }
    report(data) {
      testRoom.quality = data;
      this.events.onPlaybackQualityChange({data});
    }
    setVolume(volume) { this.volume = volume; }
    mute() { this.muted = true; }
    unMute() { this.muted = false; }
    getVolume() { return this.volume; }
    isMuted() { return !!this.muted; }
    getCurrentTime() { return this.position + super.getCurrentTime(); }
    loadVideoById(opts) {
      this.position = opts.startSeconds;
      this.start = performance.now();
      super.loadVideoById(opts);
      if (testRoom.quality) this.report(testRoom.quality);
      this.captions = true;
      this.events.onApiChange();
    }
    cueVideoById(opts) {
      this.position = opts.startSeconds;
      super.cueVideoById(opts);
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
  const errors = [], searches = [];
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
    if (url.pathname === '/api/reparty-video') return route.fulfill({json:{title:'Another video'}});
    if (url.pathname === '/reparty/search') {
      if (!route.request().headers().authorization) return route.fulfill({status:401,json:{}});
      if (!url.searchParams.has('q')) return route.fulfill({json:{enabled:true}});
      searches.push(url.searchParams.get('q'));
      const items = Array.from({length:15}, (_, i) => ({
        id:'film'+String(i).padStart(7,'0'), channel:'River trips', duration:2705,
        title:'From the mountains to the coast along the river – Part '+(i+1)
      }));
      return route.fulfill({json:{items}});
    }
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
  const player = room.locator('#screen > iframe#youtubePlayer');
  const transport = room.locator('#television .playback-controls');
  const header = room.locator('.ws-room-bar');
  async function checkOverlay(width, height) {
    const area = {x:0,y:0,width,height};
    assert.deepEqual(await player.boundingBox(),area,'Controls must not reserve space above or below the picture');
    for (const row of [header, transport]) {
      const rect = await row.boundingBox();
      assert(rect && rect.y >= 0 && rect.y + rect.height <= height + 1);
      assert.equal(await row.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    }
    return area;
  }
  async function checkQualityHelp(area) {
    const box = await menu.boundingBox();
    assert(await header.isHidden());
    assert(box.y + box.height <= area.height - 48,'Help overlaps native transport');
    assert.deepEqual(await player.boundingBox(),area,'Settings changed the picture dimensions');
  }
  const native = room.frameLocator('#youtubePlayer');
  const settings = native.getByRole('button', {name:'Playback Settings'});
  await room.waitForFunction(() => window.provider?.captions === false);
  const original = await player.elementHandle();
  assert.equal(await room.evaluate(() => provider.controls), 0);
  assert(await settings.isHidden());
  assert(await transport.isVisible());
  assert.equal(await cc.getAttribute('aria-pressed'), 'false');
  await cc.click();
  assert(await room.evaluate(() => provider.captions));
  await room.evaluate(() => testRoom.update(s => {
    s.room.playback.video_id = s.room.playlists[0].items[0].video_id = 'babcdefghij';
    Object.assign(s.room.playback, {position:42, updated_at:new Date().toISOString()});
  }));
  await room.waitForFunction(() => provider.id === 'babcdefghij');
  assert(await original.evaluate(frame => frame.isConnected), 'A queue change should reuse the player');
  assert(await room.evaluate(() => provider.captions));
  await page.keyboard.press('v');
  assert.equal(await room.evaluate(() => provider.captions), false);
  await page.keyboard.press('v');
  await room.evaluate(async () => {
    await repoRepartyPlayer.control('volume', 31);
    await repoRepartyPlayer.control('mute');
    testRoom.actions.length = 0;
  });

  async function checkMode(active, playing = true) {
    await room.waitForFunction(({active, playing}) =>
      provider.controls === Number(active) && provider.id === 'babcdefghij' && provider.playing === playing,
    {active, playing});
    await menu.waitFor({state:active ? 'visible' : 'hidden'});
    assert.equal(await quality.getAttribute('aria-expanded'), String(active));
    assert.equal(await transport.evaluate(el => getComputedStyle(el).visibility), active ? 'hidden' : 'visible');
    await settings.waitFor({state:active ? 'visible' : 'hidden'});
    assert.equal(await player.count(), 1);
    assert.equal(await room.locator('#youtubePlayer').count(), 1);
    assert.deepEqual(await room.evaluate(() => [
      provider.host, provider.volume, provider.muted, provider.captions,
      provider.position >= 42, testRoom.snapshot.room.revision,
      testRoom.players.every(p => p === provider ? !p.destroyed && p.frame.isConnected :
        p.destroyed && !p.frame.isConnected)
    ]), ['https://www.youtube-nocookie.com',31,true,true,true,2,true]);
    assert.equal(await cc.getAttribute('aria-pressed'), 'true');
  }

  await checkMode(false);
  assert.equal(await quality.textContent(), '720p');
  const before = await checkOverlay(1280,720);
  // Simulate the room going idle and bring each row back from the edge.
  // Capture intermediate size changes as well as the final rectangle.
  await player.evaluate(el=>{
    const observer = new ResizeObserver(rows=>testRoom.sizes.push(rows[0].contentRect.height));
    testRoom.sizes = [];
    observer.observe(el);
  });
  for (const y of [2,718]) {
    await page.mouse.move(640,360);
    await room.evaluate(()=>document.documentElement.classList.add('studio-idle'));
    await room.waitForFunction(()=>getComputedStyle(document.querySelector('.playback-controls')).opacity==='0');
    assert.deepEqual(await player.boundingBox(),before);
    await page.mouse.move(640,y);
    await room.waitForFunction(()=>getComputedStyle(document.querySelector('.playback-controls')).opacity==='1');
    await checkOverlay(1280,720);
  }
  assert.deepEqual(await room.evaluate(()=>[...new Set(testRoom.sizes)]),[720]);
  await quality.click();
  await checkMode(true);
  assert.equal(await original.evaluate(frame => frame.isConnected), false);
  assert(await room.locator('#screenShield').isHidden());
  const frame = await player.elementHandle();
  assert.match(await menu.innerText(), /Settings.*Quality/);
  assert.match(await menu.innerText(), /on this device/);
  await checkQualityHelp(before);
  await settings.click();
  for (const label of ['360p','1080p']) {
    await native.getByRole('button', {name:label}).click();
    assert.equal(await menu.locator('output').textContent(), label);
    assert.equal(await quality.textContent(), label);
    assert.deepEqual(await player.boundingBox(), before);
    assert(await frame.evaluate(e => e.isConnected), 'A native quality selection must not remount the embed');
  }
  await menu.locator('button').click();
  await checkMode(false);
  assert.deepEqual(await player.boundingBox(), before);
  assert(await quality.evaluate(button => button === document.activeElement));
  assert.equal(await quality.textContent(), '1080p');
  // An old iframe can finish sending events after its replacement is ready.
  // Neither the room queue nor the new player's local UI should change.
  await room.evaluate(() => {
    const old = testRoom.players[1].events;
    old.onPlaybackQualityChange({data:'tiny'});
    old.onStateChange({data:0});
    old.onAutoplayBlocked();
    old.onError({data:100});
  });
  assert.equal(await quality.textContent(), '1080p');
  assert(await room.locator('#enablePlayback').isHidden());
  assert(await room.locator('#toast').isHidden());
  await room.evaluate(() => repoRepartyPlayer.control('pause'));
  await page.keyboard.press('q');
  await checkMode(true, false);
  await page.keyboard.press('Escape');
  await checkMode(false, false);
  assert.deepEqual(await room.evaluate(() => testRoom.players.map(p => p.controls)), [0,1,0,1,0]);
  assert.equal(await room.evaluate(() => repoRepartyPlayer.getState().paused), true);
  await room.evaluate(() => repoRepartyPlayer.control('pause'));
  await room.waitForFunction(() => provider.playing);
  assert.deepEqual(await room.evaluate(() => testRoom.actions.filter(action =>
    ['playback','next','skip_unavailable'].includes(action))), []);
  const full = room.locator('#fullscreen');
  await full.click();
  await room.waitForSelector('html.video-fullscreen');
  assert(await player.isVisible());
  assert(await menu.isHidden());
  await page.keyboard.press('Escape');
  await room.waitForSelector('html:not(.video-fullscreen)');
  for (const [width, height] of [[320,568],[360,740],[568,320],[390,844],[768,1024],[1024,768],[1920,1080]]) {
    await page.setViewportSize({width,height});
    await quality.hover();
    await room.waitForFunction(() => !document.querySelector('.watch-column').getAnimations().length);
    const bounds = async target => {
      const box = await target.boundingBox();
      assert(box, 'The control should be visible at ' + width);
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1);
      return box;
    };
    for (const target of [quality, cc, full]) await bounds(target);
    assert(await full.evaluate(button => {
      const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x + r.width / 2, r.top + 1));
    }), 'The seek bar must not intercept Fullscreen at ' + width);
    const area = await checkOverlay(width,height);
    assert(area.width >= 200 && area.height >= 200);
    await quality.click();
    await checkMode(true);
    await bounds(settings);
    await bounds(menu);
    await checkQualityHelp(area);
    assert(await menu.evaluate(tip => tip.scrollHeight <= tip.clientHeight && tip.scrollWidth <= tip.clientWidth));
    assert.deepEqual(await player.boundingBox(), area);
    await menu.locator('button').click();
    await checkMode(false);
  }
  const retained = await player.elementHandle();
  for (const width of [320,1280]) {
    await page.setViewportSize({width,height:700});
    await room.locator('#studioPlaylist').click();
    const add = room.locator('#focusAdd'), url = room.locator('#videoUrl');
    const firstRow = room.locator('#queue .queue-item').first();
    await add.hover();
    const position = await firstRow.boundingBox();
    await add.click();
    assert(await url.evaluate(el => document.activeElement === el));
    assert(await add.isHidden());
    assert.deepEqual(await firstRow.boundingBox(), position, 'Link entry moved the playlist');
    await url.fill('https://youtu.be/abcdefghijk');
    await page.keyboard.press('Escape');
    assert(await url.isHidden());
    assert(await add.evaluate(el => el === document.activeElement));
    await add.click();
    assert.equal(await url.inputValue(),'https://youtu.be/abcdefghijk');
    if (width===320) await room.locator('#addButton').click();
    else await url.press('Enter');
    await add.waitFor({state:'visible'});
    assert.equal(await url.inputValue(),'');
    assert(await room.locator('#playlistPanel').evaluate(p => p.scrollWidth <= p.clientWidth));
    await room.locator('#studioClose').click();
    await room.locator('#chatTab').click();
    assert(await room.locator('#chatPanel').evaluate(p => p.scrollWidth <= p.clientWidth));
    await room.locator('#closeChat').click();
    assert(await retained.evaluate(el => el.isConnected), 'Opening a drawer replaced the video');
  }
  assert.equal(await room.evaluate(() => testRoom.actions.filter(a=>a==='add').length),2);
  assert.deepEqual(searches, [], 'Pasted links should never consume YouTube search quota');
  await room.locator('#studioPlaylist').click();
  await room.locator('#focusAdd').click();
  const query = room.locator('#videoUrl'), matches = room.locator('#videoMatches .video-match');
  await query.fill('documentary');
  assert.deepEqual(searches, []);
  await query.press('Enter');
  await matches.first().waitFor();
  assert.equal(await matches.count(), 15);
  assert.deepEqual(searches, ['documentary']);
  await query.press('ArrowDown');
  assert(await matches.first().evaluate(el => el === document.activeElement));
  await page.keyboard.press('Escape');
  await room.locator('#videoMatches').waitFor({state:'hidden'});
  assert(await query.evaluate(el => el === document.activeElement && el.selectionEnd === el.value.length));
  await query.fill('river trip');
  await room.locator('#addButton').click();
  await matches.nth(2).click();
  await room.locator('#focusAdd').waitFor();
  assert.equal(await query.inputValue(), '');
  assert.deepEqual(searches, ['documentary', 'river trip']);
  assert.equal(await room.evaluate(() => testRoom.actions.filter(a=>a==='add').length),3);
  assert(await retained.evaluate(el => el.isConnected), 'Searching should preserve the player');
  await room.locator('#studioClose').click();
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
