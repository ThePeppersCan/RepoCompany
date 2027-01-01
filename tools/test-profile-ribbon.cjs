'use strict';
// Exercise the actual shared renderer and account route observer without a
// service, desktop bridge or real session. Run with the dashboard Playwright.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1270,height:870}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:`
      <!doctype html>
      <style>.royal-field{width:1210px;height:822px;position:absolute}.profile-identity{height:230px}</style>
      <dialog id="account-menu" open data-account-tab="profile">
        <header class="account-header"><nav class="account-tabs"></nav></header>
        <main id="account-content"><div class="profile-page"><div class="profile-identity"></div></div></main>
        <footer class="account-footer"></footer>
      </dialog>`}));
    await page.goto('http://127.0.0.1/');
    await page.evaluate(()=>{
      window.repoWinter={theme:'christmas'};
      window.repoProfile={profileFriends:()=>''};
      window.requests=[];
      window.repoAccount={
        state:{user:{id:'a'},social:{username:'Alice'}},
        async api(url,body){
          requests.push([url,body?.lookup||'']);
          if(!body)return {cards:[
            {username:'Alice',colour:'#9E88F6',flow:'braid'},
            {username:'Bob',colour:'#61BFBD',flow:'loop'}
          ]};
          if(body.lookup==='dan')return new Promise(resolve=>window.finish=resolve);
          return {cards:[{username:'Eve',colour:'#F47C83',flow:'drift'}]};
        }
      };
      window.show=(name='',state='ready')=>{
        const panel=document.querySelector('main'),dialog=document.querySelector('dialog');
        dialog.dataset.accountTab=name==='friends'?'friends':'profile';
        const visitor=name?'player-profile':'';
        panel.innerHTML=name==='friends'?'<div class="rf-head"></div>':
          '<div class="profile-page '+visitor+'" data-player="'+name+'" data-state="'+state+'"><div class="profile-identity"></div></div>';
      };
    });
    const load=file=>page.addScriptTag({path:path.resolve(__dirname,'..',file)});
    for(const source of ['account-mixer.js','account-friends.js','account-silk.js'])await load(source);
    await page.evaluate(()=>{
      window.RoyalSilk=class extends window.RoyalSilk{
        constructor(field){super(field);window.thread=this.journey;}
      };
    });
    await load('account-index.js');
    const settle=key=>page.waitForFunction(key=>!thread.moving()&&(thread.portrait?.key||'')===key,key);
    await settle('#9E88F6braid');
    assert.equal(await page.evaluate(()=>thread.portrait.frame.width>1000),true);
    await page.evaluate(()=>show('bob'));
    await page.waitForFunction(()=>thread.portrait?.changing&&thread.portrait.mix);
    assert.equal(await page.evaluate(async()=>{
      const frame=thread.portrait.frame;
      show('eve');
      await new Promise(resolve=>requestAnimationFrame(resolve));
      return thread.portrait.from===frame;
    }),true,'Redirect should carry forward the partially woven frame');
    await settle('#F47C83drift');
    await page.evaluate(()=>show('dan'));
    await page.waitForFunction(()=>window.finish);
    await page.evaluate(()=>show('ivy','private'));
    await page.evaluate(()=>finish({cards:[{username:'Dan',colour:'#123ABC',flow:'crest'}]}));
    await settle('');
    assert.deepEqual(await page.evaluate(()=>requests),[['friend-card',''],['friend-card','eve'],['friend-card','dan']]);
    await page.evaluate(()=>{
      localStorage.setItem('repo:royal:card:a',JSON.stringify({colour:'#AB12EF',flow:'crest',pending:true}));
      show();
    });
    await settle('#AB12EFcrest');
    await page.evaluate(()=>show('friends'));
    await settle('');
    assert.deepEqual(await page.evaluate(()=>thread.values.slice(-2)),[1,0],'Return to the selected launcher theme');
    await page.evaluate(()=>{
      repoWinter.theme='newyear';
      dispatchEvent(new Event('repo-winter-change'));
    });
    await settle('');
    assert.deepEqual(await page.evaluate(()=>thread.values.slice(-2)),[0,1]);
    await page.evaluate(()=>show('bob'));
    await page.waitForFunction(()=>thread.portrait?.changing);
    await page.emulateMedia({reducedMotion:'reduce'});
    await settle('#61BFBDloop');
    await page.waitForFunction(()=>!thread.raf&&!thread.alarm);
    await page.evaluate(()=>document.querySelector('dialog').close());
    await page.waitForFunction(()=>!thread.portrait&&!thread.raf&&document.querySelector('.royal-field canvas').width===1);
    assert.deepEqual(errors,[]);
    console.log('PASS dynamic profile ribbon, redirects, privacy, stale requests, pending edits, theme restoration and reduced motion');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
