'use strict';
// Chromium exercises the shipped player. Every request, including media, is local or mocked.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const workspace = path.resolve(process.argv[2] || '../reparty-test');
const origin = 'https://reparty.test';
const frames = !process.argv.includes('--plain');
const sampleMs = Number(process.env.REPARTY_SAMPLE_MS || 5000);

function fixture() {
  const id = '123456789abc';
  const user = {id:'viewer', user_metadata:{username:'Viewer'}};
  const item = {id:'video',video_id:'abcdefghijk', title:'Test screening'};
  const playback = {item_id:item.id,video_id:item.video_id,playing:true,position:0,updated_at:new Date().toISOString()};
  const snapshot = {
    room: {id,name:'Test room',revision:1,settings:{},playback,playlists:[{id:'p',items:[item]}]},
    members: [user.id,'a','b','c'].map(user_id=>({user_id,name:user_id})), messages:[]
  };
  let refresh;
  const channel = {
    on(_,filter,fn) {refresh=fn;return this;}, subscribe(){return this;}
  };
  const counts = {samples:0,polls:0,plays:0,jumps:0,advances:0,mutations:0,frames:0};
  window.testRoom = {
    counts, snapshot,
    update(fn) {fn(snapshot);snapshot.room.revision++;refresh();},
    measure() {
      const observer=new MutationObserver(rows=>counts.mutations+=rows.length);
      observer.observe(document.body,{childList:true,subtree:true,attributes:true});
      const clear=CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect=function(...args){counts.frames++;return clear.apply(this,args)};
    }
  };
  window.supabase={createClient(){return {
    auth:{onAuthStateChange(){},async getSession(){return {data:{session:{user,access_token:'fixture'}}}}},
    channel:()=>channel, async removeChannel(){},
    rpc(name,params) {
      if(name==='reparty_watch_tick') {
        counts.samples++;
        // Level 15 at 13%, half a level, a level boundary and a near-full bar.
        const data = snapshot.members.map(({user_id:member_id},i) =>
          ({member_id, watched_ms:[119862000,300000,600000,2220000][i] || 0}));
        return {abortSignal:async()=>({data})};
      }
      if(name==='reparty_lobby_action')return Promise.resolve({data:params.p_action==='default'?{id}:{rooms:[],has_more:false}});
      switch(params.p_action) {
        case 'snapshot':
          counts.polls++;
          if (snapshot.room.playlist_etag && params.p_data?.playlist_etag===snapshot.room.playlist_etag) {
            const {playlists,...room}=snapshot.room;
            counts.cacheHits=(counts.cacheHits||0)+1;
            return Promise.resolve({data:structuredClone({...snapshot,room})});
          }
          break;
        case 'suno_next':counts.advances++;break;
        case 'playback':Object.assign(playback,params.p_data);snapshot.room.revision++;break;
      }
      return Promise.resolve({data:structuredClone(snapshot)});
    }
  }}};
  window.YT={Player:class {
    constructor(id,options){testRoom.playerVars=options.playerVars;this.events=options.events;this.start=performance.now();this.id='';this.playing=false;setTimeout(options.events.onReady,0);}
    loadVideoById(v){this.id=v.videoId;this.playing=true;counts.plays++;this.events.onApiChange?.();this.events.onPlaybackQualityChange?.({data:'hd720'});}
    loadModule(){} unloadModule(){}
    cueVideoById(v){this.id=v.videoId;this.playing=false;}
    getVideoData(){return {video_id:this.id};}
    getPlayerState(){return this.playing?1:2;}
    getCurrentTime(){return this.playing?(performance.now()-this.start)/1000:0;}
    getDuration(){return 600;}
    setVolume(){} mute(){} unMute(){}
    seekTo(){counts.jumps++;} playVideo(){this.playing=true;}
    pauseVideo(){this.playing=false;} stopVideo(){this.playing=false;}
  }};
}

