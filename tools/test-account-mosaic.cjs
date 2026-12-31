'use strict';
// Run from the dashboard root with node tools/test-account-mosaic.cjs.
// Requests are fulfilled from the checkout. No account or live server is required.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const catalogue = require('../assets/achievements/catalogue.json');
const all = catalogue.games.flatMap(g=>g.achievements.map(a=>({...a,game:g.id})));
const secret = all.find(a=>a.secret);
const first = all.find(a=>!a.secret && a.game==='morogue');
const partial = all.find(a=>!a.secret && a.progress.target>1 && a.game==='manager');

(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:1210,height:822},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    let failOnce=true;
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if (url.origin!=='http://127.0.0.1') return route.abort();
      if (url.pathname==='/') return route.fulfill({contentType:'text/html',body:
        '<!DOCTYPE html><style>body{margin:0}#account-content{--royal-foot:0px;--royal-top:0px;overflow:auto;height:100vh}</style>'+
        '<main class="account-dashboard"><div id="account-content"></div></main><dialog id="account-detail"></dialog>'});
      if (url.pathname==='/assets/achievements/catalogue.json' && failOnce) {
        failOnce=false;return route.fulfill({status:503});
      }
      if (!/^\/(assets\/achievements|original-case-assets|account-assets)\//.test(url.pathname)) return route.abort();
      return route.fulfill({path:path.join(root,url.pathname)});
    });
    await page.goto('http://127.0.0.1/');
    await page.addStyleTag({path:path.join(root,'account-achievements.css')});
    for (const file of ['achievement-model.js','account-achievements.js']) await page.addScriptTag({path:path.join(root,file)});
    await page.evaluate(({first,partial})=>{
      const detail=document.querySelector('dialog'),host=document.getElementById('account-content');
      window.repoAchievementState={
        signedIn:true,repoScore:first.repoScore,refresh(){},
        mine:{[first.id]:{unlocked_at:'2026-12-10T16:00:00Z'},[partial.id]:{progress:1}},
        global:{[partial.id]:{percent:0.02}},
        summary(id){return {score:id===first.game?first.repoScore:0}}
      };
      function showDetail(html){
        detail.innerHTML='<button class="account-detail-close" type="button">Close</button>'+html;
        detail.querySelector('button').onclick=()=>detail.close();
        detail.showModal();
      }
      function navigate(game){
        window.repoAchievements.mount(host,{state:{user:{id:'a'}},game,showDetail,navigate});
      }
      navigate('');
    },{first,partial});
    const click=selector=>page.locator(selector).first().click();
    const count=selector=>page.locator(selector).count();
    const escape=()=>page.keyboard.press('Escape');
    const search=page.locator('#ach-search');
    await click('[data-ach-retry]');
    await page.locator('[data-tile]').first().waitFor();
    assert.equal(await count('[data-tile]'),40);
    assert.equal(await page.locator('.a-total b').innerText(),'1');
    const ids=[];
    for (;;) {
      ids.push(...await page.locator('[data-tile]').evaluateAll(nodes=>nodes.map(el=>el.dataset.tile)));
      if (await page.locator('[data-ach-page="1"]').isDisabled()) break;
      await click('[data-ach-page="1"]');
    }
    assert.deepEqual(ids.sort(),all.map(a=>a.id).sort());
    await click('[data-ach-filter="Unlocked"]');
    assert.equal(await count('[data-tile]'),1);
    await click('[data-ach-filter="Locked"]');
    assert.equal(await count('.lit'),0);
    await click('[data-ach-game="morogue"]');
    await page.locator('[data-tile]').first().focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('[data-tile]').nth(8).getAttribute('aria-pressed'),'true');
    await click('.a-emblem');
    await page.locator('dialog[open]').waitFor();
    await escape();
    await page.keyboard.press('/');
    await search.fill('unmatched string 42');
    await click('[data-ach-clear]');
    await search.fill(secret.name);
    assert.equal(await count(`[data-ach-detail="${secret.id}"]`),0);
    await search.fill('Morogue');
    assert.equal(await count('.a-row'),all.filter(a=>a.game==='morogue').length);
    await search.fill('');
    await page.selectOption('#ach-category','secret');
    assert.equal(await count('.a-row [data-sheet]'),0);
    await click(`[data-ach-detail="${secret.id}"]`);
    assert.equal(await count('dialog [data-sheet]'),0);
    await click('dialog [data-ach-reveal]');
    assert.equal(await page.locator('#account-detail-title').innerText(),secret.name);
    await escape();
    await page.check('#ach-reveal-all');
    assert.equal(await count('.a-row'),all.length);
    await page.uncheck('#ach-reveal-all');
    await page.selectOption('#ach-sort','score-desc');
    const scores=(await page.locator('.a-row .a-mini').allTextContents()).map(Number);
    assert.deepEqual(scores,[...scores].sort((a,b)=>b-a));
    await page.selectOption('#ach-status','In progress');
    assert.equal(await count('.a-row'),1);
    await click('.a-row');
    assert.equal(await page.locator('dialog progress').getAttribute('value'),'1');
    assert.equal(await page.locator('dialog .a-global-detail strong').innerText(),'<0.1%');
    await click('[data-ach-catalogue]');
    assert.equal(await page.inputValue('#ach-game'),partial.game);
    await escape();
    await click('[data-ach-game=""]');
    await page.evaluate(()=>{
      window.repoAchievementState.mine={};
      window.repoAchievementState.repoScore=0;
      dispatchEvent(new Event('repo-achievement-state'));
    });
    assert.equal(await page.locator('.a-total b').innerText(),'0');
    await click('[data-ach-filter="Unlocked"]');
    await click('.a-grid [data-ach-filter="All"]');
    for (const width of [1210,804,390,320]){
      await page.setViewportSize({width,height:768});
      assert.equal(await page.locator('#account-content').evaluate(el=>el.scrollWidth-el.clientWidth),0);
    }
    await click('[data-tile]');
    await page.locator('dialog[open]').waitFor();
    await escape();
    await click('[data-ach-game="morogue"]');
    await search.waitFor();
    assert.equal(await page.inputValue('#ach-game'),'morogue');
    assert.deepEqual(errors,[]);
    console.log(`PASS: ${all.length} badges, navigation, progress, search, secrets, retry, phone and desktop.`);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
