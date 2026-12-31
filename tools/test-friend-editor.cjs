'use strict';
// Browser fixture with a failed read, a delayed retry and synthetic profile data.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url()==='http://127.0.0.1/' ?
      r.fulfill({contentType:'text/html',body:'<dialog open></dialog>'}) : r.abort());
    await page.goto('http://127.0.0.1/');
    await page.addScriptTag({path:path.resolve(__dirname,'../account-friends.js')});
    const result=await page.evaluate(async()=>{
      const paints={count:0},original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(...args){
        if(this.matches('.st-cloth')) paints.count++;
        return original.apply(this,args);
      };
      const writes=[];
      let reads=0,finish;
      window.repoAccount={state:{user:{id:'a'},social:{username:'alice'}},api:async(_,item)=>{
        if(item){writes.push(item);return {ok:true}}
        if(++reads===1)throw Error('Temporary outage');
        return new Promise(done=>{finish=done});
      }};
      const open=()=>document.querySelector('dialog').replaceChildren(RoyalFriends.editor(()=>{}));
      const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const click=selector=>document.querySelector(selector).click();
      open();await settle();open();await settle();
      click('[data-shade="#9E88F6"]');
      const protectedSave=document.querySelector('.rf-save').disabled;
      finish?.({cards:[{username:'alice',colour:'#123456',flow:'braid'}]});await settle();
      const before=paints.count;
      click('.rf-save');await settle();
      return {reads,writes,protectedSave,before,after:paints.count};
    });
    assert.deepEqual(errors,[]);
    assert.equal(result.reads,2,'A failed cloud read must be retried on reopening');
    assert(result.protectedSave,'Wait for the unchanged settings before writing');
    assert.deepEqual(result.writes,[{colour:'#9E88F6',flow:'braid'}]);
    assert(result.before>0);
    assert.equal(result.before,result.after,'An unchanged preview must reuse its rendered fabric');
    console.log('PASS Friends editor retry, partial edits, delayed read and canvas reuse');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.addScriptTag({path:path.resolve(__dirname,'../account-mixer.js')});
    const counts=await page.evaluate(async()=>{
      const dialog=document.querySelector('dialog');
      dialog.innerHTML='<main></main>';
      window.dashboardAudio={preferences:()=>({music:1,disc:1,effects:1,muted:false})};
      const content=dialog.firstElementChild;
      RoyalMixer.mount(content,{state:repoAccount.state,games:[],route:true});
      const target=content.querySelector('.rs-signal');
      let draws=0;
      const ctx=target.getContext('2d'), clear=ctx.clearRect.bind(ctx);
      ctx.clearRect=(...args)=>{draws++;clear(...args)};
      const delay=()=>new Promise(resolve=>setTimeout(resolve,200));
      target.style.cssText='position:fixed;left:20px;top:20px;width:200px;height:50px';
      content.querySelector('[data-sub="0"]').click();
      await delay();
      const visible=draws;
      target.style.top='200vh';
      await delay();
      const paused=draws;
      await delay();
      const hidden=draws;
      target.style.top='20px';
      await delay();
      dialog.close();
      return {visible,paused,hidden,resumed:draws};
    });
    assert.deepEqual(errors,[]);
    assert(counts.visible>0);
    assert.equal(counts.paused,counts.hidden,'An offscreen mixer should stop drawing');
    assert(counts.resumed>counts.hidden,'The mixer should restart when visible');
    console.log('PASS Audio visibility',counts);
    const visibility=await page.evaluate(async()=>{
      const dialog=document.querySelector('dialog');
      dialog.show();
      dialog.replaceChildren(RoyalFriends.editor(()=>{}));
      const preview=document.createElement('dialog');
      preview.id='sprout-preview';document.body.append(preview);
      const wait=()=>new Promise(resolve=>setTimeout(resolve,175));
      const notify=()=>dispatchEvent(new Event('repo-sprout-visibility'));
      const original=requestAnimationFrame;
      let frames=0;
      window.requestAnimationFrame=fn=>original(t=>{frames++;fn(t)});
      await wait();
      const visible=frames;
      preview.show();notify();await wait();
      const covered=frames;
      preview.dataset.leaving='';notify();await wait();
      const resumed=frames;
      dialog.close();await wait();
      const closed=frames;
      await wait();
      return {visible,covered,resumed,closed,ended:frames};
    });
    assert.deepEqual(errors,[]);
    assert(visibility.visible>0);
    assert.equal(visibility.visible,visibility.covered);
    assert(visibility.resumed>visibility.covered);
    assert.equal(visibility.closed,visibility.ended);
    console.log('PASS Friends animation suspension',visibility);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
