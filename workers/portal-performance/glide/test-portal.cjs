'use strict';
// Fresh Chromium profile. Only public page resources may go over the network.
// The production account service, databases and messaging sockets are never used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const live = process.argv.includes('--live');
const origin = 'https://repocompany.uk';
const identity = 'https://portal-fixture.invalid';
const output = path.join(process.env.RC_WEB_BUILD, 'portal-qa-' + (live ? 'live' : 'candidate'));
const user = {id:'11111111-1111-4111-8111-111111111111',email:'alice@example.invalid',aud:'authenticated',
  role:'authenticated',user_metadata:{username:'Alice'},created_at:new Date().toISOString()};
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const exp = Math.floor(Date.now()/1000)+3600;
const session = {user, expires_at:exp, expires_in:3600, token_type:'bearer', refresh_token:'local-fixture',
  access_token:encode({alg:'HS256'})+'.'+encode({sub:user.id,exp,role:'authenticated'})+'.localtest'};
const catalogue = require('../../../assets/achievements/catalogue.json');
const achievements = catalogue.games.flatMap(game => game.achievements.map((a,i) => ({
  id:a.id,game:game.id,score:a.repoScore,progress:0,unlocked_at:i===0?'2026-12-01T12:30:00Z':null
})));
const repoScore = achievements.reduce((score,a) => score+(a.unlocked_at?a.score:0),0);
const profile = {username:'alice',display_name:'Alice',bio:'Fixture profile',repo_score:repoScore,invisible:0,avatar:{}};
const social = {username:'alice',profile,friends:[{username:'bob',display_name:'Bob',status:'accepted',online:1,repo_score:35}],
  blocks:[],activity:[{game:'morogue',played_ms:1320000,last_played:Date.now()-300000}],friend_activity:[]};
function account(pathname) {
  if (pathname.endsWith('/auth/v1/user')) return user;
  if (pathname.endsWith('/auth/v1/token')) return session;
  if (pathname.endsWith('/get_my_character')) return [{username:'alice',id:user.id,gp:720}];
  if (pathname.endsWith('/get_my_bank')) return [{gp:720,items:{}}];
  if (pathname.includes('collection')) return [{cards:[]}];
  if (pathname.includes('slab')) return [{slabs:[]}];
  return [];
}
function api(p) {
  if (p==='/api/accounts/status') return {verified:true,canApprove:false,email:user.email};
  if (p==='/api/characters/moratales') return {userId:user.id,revision:0,characters:[]};
  if (p==='/api/dashboard/state') return social;
  if (p==='/api/dashboard/friend-card') return {cards:[{username:'Alice',colour:'#9E88F6',flow:'braid'},{username:'Bob',colour:'#61BFBD',flow:'loop'}]};
  if (p==='/api/achievements/mine') return {repoScore,achievements};
  if (p==='/api/achievements/global') return {achievements:[]};
  return {ok:true,channels:[],characters:[],slots:[],messages:[],members:[],players:[],friends:[],rooms:[],notifications:[],unread:0};
}

async function install(context,log) {
  if (!live) {
    const {intercept} = require('./intercept.cjs');
    await intercept(context);
  }
  // Register last: all application traffic is handled here before the candidate
  // route sees public assets. Requests for external services fail closed.
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (url.origin === identity) {
      log.fixture.add(p);
      return route.fulfill({json:account(p),headers:{'access-control-allow-origin':origin}});
    }
    if (url.origin === 'https://moratales.repocompany.uk' && p === '/interface/vampire-survivor/character-bridge.html') {
      // Exercise the normal handshake without reading or writing real game saves.
      log.fixture.add(p);
      return route.fulfill({contentType:'text/html',body:`<!doctype html><script>
        addEventListener('message', event => {
          if (event.origin !== 'https://repocompany.uk' || event.source !== parent) return;
          const {channel,id,nonce,action}=event.data;
          if (channel !== 'morogue-characters-v1') return;
          parent.postMessage({channel,id,nonce,result:action==='hello' ? true : {status:'empty'}},event.origin);
        });
      </script>`});
    }
    if (url.origin !== origin) {
      log.blocked.add(url.origin);
      return route.abort();
    }
    if (p === '/dashboard-config.js') {
      const config = {url:identity,key:'public-test-fixture',authDomain:'example.invalid',packPrice:25000};
      return route.fulfill({contentType:'application/javascript',body:'window.repoDashboardConfig=Object.freeze('+JSON.stringify(config)+');'});
    }
    if (p.startsWith('/api/')) {
      log.fixture.add(p);
      return route.fulfill({json:api(p)});
    }
    if (p === '/reparty/') return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline player</title>'});
    if (req.method() !== 'GET' || req.headers().authorization || req.url().includes('localtest') ||
        !(p==='/' || p==='/app/' || /\.(?:js|mjs|css|woff2?|ttf|otf|json|svg|png|jpe?g|webp|gif|ico|avif|webm|mp[34]|ogg|wav|wasm)$/i.test(p))) {
      log.blocked.add(req.method()+' '+p);
      return route.abort();
    }
    return route.fallback();
  });
  await context.addInitScript(({origin,session}) => {
    if (location.origin !== origin || top !== self) return;
    localStorage.setItem('sb-portal-fixture-auth-token',JSON.stringify(session));
    window.portalEvents = {};
    for (const event of ['repo-account-state','repo-collection-ready','repo-achievement-state','repo-media-state']) {
      addEventListener(event, () => { window.portalEvents[event] = (window.portalEvents[event]||0)+1; });
    }
  },{origin,session});
}

