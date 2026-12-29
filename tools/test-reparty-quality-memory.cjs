'use strict';
// Opt-in live YouTube check. Run with a release containing optimized/ and live/.
// node tools/test-reparty-quality-memory.cjs <release-folder> <1080|360>
// Optional REPARTY_SCREENSHOT_DIR saves the hover, settings and restored views.
// YouTube can adapt even after a manual selection. A preference mismatch can
// reflect network or provider behavior. The readouts must match decoded video.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const origin = 'http://localhost:8736';
const firstLesson = 'kvU9sOzT2mk';
const startSeconds = Number(process.env.REPARTY_START_SECONDS || 15);
const shell = `<!doctype html><html data-repo-titlebar-navigation="true">
  <style>body,dialog,iframe{display:block;border:none;margin:0;padding:0;width:100vw;height:100vh;max-height:none;max-width:none}</style>
  <dialog open id="repo-reparty">
    <nav hidden class="repo-section-nav"><button data-nav="collection"></button></nav>
    <iframe allow="autoplay; fullscreen" src="/reparty/?embedded=1"></iframe>
  </dialog>`;

// Runs in the room after the shared fixture. Retain the fake user, database
// and room, but let the production module load the actual YouTube iframe API.
function useRealEmbed(videoId, startAt) {
  delete window.YT;
  localStorage.setItem('repo-reparty-audio', JSON.stringify({muted:true}));
  const {room} = testRoom.snapshot;
  room.playlists[0].items[0].video_id = room.playback.video_id = videoId;
  room.playback.position = startAt;
  testRoom.actions = [];
  const create = supabase.createClient;
  supabase.createClient = (...args) => {
    const client = create(...args);
    const rpc = client.rpc.bind(client);
    client.rpc = (name, params) => {
      testRoom.actions.push(params?.p_action || name);
      return rpc(name, params);
    };
    return client;
  };
}

async function isolateRoom(context, roots) {
  const {fixture} = require('./test-reparty-low-power.cjs');
  const stub = '(' + fixture + ')();(' + useRealEmbed + ')(' + JSON.stringify(firstLesson) + ',' + JSON.stringify(startSeconds) + ');';
  const hosts = new Set(['www.youtube.com','www.youtube-nocookie.com','www.gstatic.com','fonts.gstatic.com']);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      const allowed = hosts.has(url.hostname) || url.hostname.endsWith('.googlevideo.com') ||
        url.hostname.endsWith('.ytimg.com');
      return allowed && url.protocol === 'https:' ? route.continue() : route.abort();
    }
    if (url.pathname === '/') return route.fulfill({contentType:'text/html', body:shell});
    if (url.pathname === '/vendor/supabase.js') return route.fulfill({contentType:'text/javascript', body:stub});
    if (url.pathname === '/api/reparty-profiles') return route.fulfill({json:{profiles:[]}});
    const name = url.pathname === '/reparty/' ? '/reparty/index.html' : url.pathname;
    for (const root of roots) {
      const file = path.join(root, name);
      if (fs.statSync(file, {throwIfNoEntry:false})?.isFile()) return route.fulfill({path:file});
    }
    return route.abort();
  });
}

