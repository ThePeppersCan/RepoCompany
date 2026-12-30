'use strict';
// Test the checked-in Pages entry or a reviewed snapshot of the public Studio
// HTML, JS and CSS. All accounts, API responses and requests stay local.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const {createFixture}=require('./messaging-test-server.cjs');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
const studio=process.argv[2];
const files={};
let html=read(path.resolve(studio||root,'index.html'));
if(studio){
  for(const [,src] of html.matchAll(/(?:src|href)="([^"]+?\.(?:js|css)(?:\?[^"]*)?)"/g)){
    const key=new URL(src,'https://local.invalid/').pathname;
    files[key]=read(path.join(studio,key));
  }
  const documents=[{after:html}];
  function asset(side,name,body){
    const key='/rc041-studio-'+createHash('sha256').update(body).digest('hex').slice(0,16)+'-'+name;
    files[key]=body;return key;
  }
  function once(src,before,after){
    assert.equal(src.split(before).length,2,before.slice(0,100));
    return src.replace(before,()=>after);
  }
  require('../workers/portal-performance/startup-build.cjs')({documents,assets:files,asset,once});
  html=documents[0].after;
}
const template=html.match(/<template id="repo-community-scripts">([\s\S]*?)<\/template>/)[1];
const deferred=Array.from(template.matchAll(/src="([^"]+)"/g),m=>new URL(m[1],'https://local.invalid/').pathname);
assert(deferred.length>=3);
async function test(){
  const fixture=await createFixture();
  const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    for(const mode of ['login','restore','retry','signout']){
      const c=await fixture.browserContext(browser,'alice',{signedIn:mode!=='login'});
      const errors=[],seen=[];
      const bank=Promise.withResolvers(),character=Promise.withResolvers();
      let failed=false;
      await c.route(fixture.config.url+'/**',async route=>{
        const file=new URL(route.request().url()).pathname;
        if(file.endsWith('/get_my_bank'))await bank.promise;
        if(file.endsWith('/get_my_character'))await character.promise;
        return route.fallback();
      });
      await c.route(fixture.base+'/**',route=>{
        const req=route.request(),key=new URL(req.url()).pathname;
        seen.push(key);
        if(key==='/'||key==='/Wibs')return route.fulfill({body:html,contentType:'text/html'});
        if(mode==='retry'&&key===deferred[0]&&!failed){failed=true;return route.abort();}
        if(files[key])return route.fulfill({body:files[key],contentType:key.endsWith('.js')?'application/javascript':'text/css'});
        if(['media','image','font'].includes(req.resourceType()))return route.abort();
        return route.fallback();
      });
      const p=await c.newPage();p.setDefaultTimeout(13000);
      p.on('pageerror',error=>errors.push(error.message));
      try{
        await p.goto(fixture.base+(mode==='retry'?'/Wibs':'/'));
        if(mode==='login') {
          await p.locator('#sign-in-username').waitFor();
          assert.match(await p.locator('#reparty-guest').getAttribute('href'),/^\/reparty\/\?guest=1/);
        }
        assert.equal(seen.some(s=>deferred.includes(s)),false,'No community fetch before verified character');
        assert.equal(await p.evaluate(()=>document.documentElement.dataset.repoAuth),'locked');
        if(mode==='login'){
          await p.locator('#sign-in-username').fill('alice');
          await p.locator('#sign-in-password').fill('fixture-pass');
          await p.locator('#sign-in-submit').click();
        }
        character.resolve();
        if(mode==='restore'||mode==='signout'){
          await p.waitForFunction(()=>window.repoAccount?.state.character && document.documentElement.dataset.repoAuth==='ready');
          assert.equal(await p.evaluate(()=>window.repoAccount.state.ready),false,'Account controls stay pending');
          assert.equal(await p.evaluate(()=>window.repoAccount.state.bank),null);
          const stack=p.locator('#case-stack');
          await stack.locator('.case-select').first().waitFor({state:'visible'});
          assert.equal(await stack.locator('.case-select').count(),Number(await stack.getAttribute('data-case-count')));
          await p.keyboard.press('ArrowDown');
          assert.equal(await stack.locator('.case-select').nth(1).getAttribute('aria-pressed'),'true');
          if(mode==='signout'){
            await p.evaluate(()=>repoAccount.signOut());
            bank.resolve();
            await p.waitForFunction(()=>!repoAccount.state.user && document.documentElement.dataset.repoAuth==='locked');
            await p.locator('#sign-in-username').waitFor();
            assert.equal(await p.evaluate(()=>repoAccount.state.bank),null);
            continue;
          }
        }
        bank.resolve();
        await p.waitForFunction(()=>window.repoCommunity && !window.repoCommunityPending && repoAccount.state.ready && !!repoAccount.state.bank);
        await p.waitForFunction(()=>window.repoAccount?.state.social?.friends?.length>0);
        if(mode==='retry'){
          assert(failed);await p.locator('#repo-messages[open]').waitFor();
        }
        assert.equal(seen.filter(s=>s==='/api/achievements/global').length,1);
        assert.equal(await p.evaluate(()=>document.documentElement.dataset.repoAuth),'ready');
        assert.equal(await p.evaluate(()=>!!window.repoVoice&&!!window.repoMessaging&&!!window.repoReparty),true);
        assert.deepEqual(errors,[]);
      }catch(e){console.error(mode,errors,seen.filter(x=>deferred.includes(x)),await p.evaluate(()=>[document.documentElement.dataset.repoAuth,window.repoAccount?.state.error,window.repoCommunityPending]));throw e;}
      finally{bank.resolve();character.resolve();await c.close();}
      console.log('PASS',mode);
    }
    console.log('PASS sign-out during slow profile load');
  }finally{await browser.close();await fixture.close();}
}
test().catch(error=>{console.error(error);process.exitCode=1;});