async function test(page,log) {
  const el = selector => page.locator(selector).first();
  const click = selector => el(selector).click({timeout:6000});
  const visible = selector => el(selector).waitFor({state:'visible'});
  const capture = async label => {
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(250);
    await page.screenshot({path:path.join(output,label+'.jpg'),quality:85,timeout:5000});
    log.steps.push(label);
    console.log('PASS',label,new URL(page.url()).pathname);
  };
  const accountTab = async (key,selector) => {
    await click('#account-menu .account-tabs [data-tab="'+key+'"]');
    await visible('#account-menu[open][data-account-tab="'+key+'"] '+selector);
    assert.equal(await el('#account-menu .account-tabs [data-tab="'+key+'"]').getAttribute('aria-selected'),'true');
  };
  const response = await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:30000});
  assert.equal(response.status(),200);
  await page.waitForFunction(() => document.documentElement.dataset.repoAuth==='ready' &&
    window.repoAccount?.state.ready && repoAccount.state.character && repoAccount.state.bank &&
    repoAccount.state.social?.friends?.[0]?.username==='bob' && window.repoCommunity && !window.repoCommunityPending);
  assert.equal(await page.evaluate(()=>repoAccount.state.user.id),user.id);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.repoLauncher==='true'),false);
  assert.equal(await el('#repo-login').isVisible(),false);
  assert.equal(await page.evaluate(()=>typeof window.mountGlide),'function');
  assert.equal(await el('#repo-login #glide-form').isVisible(),false);
  assert.equal(await page.evaluate(()=>!!window.repoVoice && !!window.repoMessaging && !!window.repoReparty),true);
  await visible('#dashboard #case-stack .case-select');
  const cases = page.locator('#case-stack .case-select');
  assert.ok(await cases.count() >= 4,'Collection should contain multiple games');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(()=>document.querySelectorAll('#case-stack .case-select')[1]?.getAttribute('aria-pressed')==='true');
  await capture('01-collection');
  await click('#download-client');
  await visible('#repo-downloads[open]');
  for (const target of ['/app/?install=1','/download/windows']) await visible('#repo-downloads a[href="'+target+'"]');
  await click('#repo-downloads .repo-download-close');
  await click('#dashboard [data-note="Account"]');
  await visible('#account-menu.royal-index[open] .profile-identity');
  await visible('#account-menu .royal-field');
  assert.equal(await page.evaluate(()=>typeof window.RoyalSilk),'function');
  assert.match(await el('.profile-identity').innerText(),/alice/i);
  await capture('02-profile');
  await accountTab('friends','.rf-head');
  await page.waitForFunction(()=>/\bBob\b/i.test(document.querySelector('#account-content').innerText));
  await capture('03-friends');
  await accountTab('achievements','.ach-mosaic');
  await visible('#account-content .ach-mosaic .a-top');
  assert.ok(await page.locator('#account-content .ach-mosaic [data-tile]').count()>0,'No achievement tiles');
  await capture('04-achievements');
  await accountTab('toolshed','#account-content');
  assert.ok((await el('#account-content').innerText()).trim(),'Toolshed should contain visible controls or text');
  await capture('05-toolshed');
  await accountTab('settings','.account-settings-layout');
  await visible('#account-content .account-email-tools');
  await capture('06-settings');
  await click('#account-menu .repo-section-nav [data-nav="wibs"]');
  await visible('#repo-messages[open]');
  assert.equal(new URL(page.url()).pathname,'/Wibs');
  await capture('07-wibs');
  await click('#repo-messages .repo-section-nav [data-nav="account"]');
  await visible('#account-menu[open] .profile-identity');
  await click('#account-tab-library');
  const volumes = page.locator('#launcher-library-panel .pa-fold .pan-volume');
  await volumes.first().waitFor({state:'visible'});
  assert.ok(await volumes.count()>=4,'Royal panorama library is incomplete');
  const game = page.locator('#launcher-library-panel .pan-volume[data-title="morogue"]');
  await game.click();
  await visible('#launcher-library-panel .pa-bar .launcher-primary');
  await capture('08-library');
  await click('#launcher-library-panel .pa-bar .launcher-primary');
  await page.waitForFunction(()=>location.pathname.toLowerCase()==='/morogue' && !document.querySelector('#account-menu').open);
  await visible('#dashboard');
  await capture('09-game');
  assert.equal(await el('#repo-login').isVisible(),false);
  assert.ok(log.fixture.has('/api/accounts/status') && log.fixture.has('/api/dashboard/state') &&
    log.fixture.has('/api/achievements/mine'),'Fixture API requests missing');
  assert.deepEqual([...log.missing].filter(s=>/\.(?:js|css|woff2?)$/i.test(s)),[],'Missing application resources');
  assert.deepEqual(log.errors,[]);
}

