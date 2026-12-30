'use strict';
// A real portal, simulated verified profiles, no requests to outside services.
// node tools/test-portal-performance.cjs base.mjs optimized.mjs asset-cache [seconds] [samples]
const assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {createFixture}=require('./messaging-test-server.cjs');
const root=path.resolve(__dirname,'..');
const [base,optimized,cache,seconds='5',runs='1']=process.argv.slice(2);
const read=file=>fs.readFileSync(file,'utf8');
const docs=file=>JSON.parse(read(file).split('\n').find(line=>line.startsWith('const documents=')).trim().slice(16,-1));
const origin='https://repocompany.uk';
const pathFor=(dir,name)=>{const p=path.resolve(dir,'.'+name);return p.startsWith(path.resolve(dir)+path.sep)&&fs.existsSync(p)&&fs.statSync(p).isFile()?p:null;};
async function run(){
  const fixture=await createFixture();
  const launch=()=>chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--mute-audio']});
  let browser=await launch().catch(async e=>{await fixture.close();throw e;});
  const processReport=process.env.PORTAL_PROCESS_REPORT;
  const errors=[],results=[];
  async function open(file,signedIn=true,reduce=false){
    const worker=(await import(pathToFileURL(path.resolve(file)).href)).default;
    const inputs=docs(file);
    const context=await fixture.browserContext(browser,'alice',{signedIn});
    const files=new Map(),missing=new Set(),rpc=[];
    await context.route(fixture.base+'/**',async route=>{
      const req=route.request(),u=new URL(req.url()),name=u.pathname;
      if(name.startsWith('/api/'))return route.fallback();
      if(name==='/reparty/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture player</title><script>window.sample=state=>parent.postMessage({type:"repo-reparty-state",state},location.origin)</script>'});
      if(name==='/'||name.startsWith('/rc041-')){
        const res=await worker.fetch(new Request(origin+name+u.search),{
          HOME:{fetch:async()=>new Response(inputs[0].before,{headers:{'content-type':'text/html'}})},
          SHELF:{fetch:async request=>new Response(fs.readFileSync(pathFor(path.join(path.dirname(file),'shelf'),new URL(request.url).pathname)),{headers:{'content-type':name.endsWith('.mp3')?'audio/mpeg':name.endsWith('.svg')?'image/svg+xml':'image/webp'}})}
        });
        const data=Buffer.from(await res.arrayBuffer());
        files.set(name,data.length);
        return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:data});
      }
      // The reviewed Studio fixture keeps shell artwork beside the URL cache.
      const source=pathFor(cache,name)||pathFor(path.resolve(cache,'../shelf-inputs'),name)||pathFor(root,name);
      if(source){files.set(name,fs.statSync(source).size);return route.fulfill({path:source});}
      missing.add(name);return route.fulfill({status:404,body:''});
    });
    await context.route('https://morogue.repocompany.uk/**',async r=>{
      await new Promise(done=>setTimeout(done,300));
      await r.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture game</title>'});
    });
    const page=await context.newPage();page.setDefaultTimeout(14000);
    await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
    page.on('pageerror',e=>{console.error(e.message,e.stack?.slice(0,340));errors.push(e.message);});
    page.on('request',r=>{const p=new URL(r.url()).pathname;if(p.startsWith('/api/')||p.includes('/rpc/'))rpc.push(p);});
    if(!processReport)await page.addInitScript(()=>{
      const metrics=window.probe={frames:0,clears:0,gradients:0,mutations:0};
      for(const [impl,key,stat] of [[window,'requestAnimationFrame','frames'],[CanvasRenderingContext2D.prototype,'clearRect','clears'],[CanvasRenderingContext2D.prototype,'createRadialGradient','gradients']]){
        const old=impl[key];impl[key]=function(...args){if(stat==='frames'||this.canvas.id==='atmosphere')metrics[stat]++;return old.apply(this,args);};
      }
      new MutationObserver(changes=>metrics.mutations+=changes.length).observe(document,{childList:true,attributes:true,subtree:true,characterData:true});
    });
    await page.goto(fixture.base+'/');
    if(signedIn)await page.waitForSelector('.case-select');else await page.waitForSelector('#reparty-guest');
    return {context,page,files,missing,rpc};
  }
  async function winterTheme(){
    const {context,page:p}=await open(optimized);
    try{
      await p.clock.setFixedTime(new Date(2026,11,28,12));
      await p.addInitScript(()=>{
        window.menuSounds=[];
        window.Audio=new Proxy(Audio,{construct(target,args){
          const track=Reflect.construct(target,args);
          menuSounds.push(track);
          return track;
        }});
      });
      await p.reload();
      await p.waitForSelector('#studio-snow-toggle[aria-pressed=true]');
      const playing=suffix=>p.waitForFunction(suffix=>{
        const music=menuSounds.filter(el=>el.dataset.sound==='music');
        return music.length===1&&music[0].loop&&!music[0].paused&&
          music[0].currentSrc.endsWith(suffix)&&music[0].currentTime>0&&music[0].volume>0;
      },suffix);
      const track='-shelf-winter-ambience.mp3';
      assert.equal(await p.evaluate(()=>menuSounds.every(el=>el.paused)),true);
      await p.keyboard.press('Shift');
      await playing(track);
      await p.locator('#studio-snow-toggle').click();
      await playing('/audio/ambient-music.mp3');
      // A quick reversal must cancel the pending fade and leave one track playing.
      await p.evaluate(()=>{repoWinter.setEnabled(true);repoWinter.setEnabled(false)});
      await p.waitForTimeout(250);
      await playing('/audio/ambient-music.mp3');
      await p.locator('#studio-snow-toggle').click();
      await playing(track);
      const newYearTrack='-shelf-newyear.mp3';
      await p.clock.setFixedTime(new Date(2027,0,1,0,0,0));
      await p.evaluate(()=>dispatchEvent(new Event('focus')));
      await playing(newYearTrack);
      assert.equal(await p.locator('#repo-new-year b').textContent(),'Happy New Year');
      assert.equal(await p.locator('#studio-snow:not([hidden])').count(),0);
      await p.locator('#studio-fireworks canvas:visible').first().waitFor();
      await p.getByRole('button',{name:'New Year fireworks'}).click();
      await playing('/audio/ambient-music.mp3');
      assert.equal(await p.locator('#studio-fireworks').count(),0);
      await p.getByRole('button',{name:'New Year fireworks'}).click();
      await playing(newYearTrack);
      await p.clock.setFixedTime(new Date(2027,0,2,12));
      await p.evaluate(()=>dispatchEvent(new Event('focus')));
      await playing('/audio/ambient-music.mp3');
      assert.equal(await p.locator('#studio-snow-toggle').count(),0);
      assert.equal(await p.locator('#studio-fireworks, #repo-new-year').count(),0);
      await p.evaluate(()=>accountMenu.open({tab:'settings'}));
      await p.locator('#repo-christmas-theme[aria-checked=false]').click();
      await playing(track);
      await p.locator('#repo-newyear-theme[aria-checked=false]').click();
      await playing(newYearTrack);
      assert.equal(await p.locator('#repo-christmas-theme').getAttribute('aria-checked'),'false');
      await p.goto(fixture.base+'/');
      await p.waitForFunction(()=>window.repoWinter?.theme==='newyear');
      await p.locator('#repo-new-year').waitFor();
      assert.equal(await p.locator('#repo-new-year b').textContent(),'Happy New Year');
      assert.equal(await p.locator('#studio-snow-toggle').count(),0);
      console.log('PASS seasonal music, fireworks, quick toggles, January reset and Settings opt-in');
    }finally{await context.close();}
  }
  async function measure(file,label,i){
    const {context,page:p,files,missing,rpc}=await open(file);
    try{
      const client=await context.newCDPSession(p);
      await client.send('Performance.enable');
      const metrics=async()=>Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
      async function sample(ms){
        await p.evaluate(()=>{for(const k in probe)probe[k]=0;});
        const a=await metrics();await p.waitForTimeout(ms);const b=await metrics();
        const dt=b.Timestamp-a.Timestamp;
        const rate=key=>+((b[key]-a[key])*1000/dt).toFixed(2);
        const visible=await p.evaluate(()=>({...probe,running:document.getAnimations().filter(a=>a.playState==='running').map(a=>a.animationName)}));
        return {duration:+dt.toFixed(2),threadMsPerSec:rate('ThreadTime'),taskMsPerSec:rate('TaskDuration'),scriptsMsPerSec:rate('ScriptDuration'),styleCount:b.RecalcStyleCount-a.RecalcStyleCount,heapMiB:+(b.JSHeapUsedSize/1048576).toFixed(1),...visible};
      }
      assert.equal(await p.locator('.case-select').count(),8);
      await p.waitForTimeout(1500);
      assert.deepEqual([...missing],[]);
      assert.deepEqual(await p.locator('#case-stack img').evaluateAll(imgs=>imgs.filter(img=>!img.naturalWidth).map(img=>img.src)),[]);
      if(process.env.PORTAL_SCREENSHOTS)await p.screenshot({path:path.join(process.env.PORTAL_SCREENSHOTS,label+'-shelf.png')});
      const entry={label,i,requests:[...files.keys()].filter(n=>/\.(js|css)$/.test(n)).length,
        imageBytes:[...files].filter(([n])=>/\.(png|jpg|webp|svg)$/.test(n)).reduce((n,[,size])=>n+size,0),
        audioFiles:[...files.keys()].filter(n=>/\.(mp3|wav)$/.test(n)).length,missing:[...missing],
        frameRequests:rpc.filter(p=>p.endsWith('frame-rewards')).length};
      entry.idle=await sample(Number(seconds)*1000);
      console.log(JSON.stringify({...entry,phase:'idle'}));
      if(label==='after'){
        assert.equal(entry.idle.clears,0);
        const snow=await p.locator('#studio-snow:not([hidden])>div').count();
        assert.ok(snow===0 || snow===2);
        assert.deepEqual(entry.idle.running,Array(snow).fill('studio-snow-fall'));
        assert.ok(!files.has('/original-case-assets/open-case-stage-v3.png'));
      }
      if(label==='after' && await p.locator('#dashboard.studio').count()) {
        assert.equal(entry.frameRequests,0);
        assert.equal(await p.evaluate(()=>typeof window.repoFrames),'undefined');
      }
      if(label==='after')assert.ok(entry.imageBytes<7000000);
      if(i>0){results.push(entry);return;}
      await p.evaluate(()=>window.repoReparty.open());
      await p.waitForSelector('#repo-reparty[open] iframe');
      await p.waitForSelector('.repo-reparty-opening',{state:'detached'});
      await p.waitForTimeout(400);
      await p.evaluate(()=>{
        const child=document.querySelector('#repo-reparty iframe').contentWindow;
        window.sendSample=position=>child.sample({position,active:true,title:'Fixture',room:'Test',playing:true,connected:true,canControl:true,volume:63,roomId:'0123456789ab',duration:100});
        window.sendSample(0);
      });
      await p.waitForFunction(()=>repoMedia.getState().reparty.active);
      await p.waitForTimeout(600);
      await p.evaluate(()=>{let i=0;const timer=setInterval(()=>{sendSample(++i);if(i===20)clearInterval(timer);},65);});
      entry.samples=await sample(1800);
      assert.equal(await p.evaluate(()=>repoMedia.getState().reparty.position),20);
      await p.evaluate(()=>window.repoMedia.openSettings());
      assert.equal(await p.locator('.repo-media-volume input').inputValue(),'63');
      await p.evaluate(()=>{document.querySelector('#repo-media-settings').close();repoReparty.close();});
      await p.evaluate(()=>{document.documentElement.dataset.repoPortalVisible='false';dispatchEvent(new CustomEvent('repo-launcher-portal-visibility',{detail:{visible:false}}));});
      await p.waitForTimeout(600);
      entry.covered=await sample(1400);
      if(label==='after'){
        assert.equal(entry.covered.clears,0);
        // Plain launcher blur sends the same event. Only the home snow may continue.
        assert.deepEqual(entry.covered.running,entry.idle.running);
      }
      await p.evaluate(()=>{document.documentElement.dataset.repoPortalVisible='true';dispatchEvent(new CustomEvent('repo-launcher-portal-visibility',{detail:{visible:true}}));});
      await p.getByRole('button',{name:'Select Morogue',exact:true}).focus();
      await p.locator('#open-selected').click();
      await p.waitForFunction(()=>!document.querySelector('#dashboard').classList.contains('home-mode'));
      await p.waitForTimeout(650);
      assert.ok(files.has('/original-case-assets/open-case-stage-v3.png'));
      await p.locator('#case-preview').hover();
      await p.waitForFunction(()=>Number(document.querySelector('#disc-spin').dataset.speed)>10);
      if(label==='before')await p.mouse.move(1,1);
      await p.waitForFunction(()=>Number(document.querySelector('#disc-spin').dataset.speed)===0);
      await p.mouse.move(1,1);
      if(label==='after'){
        await p.locator('[data-shot]').first().click();
        await p.waitForSelector('#gallery[open]');
        await p.keyboard.press('Escape');
        await p.waitForSelector('#gallery',{state:'hidden'});
      }
      entry.playToFrameMs=await p.evaluate(()=>new Promise(resolve=>{
        const start=performance.now();
        const observer=new MutationObserver(()=>{if(document.querySelector('#repo-web-game iframe')){observer.disconnect();resolve(Math.round(performance.now()-start));}});
        observer.observe(document.getElementById('repo-web-game'),{childList:true});
        document.querySelector('[data-note="Play"]').click();
      }));
      if(label==='after')assert.ok(entry.playToFrameMs<1500);
      await p.waitForSelector('#repo-web-game .game-intro',{state:'detached'});
      await p.getByRole('button',{name:'Exit game'}).click();
      await p.waitForSelector('#repo-web-game',{state:'hidden'});
      if(label==='after'){
        assert.equal(await p.locator('#dashboard').evaluate(d=>d.inert),false);
        await p.evaluate(()=>repoCollection.open());
        await p.evaluate(()=>repoMessaging.open());
        await p.waitForSelector('#repo-messages[open]');
        await p.waitForSelector('.repo-wibs-opening',{state:'detached'});
        await p.evaluate(()=>repoMessaging.close());
        await p.evaluate(()=>repoReparty.open());
        assert.equal(await p.locator('.repo-reparty-opening').count(),0);
      }
      results.push(entry);
      console.log(JSON.stringify({label,phase:'interaction',samples:entry.samples,covered:entry.covered,playToFrameMs:entry.playToFrameMs}));
    }finally{await context.close();}
  }
  async function combined(dir,file=optimized){
    const {context,page}=await open(file);
    const {fixture:room}=require('./test-reparty-low-power.cjs');
    try{
      const label=file===optimized?'after':'before';
      async function record(state){
        const sample=await require('./portal-process-usage.cjs')(browser,Number(seconds));
        const entry={label,state,...sample};
        results.push(entry);
        console.log(JSON.stringify(entry));
        fs.writeFileSync(processReport,JSON.stringify(results,null,2));
      }
      if(processReport)await record('collection');
      await page.route(fixture.base+'/**',async route=>{
        const req=route.request(),u=new URL(req.url());
        if(req.frame()===page.mainFrame())return route.fallback();
        const name=u.pathname==='/reparty/'?'/reparty/index.html':u.pathname;
        if(name==='/vendor/supabase.js')return route.fulfill({contentType:'text/javascript',body:'('+room.toString()+')()'});
        if(name==='/api/reparty-profiles'){
          const profiles=u.searchParams.get('ids').split(',').map(user_id=>({user_id,frame_id:'ember-crown'}));
          return route.fulfill({json:{profiles}});
        }
        for(const sub of file===optimized?['optimized','live']:['live']){
          const src=pathFor(path.join(dir,sub),name);
          if(src)return route.fulfill({path:src});
        }
        return route.fallback();
      });
      await page.evaluate(()=>repoReparty.open());
      const f=await page.locator('#repo-reparty iframe').elementHandle();
      const player=await f.contentFrame();
      await player.waitForFunction(()=>window.repoRepartyPlayer?.getState().listening);
      const studio=file===optimized && await player.locator('html.studio').count()>0;
      await player.waitForFunction(selector=>document.querySelectorAll(selector).length===4,
        studio?'#participants .watch-ring:not([hidden])':'.person .repo-avatar-frame img');
      if(studio) {
        assert.equal(await player.locator('.repo-avatar-frame,.has-avatar-frame').count(),0);
        assert.equal(await player.locator('#studioCaptions').getAttribute('aria-pressed'),'false');
        assert.equal(await player.evaluate(()=>testRoom.playerVars.controls),0);
        assert(await player.locator('#screenShield').isHidden());
        assert.equal(await player.locator('#studioQuality').textContent(),'720p');
      }
      await page.waitForFunction(()=>repoReparty.getState().active);
      await page.waitForSelector('.repo-reparty-opening',{state:'detached'});
      if(processReport){
        await record('reparty');
        assert.ok(await player.evaluate(()=>repoRepartyPlayer.getState().listening));
        return;
      }
      if(process.env.PORTAL_SCREENSHOTS)await page.screenshot({path:path.join(process.env.PORTAL_SCREENSHOTS,'room.png')});
      await page.evaluate(()=>repoReparty.close());
      await player.waitForFunction(()=>document.documentElement.dataset.repoPortalVisible==='false');
      assert.equal(await player.evaluate(()=>repoRepartyPlayer.getState().listening),true);
      await page.evaluate(()=>repoReparty.open());
      await player.waitForFunction(()=>document.documentElement.dataset.repoPortalVisible==='true');
      await page.evaluate(()=>{document.documentElement.dataset.repoPortalVisible='false';});
      await player.waitForFunction(()=>document.documentElement.dataset.repoPortalVisible==='false');
      if(studio) {
        await player.waitForFunction(()=>document.getAnimations().every(a=>
          a.playState!=='running' || a.effect.getTiming().iterations!==Infinity));
      }
      await page.evaluate(()=>repoReparty.command('mute'));
      await page.waitForFunction(()=>repoReparty.getState().muted);
      await page.evaluate(()=>{document.documentElement.dataset.repoPortalVisible='true';repoReparty.command('leave');});
      await page.waitForFunction(()=>!repoReparty.getState().active);
      await page.evaluate(()=>repoReparty.close());
      if(studio) {
        assert.equal(await page.locator('.repo-avatar-frame,.has-avatar-frame').count(),0);
        assert.equal(await page.evaluate(()=>typeof window.repoFrames),'undefined');
        console.log('PASS integrated player, four watch rings, viewer controls, close, resume, launcher visibility, mute and leave');
        return;
      }
      // Older collection builds still display frames and expose their preview.
      await page.evaluate(()=>{
        const box=document.createElement('div');
        box.id='frame-preview-test';
        box.style.cssText='position:fixed;left:100px;top:100px;width:38px;height:38px';
        box.innerHTML=repoFrames.markup('ember-crown');
        document.body.append(box);repoFrames.hydrate(box);
      });
      await page.waitForFunction(()=>document.querySelector('#frame-preview-test img').naturalWidth>0);
      const preview=page.locator('#frame-preview-test canvas');
      assert.equal(await preview.evaluate(c=>c.width),1);
      await page.locator('#frame-preview-test').evaluate(el=>{el.style.width=el.style.height='150px';});
      await page.waitForFunction(()=>document.querySelector('#frame-preview-test canvas').width===320);
      const first=await preview.evaluate(c=>c.toDataURL());
      await page.waitForTimeout(250);
      assert.notEqual(await preview.evaluate(c=>c.toDataURL()),first);
      await page.locator('#frame-preview-test').evaluate(el=>el.remove());
      console.log('PASS integrated player, four frames, close, resume, launcher visibility, mute and leave');
    } finally {await context.close();}
  }
  try{
    if(processReport){
      assert.ok(process.env.PORTAL_REPARTY,'Supply PORTAL_REPARTY for combined process tests');
      for(let i=0;i<Number(runs);i++){
        for(const file of i%2?[optimized,base]:[base,optimized]){
          if(results.length){await browser.close();browser=await launch();}
          await combined(process.env.PORTAL_REPARTY,file);
        }
      }
      assert.deepEqual(errors,[]);
      console.log('PASS collection and integrated room process measurements');
      return;
    }
    if(process.env.PORTAL_REPARTY)await combined(process.env.PORTAL_REPARTY);
    await winterTheme();
    for(let i=0;i<Number(runs);i++){
      const cases=[[base,'before'],[optimized,'after']];
      for(const [file,label] of i%2?cases.reverse():cases)await measure(file,label,i);
    }
    const guest=await open(optimized,false);
    assert.equal(await guest.page.locator('.case-select').count(),0);
    assert.equal(await guest.page.locator('#reparty-guest').getAttribute('href'),'/reparty/?guest=1');
    await guest.context.close();
    const reduced=await open(optimized,true,true);
    await reduced.page.setViewportSize({width:390,height:844});
    await reduced.page.locator('#open-selected').click();
    await reduced.page.waitForSelector('#dashboard:not(.home-mode)');
    assert.equal(await reduced.page.locator('#dashboard').getAttribute('data-open-game'),'craftydd');
    await reduced.context.close();
    assert.deepEqual(errors,[]);
    if(process.env.PORTAL_REPORT&&results.length)fs.writeFileSync(process.env.PORTAL_REPORT,JSON.stringify(results,null,2));
    if(results.length)console.log('PASS idle, playback state, covered portal, disc, gallery, game launch and exit, guest login, mobile and reduced motion');
  }finally{await browser.close();await fixture.close();}
}
run().catch(e=>{console.error(String(e.stack||e).slice(0,1600));process.exitCode=1;});
