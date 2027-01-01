'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..'), dist = path.join(root,'dist');

(async () => {
  require('./build-web-login.cjs')(root, dist);
  require('./build-game-loader.cjs')(root, dist);
  const browser = await chromium.launch({channel:'msedge', headless:true});
  try {
    const context = await browser.newContext(), errors = [];
    const requests = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://loader.test') return route.abort();
      const file = url.pathname;
      if (file === '/' || file === '/app/') {
        const game = file === '/' ? '<script src="/repo-game-loader.js"></script>' : '';
        return route.fulfill({contentType:'text/html',body:'<!doctype html><div id="login"></div><div id="game"></div>' + game +
          '<script src="/repo-login-template.js"></script><script>const host=document.getElementById("login");mountRepoLogin(host);const screenEl=host.shadowRoot.querySelector("main");screenEl.hidden=false;screenEl.dataset.current="true";</script>'});
      }
      if (!/^\/(?:repo-(?:login-template|game-loader)\.js|assets\/rc-glass-[a-f0-9]{12}\.web[mp])$/.test(file)) return route.abort();
      requests.push(file);
      return route.fulfill({path:path.join(dist,file.slice(1))});
    });
    const page = await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('https://loader.test/app/');
    assert.equal(await page.locator('#login #sign-in-form').count(),1);
    await page.evaluate(()=>window.repoBrandMotion.setActive(true));
    assert(requests.some(url=>url.endsWith('.webp')), 'The phone uses the root-relative still');
    assert(!requests.some(url=>url.endsWith('.webm')), 'Reduced motion skips video');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto('https://loader.test/');
    assert.equal(await page.evaluate(()=>{
      const login = window.repoBrandMotion;
      const game = window.mountRepoGameLoader(document.getElementById('game'));
      game.setVariant('manager');
      game.setActive(true);
      return game !== login && window.repoBrandMotion === login;
    }),true);
    const source = page.locator('#game .brand-motion[data-game="manager"] video');
    await source.evaluate(video=>video.readyState>=2 || new Promise((resolve,reject)=>{
      video.addEventListener('loadeddata',()=>resolve(true),{once:true});
      video.addEventListener('error',()=>reject(Error('Cannot decode loader video')),{once:true});
      setTimeout(()=>reject(Error('Timed out loading video')),6000);
    }));
    assert(requests.some(url=>url.endsWith('.webm')), 'The game uses the versioned video');
    assert.deepEqual(errors,[]);
    console.log('PASS: standalone phone login, reduced motion, game video decode and isolated controllers.');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
