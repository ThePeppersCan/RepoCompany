'use strict';
// Opt-in live YouTube check. Run with a release containing optimized/ and live/.
// node tools/test-reparty-quality-memory.cjs <release-folder> <1080|360>
// YouTube can adapt even after a manual selection. A preference mismatch can
// reflect network or provider behavior. The readouts must match decoded video.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const origin = 'http://localhost:8736';
const firstLesson = 'kvU9sOzT2mk';
const shell = `<!doctype html><html data-repo-titlebar-navigation="true">
  <style>body,dialog,iframe{display:block;border:none;margin:0;padding:0;width:100vw;height:100vh;max-height:none;max-width:none}</style>
  <dialog open id="repo-reparty">
    <nav hidden class="repo-section-nav"><button data-nav="collection"></button></nav>
    <iframe allow="autoplay; fullscreen" src="/reparty/?embedded=1"></iframe>
  </dialog>`;

// Runs in the room after the shared fixture. Retain the fake user, database
// and room, but let the production module load the actual YouTube iframe API.
function useRealEmbed(videoId) {
  delete window.YT;
  localStorage.setItem('repo-reparty-audio', JSON.stringify({muted:true}));
  const {room} = testRoom.snapshot;
  room.playlists[0].items[0].video_id = room.playback.video_id = videoId;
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
  const stub = '(' + fixture + ')();(' + useRealEmbed + ')(' + JSON.stringify(firstLesson) + ');';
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
  const iframe = await room.locator('iframe#youtubePlayer').elementHandle({timeout:15000});
  const youtube = await iframe.contentFrame();
  const video = youtube.locator('video').first();
  await youtube.waitForFunction(() => document.querySelector('video')?.currentTime > 1.5, null, {timeout:20000});
  assert(await video.evaluate(v => v.muted));
  await badge.click();
  await help.waitFor();
  await iframe.hover();
  await youtube.getByRole('button', {name:/settings/i}).first().click();
  await youtube.getByText(/^Quality$/).first().click();
  await youtube.getByText(choice + 'p', {exact:true}).first().click();
  await help.getByRole('button', {name:'Close quality help'}).click();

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
    assert(await iframe.evaluate(el => el.isConnected), 'The original embed should stay connected');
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

  await check('Manual selection', choice);
  await next('Second math lesson', 'MHeirBPOI6w', choice);
  await next('Zoo clip limited to 240p', 'jNQXAC9IVRw', 240);
  await next('First lesson cued and resumed', firstLesson, choice, true);
  await next('4K forest ambience', 'ktPGubdU1TE', choice);
  assert.equal(navigations.length, 1);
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
