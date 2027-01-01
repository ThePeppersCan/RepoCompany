'use strict';
// Run the actual Windows shell UI with a deterministic, local IPC stand-in.
// This complements the Electron smoke test on machines where it cannot start.
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const path = require('node:path');
async function main(){
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try{
    const page = await browser.newPage({viewport:{width:1100,height:720},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const listeners = new Set();
      const initial = Promise.withResolvers();
      window.pushStateToShell = next => listeners.forEach(f=>f(next));
      window.finishStartup = initial.resolve;
      window.signIns = 0;
      const mail = Promise.withResolvers();
      window.finishEmail = mail.resolve;
      window.repoLauncher = {
        onState(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
        getState(){return initial.promise;},
        async signIn(){window.signIns++;throw Error('Invalid login');},
        async accountAccess(){return mail.promise;},
        async mediaControl(){}
      };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../desktop/renderer/index.html')).href);
    await page.evaluate(()=>{
      pushStateToShell({account:{status:'signed-out'},portalReady:true,entryVisible:true});
      finishStartup({account:{status:'checking'},portalReady:false});
    });
    await page.locator('#sign-in-form').waitFor({state:'visible'});
    await page.locator('#sign-in-username').fill('Player');
    await page.locator('#sign-in-password').fill('fixture-password');
    await page.locator('#password-visibility').click();
    assert.equal(await page.locator('#sign-in-password').getAttribute('type'),'text');
    await page.locator('#sign-in-submit').click();
    await page.locator('#sign-in-error').waitFor({state:'visible'});
    assert.equal(await page.locator('#sign-in-password').inputValue(),'');
    assert.equal(await page.locator('#sign-in-password').getAttribute('type'),'password');
    assert.equal(await page.locator('#password-visibility').getAttribute('aria-pressed'),'false');
    assert.equal(await page.locator('#sign-in-mode').innerText(),'Create account');
    await page.locator('#sign-in-mode').click();
    await page.locator('#glide-email').fill('player@example.test');
    assert.equal(await page.locator('#glide-username').inputValue(),'Player');
    assert.equal(await page.locator('#sign-in-error').textContent(),'');
    await page.evaluate(()=>{
      document.querySelector('#sign-in-form').dispatchEvent(new Event('submit',{cancelable:true}));
      pushStateToShell({account:{status:'signed-out'},portalReady:true,entryVisible:true});
    });
    assert.equal(await page.evaluate(()=>window.signIns),1);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'glide-email');
    await page.keyboard.press('Escape');
    await page.locator('#sign-in-reset').click();
    await page.locator('#glide-email').fill('player@example.test');
    await page.locator('#glide-submit').click();
    assert.equal(await page.locator('#glide-submit').isDisabled(),true);
    await page.evaluate(()=>{
      pushStateToShell({requiredUpdate:{locked:true,phase:'downloading',version:'0.1.10'}});
      finishEmail({ok:true});
    });
    assert.equal(await page.locator('#glide-form').isVisible(),false);
    assert.equal(await page.locator('#glide-form input').count(),0);
    assert.equal(await page.locator('#update-panel').isVisible(),true);
    await page.evaluate(()=>pushStateToShell({account:{status:'signed-out'},portalReady:true,entryVisible:true}));
    assert.equal(await page.locator('.website-fallback').getAttribute('data-glide'),'login');
    const changes = await page.evaluate(async()=>{
      const state = {account:{status:'online'},entryVisible:false,portalReady:true,
        social:{unread:2},media:{voice:{active:true,canMute:true},reparty:{active:true,canControl:true,canVolume:true,volume:54}}};
      pushStateToShell(state);
      const dock = document.querySelector('.companion-toolbar');
      const observer = new MutationObserver(()=>{});
      observer.observe(dock,{attributes:true,subtree:true,childList:true,characterData:true});
      for (let n=1;n<=50;n++){
        state.media.reparty.position=n;
        pushStateToShell(structuredClone(state));
      }
      const count=observer.takeRecords().length;
      observer.disconnect();
      state.social.unread=120;
      state.media.reparty.paused=true;
      pushStateToShell(state);
      return count;
    });
    assert.equal(changes,0);
    assert.equal(await page.locator('.companion-unread').innerText(),'99+');
    assert(await page.getByRole('button',{name:'Resume Reparty for me'}).isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS: shell startup race, password reset, account forms, update interruption, media state and unread updates, 0 toolbar mutations across 50 unchanged snapshots.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