async function run(browser,optimized,exercise) {
  const page=await browser.newPage({viewport:{width:1440,height:860}});
  const errors=[];
  page.setDefaultTimeout(6500);
  page.on('pageerror',err=>{console.error(err);errors.push(err.message);});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if (url.origin===origin && url.pathname==='/') {
      return route.fulfill({contentType:'text/html',body:
        '<style>body{margin:0}dialog{padding:0;max-width:none;max-height:none}iframe{display:block;width:98vw;height:95vh;border:0}</style>'+
        '<script>window.reports=[];addEventListener("message",e=>{if(e.data.type==="repo-reparty-state")reports.push(e.data.state)})</script>'+
        '<dialog id="repo-reparty" open><nav class="repo-section-nav" hidden><button data-nav="collection"></button></nav>' +
        '<iframe title="Room" allow="autoplay; fullscreen" src="/reparty/?embedded=1"></iframe></dialog>'});
    }
    if(url.origin===origin && url.pathname==='/vendor/supabase.js') return route.fulfill({contentType:'text/javascript',body:'('+fixture.toString()+')()'});
    if(url.origin===origin && url.pathname==='/api/reparty-profiles') {
      const profiles=url.searchParams.get('ids').split(',').map(user_id=>({user_id,frame_id:frames?'ember-crown':null}));
      return route.fulfill({json:{profiles}});
    }
    if(url.origin===origin && !url.pathname.startsWith('/account-assets/')) {
      const name=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
      for(const dir of optimized?['optimized','live']:['live']) {
        const file=path.join(workspace,dir,name);
        if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
      }
    }
    if(route.request().resourceType()==='image')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><circle cx="48" cy="48" r="40" fill="none" stroke="gold"/></svg>'});
    if(['https://suno.com','https://vdo.ninja'].includes(url.origin)) return route.fulfill({contentType:'text/html',body:'<p>Media fixture</p>'});
    return route.abort();
  });
  await page.goto(origin);
  const frame=page.frames()[1];
  // Recent baselines also use Studio. Compare both after the same idle
  // transition so opening animation time never biases an idle comparison.
  const studio = (optimized || exercise || process.argv.includes('--studio-pair')) &&
    await frame.locator('html.studio').count() > 0;
  await frame.waitForFunction(selector=>window.repoRepartyPlayer?.getState().listening &&
    document.querySelectorAll(selector).length===4, studio ? '#participants .watch-ring:not([hidden])' :
      frames ? '.person .repo-avatar-frame img' : '#participants .person');
  if (studio) {
    assert.equal(await frame.locator('.repo-avatar-frame,.has-avatar-frame,[src*="avatar-frames.js"]').count(), 0);
    await frame.waitForSelector('html.studio-idle');
    await frame.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'));
  } else await page.waitForTimeout(1300);
  if (exercise) {
    const report=await exercise(frame, optimized);
    assert.deepEqual(errors,[]);
    await page.close();
    return report;
  }
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const stats=()=>frame.evaluate(()=>({
    ...testRoom.counts,
    animations:document.getAnimations().filter(a=>a.playState==='running').length,
    canvases:document.querySelectorAll('.repo-avatar-frame canvas').length
  }));
  await frame.evaluate(()=>testRoom.measure());
  const before=await stats(),a=await metrics();
  await page.waitForTimeout(sampleMs);
  const b=await metrics(),after=await stats();
  const result={
    mode:optimized?'optimized':'live',frames,
    seconds:+(b.Timestamp-a.Timestamp).toFixed(2),
    rendererThreadMs:Math.round(1000*(b.ThreadTime-a.ThreadTime)),
    taskMs:Math.round(1000*(b.TaskDuration-a.TaskDuration)),
    styleRecalculations:b.RecalcStyleCount-a.RecalcStyleCount,
    canvasClears:after.frames-before.frames,
    animations:after.animations,
    avatarCanvases:after.canvases,
    mutations:after.mutations-before.mutations
  };
  console.log(JSON.stringify(result));
  if (optimized) {
    assert.equal(after.frames,0);
    assert.equal(after.canvases,0);
    assert.equal(after.animations,0);
    await frame.evaluate(()=>testRoom.update(s=>s.room.playback.playing=false));
    await frame.waitForFunction(()=>!repoRepartyPlayer.getState().playing);
    // The mock player resets the local clock to zero on pause. Its first updated position must be delivered.
    await page.waitForFunction(()=>!reports.at(-1).playing && reports.at(-1).position===0);
    await page.waitForTimeout(650);
    const paused=await stats();
    const reports=await page.evaluate(()=>window.reports.length);
    await frame.evaluate(()=>testRoom.update(()=>{}));
    await frame.waitForFunction(n=>testRoom.counts.polls>n,paused.polls);
    await page.waitForTimeout(2150);
    assert.equal((await stats()).mutations,paused.mutations,'paused room and unchanged snapshots must leave the DOM alone');
    assert.equal(await page.evaluate(()=>window.reports.length),reports,'no timestamp-only polls');
    if (studio) {
      await page.mouse.move(55,55);
      const watchers=frame.locator('#studioWatchers');
      const original=await frame.locator('#roomRoster #participants').elementHandle();
      const faces=frame.locator('#roomRoster .portrait-level-effect:visible');
      const visible=await faces.count();
      await watchers.click();
      await frame.waitForSelector('#rosterDialog[open]');
      assert.equal(await watchers.getAttribute('aria-expanded'),'true');
      assert.equal(await faces.count(),visible);
      assert(await original.evaluate(el=>el===document.querySelector('#rosterDialog #participants')));
      const roster=frame.locator('#rosterDialog .person');
      assert.equal(await roster.count(),4);
      assert.equal(await frame.locator('#rosterDialog :is(header,.watch-ring b,.level-caption small,.level-rail):visible').count(),0);
      assert.deepEqual(await roster.locator('.level-caption b:visible').allTextContents(),['15','1','2','2']);
      assert.deepEqual(await roster.evaluateAll(people=>people.map(el=>[
        el.querySelector('.watch-ring b').textContent,
        el.querySelector('[role=progressbar]').getAttribute('aria-valuenow')
      ])),[['15','13'],['1','50'],['2','0'],['2','90']]);
      assert(await frame.locator('#rosterDialog').evaluate(el=>el.getAnimations({subtree:true})
        .some(a=>a.animationName==='orbit' && a.playState==='running')));
      await frame.waitForFunction(()=>document.getAnimations().every(a=>a.animationName!=='orbit-in'));
      assert(await frame.evaluate(()=>{
        const button=document.querySelector('#studioWatchers').getBoundingClientRect();
        const popup=document.querySelector('#rosterDialog').getBoundingClientRect();
        return popup.top>=button.bottom && popup.top-button.bottom<=12 && Math.abs(popup.right-button.right)<2 &&
          popup.width<=200 && popup.height<=170 && popup.bottom<=innerHeight;
      }),'four-person dropdown should fit immediately below Watching');
      const levels=await roster.evaluateAll(people=>people.map(el=>{
        const ring=el.querySelector('.watch-ring'), path=ring.querySelector('.orbit-progress');
        const fraction=Number(getComputedStyle(ring).getPropertyValue('--earned'));
        const point=path.getPointAtLength(path.getTotalLength()*fraction).matrixTransform(path.getScreenCTM());
        const tip=ring.querySelector('.orbit-tip').getBoundingClientRect();
        if(Math.hypot(point.x-tip.x-tip.width/2,point.y-tip.y-tip.height/2)>.25)throw Error('XP tip is off the end of the arc');
        return [Math.round(fraction*100),getComputedStyle(path).opacity];
      }));
      assert.deepEqual(levels,[[13,'1'],[50,'1'],[0,'0'],[90,'1']]);
      assert.deepEqual(await roster.evaluateAll(people=>people.map(el=>
        Math.round(parseFloat(el.querySelector('.watch-level').style.getPropertyValue('--level-fill'))))),[13,50,0,90]);
      await page.keyboard.press('Escape');
      await frame.waitForSelector('#roomRoster #participants');
      assert.equal(await watchers.getAttribute('aria-expanded'),'false');
      assert(await watchers.evaluate(el=>document.activeElement===el));
      await page.keyboard.press('Enter');
      await frame.waitForSelector('#rosterDialog[open]');
      const button=await watchers.boundingBox();
      await page.mouse.click(button.x+button.width/2,button.y+button.height/2);
      await frame.waitForSelector('#roomRoster #participants');
      const theatre=frame.locator('#theatreToggle');
      await theatre.click();
      assert(await frame.locator('#roomRoster').isHidden());
      assert.deepEqual(await frame.locator('#roomRoster').evaluate(el=>
        el.getAnimations({subtree:true}).filter(a=>a.playState==='running' &&
          (a.animationName==='orbit-in' || a.effect.getTiming().iterations===Infinity)).map(a=>a.animationName)),[]);
      await theatre.click();
      await page.emulateMedia({reducedMotion:'reduce'});
      await watchers.click();
      await frame.waitForSelector('#rosterDialog[open]');
      assert.equal(await roster.locator('.watch-ring:visible').count(),4);
      assert.equal(await frame.locator('#rosterDialog').evaluate(el=>el.getAnimations({subtree:true}).length),0);
      await page.mouse.click(button.x-250,button.y+120);
      await frame.waitForSelector('#roomRoster #participants');
      await page.emulateMedia({reducedMotion:'no-preference'});
      // Exercise the actual transport after measuring idle work. The parent
      // iframe owns fullscreen in Electron, even when the child has focus.
      const full=frame.locator('#fullscreen');
      assert.equal(await frame.locator('#qualityBar,#studioHeading small').count(),0);
      assert.equal(await frame.locator('#studioCaptions').getAttribute('aria-pressed'),'false');
      assert.equal(await frame.evaluate(()=>testRoom.playerVars.controls),0);
      assert(await frame.locator('#screenShield').isHidden());
      assert.equal(await frame.locator('#studioQuality').textContent(),'720p');
      await frame.locator('#studioQuality').click();
      await frame.waitForFunction(()=>testRoom.playerVars.controls===1);
      assert(await frame.locator('#studioQualityOptions').isVisible());
      assert(await frame.locator('#togglePlay').isHidden());
      await page.keyboard.press('Escape');
      await frame.waitForFunction(()=>testRoom.playerVars.controls===0);
      assert(await frame.locator('#studioQualityOptions').isHidden());
      await full.click();
      await page.waitForFunction(()=>document.fullscreenElement===document.querySelector('#repo-reparty iframe'));
      await frame.waitForSelector('html.video-fullscreen');
      assert(await frame.locator('.ws-room-bar').isHidden());
      assert(await frame.evaluate(()=>{
        const r=document.getElementById('screen').getBoundingClientRect();
        const controls=document.querySelector('#television .playback-controls').getBoundingClientRect();
        const full=document.getElementById('fullscreen');
        const button=full.getBoundingClientRect();
        return r.x===0 && r.y===0 && r.width===innerWidth && r.height===innerHeight &&
          controls.top>r.top && controls.bottom<r.bottom &&
          full.contains(document.elementFromPoint(button.x+button.width/2,button.y+button.height/2));
      }));
      await page.keyboard.press('Escape');
      await frame.waitForSelector('html:not(.video-fullscreen)');
      assert(await page.evaluate(()=>!document.fullscreenElement && document.querySelector('dialog').open));
      await page.evaluate(()=>{
        document.querySelector('iframe').requestFullscreen=()=>Promise.reject(new DOMException('Denied','NotAllowedError'));
      });
      try {
        await full.click();
        await frame.waitForSelector('html.video-fullscreen');
        assert.equal(await full.getAttribute('aria-label'),'Exit expanded player');
        assert(await full.isVisible());
        await full.click();
        await frame.waitForSelector('html:not(.video-fullscreen)');
        await full.click();
        await frame.waitForSelector('html.video-fullscreen');
        await page.keyboard.press('Escape');
        await frame.waitForSelector('html:not(.video-fullscreen)');
      } finally {
        await page.evaluate(()=>{delete document.querySelector('iframe').requestFullscreen;});
      }
      assert.equal(await frame.evaluate(()=>repoRepartyPlayer.getState().playing),false);
    }
    await frame.evaluate(()=>testRoom.update(s=>s.room.playback.playing=true));
    await frame.waitForFunction(()=>repoRepartyPlayer.getState().listening);
    for(const mode of ['launcher','dialog']) {
      await page.evaluate(mode=>{
        if(mode==='launcher')document.documentElement.dataset.repoPortalVisible='false';
        else document.querySelector('dialog').close();
      },mode);
      await frame.waitForFunction(()=>document.documentElement.dataset.repoPortalVisible==='false');
      const readTime=()=>frame.evaluate(()=>document.getElementById('videoTime').textContent);
      const display=await readTime();
      await page.waitForTimeout(1250);
      assert.equal(await readTime(),display,'hidden time bar should not repaint');
      assert.equal((await stats()).canvases,0);
      assert.deepEqual(await frame.evaluate(()=>document.getAnimations().filter(a=>
        a.playState==='running' && a.effect.getTiming().iterations===Infinity).map(a=>a.animationName)),[],
        'hidden playback must stop repeating animations');
      assert.equal(await frame.evaluate(()=>repoRepartyPlayer.getState().listening),true);
      await page.evaluate(mode=>{
        if(mode==='launcher')document.documentElement.dataset.repoPortalVisible='true';
        else document.querySelector('dialog').show();
      },mode);
      await frame.waitForFunction(time=>document.getElementById('videoTime').textContent!==time,display);
    }
    await frame.evaluate(()=>repoRepartyPlayer.control('mute'));
    await page.waitForFunction(()=>reports.at(-1).muted);
    await frame.evaluate(()=>repoRepartyPlayer.control('mute'));
    await frame.evaluate(()=>testRoom.update(s=>{
      s.messages.push({id:1,user_id:'a',display_name:'A',created_at:new Date().toISOString(),body:'Test'});
      s.room.playlists[0].items[0].title='Renamed';
      s.room.settings.shuffle=true;
    }));
    await frame.waitForFunction(()=>document.querySelector('.chat-message p')?.textContent==='Test' &&
      document.getElementById('shuffleMode').getAttribute('aria-pressed')==='true' && document.getElementById('nowPlaying').textContent==='Renamed');
    await page.evaluate(()=>document.documentElement.dataset.repoPortalVisible='false');
    await frame.evaluate(()=>testRoom.update(s=>{
      const id='suno:10000000-1234-4567-aaaa-123456789abc';
      Object.assign(s.room.playlists[0].items[0],{video_id:id,duration:1});
      Object.assign(s.room.playback,{video_id:id,playing:true,position:10,updated_at:new Date().toISOString()});
    }));
    await frame.waitForFunction(()=>testRoom.counts.advances>0);
    await frame.evaluate(()=>testRoom.update(s=>s.room.playback.video_id='vdo:fixture'));
    await frame.waitForFunction(()=>!!document.querySelector('[title="VDO.Ninja live stream"]'));
    await frame.evaluate(()=>repoRepartyPlayer.control('leave'));
    assert.equal(await frame.evaluate(()=>repoRepartyPlayer.getState().active),false);
    assert.ok((await stats()).samples>0);
  }
  assert.deepEqual(errors,[]);
  await page.close();
  return result;
}

module.exports={fixture,run};
if(require.main===module)(async()=>{
  const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:process.platform==='win32'?{channel:'msedge'}:{});
  try {
    const results=[await run(browser,false)];
    if(!process.argv.includes('--baseline'))results.push(await run(browser,true));
    fs.writeFileSync(path.join(workspace,frames?'room-results.json':'room-results-plain.json'),JSON.stringify(results,null,2)+'\n');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
