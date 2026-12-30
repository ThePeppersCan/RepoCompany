'use strict';
// node reparty/tests/queue-filter.cjs [path/to/pre-change-studio-app.js]
// Exercise the actual queue renderers in isolation. No account or media requests.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const transform = require('../tools/queue-filter.cjs');
const read = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const local = name => read(path.join(__dirname, '..', name));

function renderer(studio) {
  const app = studio ? transform(read(studio)) : local('app.js');
  function part(from, to) {
    const start = app.indexOf(from), end = app.indexOf(to, start);
    assert(start >= 0 && end > start, 'Missing queue fixture section ' + from);
    return app.slice(start, end);
  }
  return [
    'const $ = id => document.getElementById(id), isSuno = () => false, isVdo = () => false;',
    'let user = {}, selectedPlaylist = "p", queueSignature = "", room;',
    'function setChat() {} function showTab() {}',
    studio ? '' : local('queue-filter.mjs').replace('export function', 'function'),
    part('let queueFilter =', 'const UNPLAYABLE'),
    part('function node(tag', 'function notify('),
    part(studio ? 'function roomTracks()' : 'function playlist()', 'async function mutate('),
    part('function queueRow(el)', 'function renderMembers('),
    part("$('queueSearch').addEventListener('input',", "$('repeatMode').onclick"),
    'window.updateQueue = next => { room = next; renderPlaylists(); };'
  ].join('\n');
}

async function exercise(browser, studio) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => route.abort());
  await page.setContent(`<!doctype html><style>${local('workspace.css')}
    #queue { overflow:auto; height:140px } #queue li { min-height:45px }
    [hidden] { display:none!important }
    </style><select id="playlistSelect"></select><span id="queueCountSplit"></span>
    <button id="builtinPlaylist"></button><input id="queueSearch"><button id="jumpNow"></button>
    <span id="queueCount"></span><ol id="queue"></ol>
    <dialog id="trackOptions"><h2 id="trackOptionsTitle"></h2><div id="trackActions"></div></dialog>`);
  await page.addScriptTag({content: renderer(studio)});
  const items = Array.from({length: 40}, (_, i) => ({
    id: String(i), title: 'Track ' + i, added_by: i % 2 ? 'Mia' : 'Sam', video_id: 'abcdefghijk'
  }));
  const set = (tracks, id = '0') => page.evaluate(room => window.updateQueue(room), {
    playlists:[{id:'p', name:'Set', items:tracks}], playback:{item_id:id}, settings:{next_id:'3'}
  });
  const search = page.locator('#queueSearch'), list = page.locator('#queue');
  const shown = list.locator('.queue-item:not([hidden])');
  await set(items);
  const first = await shown.first().elementHandle();
  await list.evaluate(el => { el.scrollTop = 60; });
  await search.fill('tra');
  await search.fill('TrAcK');
  assert.equal(await list.evaluate(el => el.scrollTop), 60);
  assert(await search.evaluate(el => el === document.activeElement));
  await search.fill('  mIA ');
  assert.equal(await shown.count(), 20);
  assert(await first.evaluate(el => el.hidden && el.isConnected));
  await set(items);
  assert(await first.evaluate(el => el.isConnected), 'an unchanged snapshot discarded the row');
  if (studio) {
    await shown.first().locator('.track-options-button').click();
    assert.equal(await page.locator('#trackActions [data-action="up"]').count(), 0);
    await page.locator('#trackOptions').evaluate(d => d.close());
  } else {
    await shown.first().locator('summary').click();
    assert.equal(await shown.first().locator('[data-key="1:up"]').isVisible(), false);
  }
  await search.fill('<b>missing</b>');
  assert.equal(await shown.count(), 0);
  assert.match(await list.locator('.empty-list').innerText(), /<b>missing<\/b>/);
  await search.press('Escape');
  assert.equal(await shown.count(), items.length);
  assert(await first.evaluate(el => el.isConnected && !el.hidden));
  if (studio) {
    await shown.first().locator('.track-options-button').click();
    assert.equal(await page.locator('#trackActions [data-action="up"]').count(), 1);
    await page.locator('#trackOptions').evaluate(d => d.close());
  } else {
    await shown.nth(1).locator('summary').click();
    assert(await shown.nth(1).locator('[data-key="1:up"]').isVisible());
  }
  await search.fill('Sam');
  await set(items, '21');
  assert.equal(await shown.count(), 20);
  await page.locator('#jumpNow').click();
  assert.equal(await search.inputValue(), '');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.key), '21:title');
  await set([]);
  await search.fill('ghost');
  assert.match(await list.innerText(), /Queue is empty/);
  await set([{...items[0], title:'Ghost'}]);
  assert.equal(await shown.count(), 1);
  assert.equal(await shown.locator('.queue-title').innerText(), 'Ghost');
  assert.equal(await first.evaluate(el => el.isConnected), false);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS', studio ? 'Studio' : 'Pages', 'queue search, reuse, menus, focus, scroll and refresh');
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || undefined});
  try {
    await exercise(browser);
    if (process.argv[2]) await exercise(browser, process.argv[2]);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
