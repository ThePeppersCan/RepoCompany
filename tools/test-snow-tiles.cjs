'use strict';
// node tools/test-snow-tiles.cjs — local browser fixture with no live requests.
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const generate = require('../workers/portal-performance/snow-tiles.cjs');

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const source = name => fs.readFileSync(path.join(__dirname, '../workers/portal-performance', name), 'utf8');
function build() {
  const files = new Map();
  const tiles = generate({hash, write: (name, bytes) => files.set(name, bytes)});
  return {files, tiles};
}

test('both snow layers have stable names, dimensions and density', () => {
  const {tiles, files} = build();
  assert.deepEqual(build(), {tiles, files});
  assert.deepEqual(tiles.map(t => [t.width, t.height]), [[1360,496], [1496,648]]);
  assert.equal(files.size, 2);
  for (const [index, tile] of tiles.entries()) {
    const svg = files.get('portal/shelf' + tile.url);
    assert.equal(tile.url, '/rc041-' + hash(svg).slice(0,16) + '-shelf-snow-' + ['far','near'][index] + '.svg');
    assert.equal((svg.match(/<circle /g) || []).length, index ? 38 : 95);
    assert.equal((svg.match(/<use /g) || []).length, index ? 8 : 0);
    assert.ok(Buffer.byteLength(svg) < 8192);
  }
});

test('Edge defers snow requests until visible, decodes both images and never encodes a canvas', async t => {
  const {tiles, files} = build();
  const script = source('winter.js').replace('/* snow-tiles */ []', JSON.stringify(tiles));
  const html = '<!doctype html><html data-repo-auth="pending"><style>' + source('winter.css') +
    '</style><body><main id="dashboard" class="home-mode"><div id="atmosphere"></div>' +
    '<div class="repo-header-controls"><button data-audio></button></div></main><dialog></dialog>' +
    '<script>' + script + '</script></body></html>';
  const browser = await chromium.launch({channel:'msedge', headless:true, args:['--disable-background-networking']});
  t.after(() => browser.close());
  const page = await browser.newPage({reducedMotion:'no-preference'});
  page.setDefaultTimeout(8000);
  const requests = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const {pathname} = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({contentType:'text/html', body:html});
    const bytes = files.get('portal/shelf' + pathname);
    if (!bytes) return route.abort();
    requests.push(pathname);
    return route.fulfill({contentType:'image/svg+xml', body:bytes});
  });
  await page.addInitScript(() => {
    window.encodes = 0;
    HTMLCanvasElement.prototype.toDataURL = HTMLCanvasElement.prototype.toBlob = () => {
      window.encodes++;
      throw Error('Unexpected canvas encoding');
    };
  });
  await page.clock.setFixedTime(new Date(2026,11,24,12));
  await page.goto('https://portal.test/');
  assert.equal(await page.evaluate(() => repoWinter.theme), 'christmas');
  assert.deepEqual(requests, []);
  const snow = page.locator('#studio-snow');
  assert.equal(await snow.locator('div').count(), 0);
  await page.evaluate(() => { document.documentElement.dataset.repoAuth = 'ready'; });
  await page.waitForFunction(() => document.querySelectorAll('#studio-snow>div').length === 2);
  const layers = await snow.locator('div').evaluateAll(nodes => nodes.map(node => {
    const style = getComputedStyle(node);
    return [style.backgroundSize, style.getPropertyValue('--fall'), style.animationDuration];
  }));
  assert.deepEqual(layers, [['1360px 496px', '496px', '36s'], ['1496px 648px', '648px', '20s']]);
  await page.waitForLoadState('networkidle');
  assert.deepEqual(requests.sort(), tiles.map(t => t.url).sort());
  // Decode and sample the CSS images separately to detect a blank or malformed SVG.
  for (const {url, width, height} of tiles) {
    const decoded = await page.evaluate(async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let lit = 0;
      for (let i=3; i<pixels.length; i+=4) if (pixels[i] > 24) lit++;
      return {width:canvas.width, height:canvas.height, lit};
    }, url);
    assert.deepEqual([decoded.width, decoded.height], [width, height]);
    assert.ok(decoded.lit > 100 && decoded.lit < 10000, 'visible flakes on a transparent background');
  }
  await page.evaluate(() => document.querySelector('dialog').showModal());
  await snow.waitFor({state:'hidden'});
  await page.evaluate(() => document.querySelector('dialog').close());
  await snow.waitFor({state:'visible'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(() => !document.querySelector('#studio-snow').getAnimations({subtree:true}).length);
  await page.locator('#studio-snow-toggle').click();
  await snow.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => window.encodes), 0);
  await page.reload();
  assert.equal(await page.evaluate(() => repoWinter.theme), 'standard');
  await page.evaluate(() => { document.documentElement.dataset.repoAuth = 'ready'; });
  assert.equal(await snow.locator('div').count(), 0);
  assert.equal(await page.evaluate(() => window.encodes), 0);
  assert.deepEqual(errors, []);
});