async function test(context, choice) {
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [], navigations = [], mismatches = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.isNavigationRequest() && request.url().startsWith('https://www.youtube-nocookie.com/embed/')) {
      navigations.push(new URL(request.url()).pathname);
    }
  });
  await page.goto(origin);
  const room = page.frames().find(frame => frame.url().startsWith(origin + '/reparty/'));
  const badge = room.locator('#studioQuality');
  const help = room.locator('#studioQualityOptions');
  const embeds = room.locator('iframe#youtubePlayer');
  const screenshotDir = process.env.REPARTY_SCREENSHOT_DIR;
  let iframe, youtube, video;

  async function capture(name) {
    if (!screenshotDir) return;
    await page.screenshot({path:path.resolve(screenshotDir, choice + 'p-' + name + '.png')});
  }

  async function position() {
    return {seconds:await video.evaluate(v => v.currentTime), at:Date.now()};
  }

  async function watchPlayer(label, native, before) {
    if (iframe) await room.waitForFunction(previous => !previous.isConnected, iframe);
    iframe = await embeds.elementHandle({timeout:15000});
    youtube = await iframe.contentFrame();
    video = youtube.locator('video').first();
    await youtube.waitForFunction(() => {
      const v = document.querySelector('video');
      return v?.videoHeight > 0 && v.readyState >= 3 && v.currentTime > 0.4 && !v.paused;
    }, null, {timeout:20000});
    assert.equal(await embeds.count(), 1);
    assert(await video.evaluate(v => v.muted), label + ' should retain mute');
    const now = await position();
    console.log(label, 'playback position', now.seconds.toFixed(2));
    assert(now.seconds >= startSeconds - 1, label + ' should start at the room position, not at zero');
    if (before) {
      const elapsed = (now.at - before.at) / 1000;
      assert(now.seconds >= before.seconds - 1 && now.seconds <= before.seconds + elapsed + 3,
        label + ' unexpectedly jumped from ' + before.seconds + ' to ' + now.seconds);
    }
    // Hover the actual picture and check which timeline the viewer sees.
    const box = await iframe.boundingBox();
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.45, {steps:5});
    await page.waitForTimeout(350);
    const gear = youtube.getByRole('button', {name:/settings/i}).first();
    if (native) {
      await gear.waitFor();
      assert(await room.locator('#togglePlay').isHidden(), 'Hide duplicate room controls in settings');
    } else {
      assert(await gear.isHidden(), 'Native settings should be absent on hover');
      assert.equal(await youtube.getByRole('slider', {name:/seek|progress/i}).count(), 0);
      assert.equal(await room.locator('.playback-controls:visible').count(), 1);
      assert(await room.locator('#togglePlay').evaluate(el =>
        el.checkVisibility({opacityProperty:true,visibilityProperty:true})), 'Room controls should appear on hover');
      assert(await help.isHidden());
    }
    await capture(label);
  }

  async function check(label, expected) {
    // Give adaptive playback time to settle before comparing the preference.
    await youtube.waitForFunction(height => {
      const v = document.querySelector('video');
      return v?.videoHeight === height && !v.paused;
    }, expected, {timeout:9000}).catch(error => {
      if (error.name !== 'TimeoutError') throw error;
    });
    const decoded = await video.evaluate(v => ({height:v.videoHeight, muted:v.muted, paused:v.paused}));
    assert(decoded.height && decoded.muted && !decoded.paused, label + ' should be playing muted');
    if (decoded.height !== expected) mismatches.push({label, expected, actual:decoded.height});
    const resolution = decoded.height + 'p';
    console.log(label, 'decoded', resolution, 'expected', expected + 'p');
    await room.waitForFunction(value => document.getElementById('studioQuality').textContent === value, resolution);
    assert.equal(await help.locator('output').textContent(), resolution);
    assert(await iframe.evaluate(el => el.isConnected), label + ' should keep the current embed connected');
  }

  async function next(label, id, expected, cue = false) {
    // These four clips have distinct durations. Wait for the actual new clip,
    // even when both resolutions and both labels are identical.
    const previous = await video.evaluate(v => Math.round(v.duration));
    await room.evaluate(({id, cue}) => testRoom.update(({room}) => {
      room.playlists[0].items[0].video_id = id;
      Object.assign(room.playback, {video_id:id, position:0, updated_at:new Date().toISOString(), playing:!cue});
    }), {id, cue});
    if (cue) {
      await page.waitForTimeout(2300);
      await room.evaluate(() => testRoom.update(({room}) =>
        Object.assign(room.playback, {playing:true, updated_at:new Date().toISOString()})));
    }
    await youtube.waitForFunction(seconds => {
      const v = document.querySelector('video');
      return v && Number.isFinite(v.duration) && Math.round(v.duration) !== seconds &&
        v.currentTime > 1 && v.videoHeight > 0 && !v.paused;
    }, previous, {timeout:20000});
    await check(label, expected);
  }

  await watchPlayer('hover', false);
  const opening = await position();
  await badge.click();
  await help.waitFor();
  await watchPlayer('settings', true, opening);
  await youtube.getByRole('button', {name:/settings/i}).first().click();
  await youtube.getByText(/^Quality$/).first().click();
  await youtube.getByText(choice + 'p', {exact:true}).first().click();
  await check('Manual selection', choice);
  assert.equal(await video.evaluate(v => v.videoHeight), choice, 'Wait for the chosen stream before closing');
  const closing = await position();
  await help.getByRole('button', {name:'Close quality help'}).click();
  await watchPlayer('restored', false, closing);
  await check('After Done', choice);
  await next('Second math lesson', 'MHeirBPOI6w', choice);
  await next('Zoo clip limited to 240p', 'jNQXAC9IVRw', 240);
  await next('First lesson cued and resumed', firstLesson, choice, true);
  await next('4K forest ambience', 'ktPGubdU1TE', choice);
  assert.equal(navigations.length, 3, 'Only opening and closing quality settings should replace the player');
  assert.deepEqual(errors, []);
  assert.equal(await room.evaluate(() => testRoom.snapshot.room.revision), 6);
  const passive = ['profile','list','snapshot','default','join','reparty_watch_tick'];
  assert.deepEqual(await room.evaluate(allowed => testRoom.actions.filter(a => !allowed.includes(a)), passive), []);
  assert.deepEqual(mismatches, [], 'YouTube adapted away from the preference. Check viewing conditions and rerun.');
}

async function main([release, quality, ...extra]) {
  if (!release || !['1080','360'].includes(quality) || extra.length) {
    throw new Error('Usage: node tools/test-reparty-quality-memory.cjs <release-folder> <1080|360>');
  }
  const roots = ['optimized','live'].map(name => path.resolve(release, name));
  assert(fs.existsSync(path.join(roots[0], 'reparty/index.html')) &&
    fs.statSync(roots[1], {throwIfNoEntry:false})?.isDirectory(), 'Expected optimized/reparty/index.html and live/');
  const {chromium} = require('playwright');
  const options = process.platform === 'win32' ? {channel:'msedge'} : {};
  const browser = await chromium.launch({...options, headless:true, args:['--mute-audio']});
  try {
    const context = await browser.newContext({viewport:{width:1280,height:720}, locale:'en-US', serviceWorkers:'block'});
    await isolateRoom(context, roots);
    await test(context, Number(quality));
    console.log('Reparty quality memory passed');
  } finally {
    await browser.close();
  }
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