(async () => {
  fs.mkdirSync(output,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.RC_CHROMIUM,headless:true,
    args:['--disable-background-networking','--mute-audio']});
  const log = {live,steps:[],errors:[],blocked:new Set(),fixture:new Set(),missing:new Set()};
  try {
    const context = await browser.newContext({serviceWorkers:'block',viewport:{width:1480,height:940},deviceScaleFactor:1});
    await install(context,log);
    const page = await context.newPage();
    page.setDefaultTimeout(14000);
    page.on('pageerror',e=>log.errors.push(e.message.slice(0,240)));
    page.on('response',r=>{if(r.status()>=400)log.missing.add(r.status()+' '+new URL(r.url()).pathname);});
    try {
      await test(page,log);
      await testPhone(browser,log);
      log.passed = true;
    } catch (error) {
      log.passed = false;
      await page.screenshot({path:path.join(output,'failure.jpg'),timeout:4000}).catch(()=>{});
      throw error;
    } finally {
      log.state = await page.evaluate(()=>({auth:document.documentElement.dataset.repoAuth,events:window.portalEvents,
        route:location.pathname,ready:window.repoAccount?.state.ready,royal:!!window.RoyalSilk,
        dialogs:Array.from(document.querySelectorAll('dialog[open]'),e=>e.id),
        tabs:Array.from(document.querySelectorAll('.account-tabs [role=tab]'),e=>e.innerText)})).catch(()=>null);
      const report = JSON.stringify(log,(_,v)=>v instanceof Set ? [...v] : v,2);
      fs.writeFileSync(path.join(output,'results.json'),report);
      console.log(report);
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error.message);process.exitCode=1;});

async function testPhone(browser, log) {
  const context = await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  await install(context,log);
  const phone = await context.newPage();
  phone.setDefaultTimeout(16000);
  phone.on('pageerror',e=>log.errors.push(e.message.slice(0,200)));
  phone.on('response',r=>{if(r.status()>=400)log.missing.add(r.status()+' '+new URL(r.url()).pathname);});
  try {
    const navigate = await phone.goto(origin+'/app/',{waitUntil:'domcontentloaded',timeout:35000});
    assert.equal(navigate.status(),200);
    await phone.waitForFunction(()=>document.documentElement.dataset.repoCompanion==='true' &&
      document.documentElement.dataset.repoAuth==='ready' && window.repoAccount?.state.ready);
    assert.equal(await phone.evaluate(()=>repoAccount.state.user.id),user.id);
    assert.equal(await phone.evaluate(()=>typeof window.mountGlide),'function');
    assert.equal(await phone.locator('#repo-login').isVisible(),false);
    await phone.locator('#repo-messages[open]').waitFor();
    await phone.screenshot({path:path.join(output,'10-phone-wibs.jpg'),quality:85,timeout:6000});
    log.steps.push('10-phone-wibs');
    await phone.evaluate(()=>repoAccount.signOut());
    await phone.locator('#repo-login #sign-in-form').waitFor();
    await phone.locator('#repo-login #sign-in-mode').tap();
    await phone.locator('#repo-login [data-glide=signup] #glide-username').waitFor();
    await phone.waitForTimeout(750);
    await phone.screenshot({path:path.join(output,'11-phone-signout.jpg'),quality:85,timeout:6000});
    log.steps.push('11-phone-signout');
    assert.equal(await phone.locator('#repo-login #sign-in-form').isVisible(),false);
    assert.deepEqual([...log.missing].filter(s=>/\.(?:js|css|woff2?)$/i.test(s)),[],'Missing phone resources');
    assert.deepEqual(log.errors,[]);
    console.log('PASS authenticated phone session, Wibs and sign-out to Glide');
  } catch(e) {
    await phone.screenshot({path:path.join(output,'phone-failure.jpg'),timeout:5000}).catch(()=>{});
    throw e;
  } finally { await context.close(); }
}
