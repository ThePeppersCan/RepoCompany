'use strict';
// Exercise the actual release assets against an isolated, in-memory room.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {constant,hash} = require('../build-afterglow-room.cjs');
const [dir,publicRoot] = process.argv.slice(2);
assert(dir && publicRoot,'Supply a private build directory and the public Studio asset root.');
const source = fs.readFileSync(path.join(dir,'room-worker.mjs'),'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(dir,'build.json'),'utf8'));
assert.equal(hash(source),manifest.worker);
const html = constant(source,'guestEntry');
const assets = constant(source,'lowPowerAssets');
const types = {js:'text/javascript',mjs:'text/javascript',css:'text/css',woff2:'font/woff2',
  webp:'image/webp',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg'};
const origin = 'https://afterglow.invalid';

function offline(guest){
  const viewer={id:'demo',user_metadata:{username:'Mira'}};
  const clips=['Spectrum','Afterglow','Undertow','Orbit','Still'].map((title,i)=>({
    id:'track'+i,video_id:'demoVideo0'+i,title,added_by:['Mira','Ellis','Kai','Liv','Mira'][i],duration:514
  }));
  const playback=clip=>({item_id:clip?.id||null,video_id:clip?.video_id||null,
    playing:!!clip,position:197,updated_at:new Date().toISOString()});
  const room={id:'123456789abc',name:'Movie Night',revision:1,settings:{},playback:playback(clips[1]),
    playlists:[{id:'one',name:'List 1',items:clips.slice(0,2)},{id:'two',name:'List 2',items:clips.slice(2)}]};
  const state={room,messages:[],members:[{name:'Mira',user_id:viewer.id}]};
  const sim=window.sim={calls:[],denied:false,pause:false,bubbles:0,guest:false,
    transfer(){
      const [one,two]=room.playlists;
      one.items.unshift(two.items.pop());
      room.revision++;
      sim.refresh();
    },
    reorder(){
      room.playlists[0].items.reverse();
      room.revision++;
      sim.refresh();
    }
  };
  if(guest)sessionStorage.setItem('reparty-room-guest-v1','offline-only');
  window.supabase={createClient(){return {
    auth:{onAuthStateChange(){},async getSession(){return {data:{session:guest?null:{user:viewer,access_token:'offline-only'}}}}},
    channel(){return {on(_,filter,fn){sim.refresh=fn;return this},subscribe(){return this}}},
    async removeChannel(){},
    rpc(name,args){
      if(name==='reparty_watch_tick')return {abortSignal:async()=>({data:[]})};
      const {p_action:a,p_data:d,p_room:id}=args;
      if(a==='profile'){sim.guest=name==='reparty_guest';return {data:{id:viewer.id,name:'Mira'}}}
      if(a==='default')return {data:{id:room.id}};
      if(a==='list')return {data:{rooms:[],has_more:false}};
      if(!['join','snapshot','leave'].includes(a))sim.calls.push([a,id,structuredClone(d)]);
      if(a==='remove')return (async()=>{
        if(sim.pause)await new Promise(resolve=>sim.resume=resolve);
        if(sim.denied||guest)return {error:{message:'Not allowed to remove that track.'}};
        const playlist=room.playlists.find(p=>p.id===d.playlist_id);
        const i=playlist?.items.findIndex(t=>t.id===d.item_id)??-1;
        if(i<0||id!==room.id)return {error:{message:'Wrong target'}};
        playlist.items.splice(i,1);
        if(d.item_id===room.playback.item_id)room.playback=playback(room.playlists.flatMap(p=>p.items).at(-1));
        room.revision++;
        return {data:structuredClone(state)};
      })();
      return {data:structuredClone(state)};
    }
  }}};
  window.YT={Player:class {
    constructor(id,config){
      const host=document.getElementById(id);
      const img=new Image();img.id='previewStill';img.src='/preview/afterglow.jpg';
      host.replaceChildren(img);setTimeout(()=>config.events.onReady({target:this}),0);
    }
    getVideoData(){return {video_id:this.videoId}}
    loadVideoById({videoId}){this.videoId=videoId}
    getCurrentTime(){return 197} getDuration(){return 514} getPlayerState(){return 1}
    getPlaybackQuality(){return 'hd1080'} setVolume(){} mute(){} unMute(){} seekTo(){}
    setPlaybackRate(){} loadModule(){} unloadModule(){} playVideo(){} pauseVideo(){} stopVideo(){}
  }};
}

async function test(browser,width,guest){
  const phone=width<600;
  const ctx=await browser.newContext({viewport:{width,height:phone?844:900},isMobile:phone,hasTouch:phone,
    offline:true,serviceWorkers:'block'});
  const page=await ctx.newPage(),errors=[];
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.routeWebSocket('**/*',ws=>ws.close());
  await ctx.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url()),p=url.pathname;
    const js=body=>route.fulfill({contentType:'text/javascript',body});
    if(url.hostname==='i.ytimg.com'||p==='/preview/afterglow.jpg')return route.fulfill({
      contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"></svg>'});
    if(url.origin!==origin||req.method()!=='GET')return route.abort();
    if(p==='/vendor/supabase.js')return js('('+offline.toString()+')('+guest+')');
    if(p==='/reparty/config.js')return js('export const config={url:location.origin,key:"offline-only"}');
    if(p==='/reparty/')return route.fulfill({contentType:'text/html',body:html});
    if(Object.hasOwn(assets,p)){
      const ext=p.split('.').pop(),body=assets[p];
      return route.fulfill({contentType:types[ext],body:/^(woff2|webp|jpg|png)$/.test(ext)?Buffer.from(body,'base64'):body});
    }
    if(p==='/api/reparty-profiles')return route.fulfill({json:{profiles:[]}});
    if(p==='/account-assets/avatar-v2/catalog.json')return route.fulfill({json:{}});
    if(/^\/(?:reparty\/)?[\w-]+\.(?:js|mjs|css)$/.test(p)){
      const file=path.join(publicRoot,p);
      if(fs.existsSync(file))return route.fulfill({path:file});
    }
    return route.abort();
  });
  const tap=sel=>phone?page.locator(sel).tap():page.locator(sel).click();
  const row=id=>'#queue li[data-id="track'+id+'"]';
  const x=id=>row(id)+' .track-remove-button';
  const opts=id=>row(id)+' .track-options-button';
  const actions=()=>page.evaluate(()=>sim.calls);
  const expected=(p,i)=>['remove','123456789abc',{playlist_id:p,item_id:'track'+i}];
  const gone=id=>page.locator(row(id)).waitFor({state:'detached'});
  try{
    await page.goto(origin+'/reparty/?'+(guest?'guest':'embedded')+'=1&room=123456789abc');
    await page.waitForFunction(()=>document.querySelector('#togglePlay')?.dataset.playing==='true');
    await tap('#studioPlaylist');
    await page.locator(opts(4)).waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(()=>document.getAnimations().some(a=>/^studio-(haze|silk)$/.test(a.animationName))),false);
    assert.equal(await page.evaluate(()=>sim.guest),guest);
    assert.equal(await page.locator('.track-remove-button').count(),guest?0:5);
    if(guest){
      await tap(opts(1));
      assert.deepEqual(await page.locator('#trackActions button').allTextContents(),['Play now']);
      assert.deepEqual(await actions(),[]);
      assert.deepEqual(errors,[]);
      console.log(width,'guest PASS');return;
    }
    await page.evaluate(()=>document.querySelector('#queue').addEventListener('click',e=>{
      if(e.target.closest('.track-remove-button'))sim.bubbles++;
    }));
    const bounds=await page.evaluate(()=>{
      const queue=document.querySelector('#queue'),issues=[];
      if(queue.scrollWidth>queue.clientWidth+1)issues.push('queue overflow');
      for(const row of queue.querySelectorAll('.queue-item')){
        const button=row.querySelector('.track-remove-button'),box=button.getBoundingClientRect();
        const min=matchMedia('(pointer:coarse)').matches?40:32;
        if(button.type!=='button'||box.width<min||box.height<min)issues.push('small target');
        if(!button.getAttribute('aria-label').includes(row.querySelector('.queue-title').textContent))issues.push('label');
        if(box.left<row.querySelector('.track-options-button').getBoundingClientRect().right||box.right>row.getBoundingClientRect().right+1)issues.push('collision');
        for(const dx of [3,box.width/2,box.width-3])if(document.elementFromPoint(box.left+dx,box.top+box.height/2)!==button)issues.push('occluded');
      }
      return issues;
    });
    assert.deepEqual(bounds,[]);
    // Change the actual playlist and order, then click an obsolete detached control.
    await page.evaluate(()=>{window.oldButton=document.querySelector('li[data-id="track4"] .track-remove-button');sim.transfer()});
    await page.waitForFunction(()=>document.querySelector('#queue li').dataset.id==='track4');
    await page.evaluate(()=>oldButton.click());
    assert.deepEqual(await actions(),[]);
    await tap('#searchToggle');
    await page.locator('#queueSearch').fill('Still');
    assert.equal(await page.locator('#queue .queue-item:visible').count(),1);
    await tap(x(4));await gone(4);
    assert.deepEqual(await actions(),[expected('one',4)]);
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.equal(await page.locator('#queueSearch').inputValue(),'Still');
    await tap('#searchToggle');
    // A rejected mutation leaves the item in place, shows the existing toast, and allows retry.
    await page.evaluate(()=>sim.denied=true);
    await tap(x(3));
    await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Not allowed'));
    assert.ok(await page.locator(x(3)).isVisible());
    assert.equal(await page.locator(x(3)).getAttribute('aria-busy'),null);
    await page.evaluate(()=>{sim.denied=false;sim.pause=true});
    await tap(x(3));
    await page.waitForFunction(()=>!!sim.resume);
    await page.evaluate(()=>sim.reorder());
    await page.waitForFunction(()=>document.querySelector('#queue li').dataset.id==='track1');
    assert.equal(await page.locator(x(3)).getAttribute('aria-busy'),'true');
    await page.evaluate(s=>document.querySelector(s).click(),x(3));
    assert.deepEqual(await actions(),[expected('one',4),expected('two',3),expected('two',3)]);
    await page.evaluate(()=>{sim.pause=false;sim.resume()});await gone(3);
    // Remove the active item by keyboard, follow the server's new playback, then test the menu.
    await page.locator(x(1)).press(phone?'Space':'Enter');
    await gone(1);
    await page.waitForFunction(()=>document.querySelector('#queue .is-playing')?.dataset.id==='track2');
    assert.ok(await page.locator('#playlistPanel').isVisible());
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.equal(await page.evaluate(()=>sim.bubbles),0);
    await tap(opts(0));
    assert.ok(await page.locator('#trackOptions[open]').isVisible());
    assert.ok(await page.locator('#trackActions [data-action=play]').isVisible());
    await tap('#trackActions [data-action=remove]');await gone(0);
    await tap(x(2));await gone(2);
    assert.ok(await page.locator('#queue .empty-list').isVisible());
    assert.deepEqual(await actions(),[expected('one',4),expected('two',3),expected('two',3),
      expected('one',1),expected('one',0),expected('two',2)]);
    assert.equal(await page.locator('#emptyHint').textContent(),'Add or play a video to get started.');
    assert.deepEqual(errors,[]);
    console.log(width,'member PASS');
  }catch(err){
    console.error(width,guest?'guest':'member',errors,await actions().catch(()=>[]),await page.evaluate(()=>['toast','lobbyError','guestError','emptyHint','queueCount','workspaceRoomName','account'].map(id=>document.getElementById(id)?.textContent)));
    throw err;
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{
    const runs=await Promise.allSettled([390,1440].flatMap(w=>[true,false].map(g=>test(browser,w,g))));
    for(const run of runs)if(run.status==='rejected'){process.exitCode=1;console.error(run.reason)}
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
