'use strict';
const {_electron}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{const profile=await fs.mkdtemp(path.join(root,'qa/media-controls-')),env={...process.env,REPO_LAUNCHER_FIXTURES:'1',REPO_LAUNCHER_HIDDEN_TEST:'1',REPO_LAUNCHER_TEST_PROFILE:profile};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:require('electron'),args:[root],env});try{const shell=await app.firstWindow();await shell.waitForFunction(()=>window.repoLauncher);let portal;for(let i=0;i<200;i++){portal=app.context().pages().find(p=>p.url().startsWith('https://repocompany.uk/'));if(portal)break;await new Promise(r=>setTimeout(r,50));}assert(portal);await portal.locator('#sign-in').evaluate(n=>n.click());await shell.evaluate(()=>repoLauncher.refresh());
 await portal.evaluate(()=>{window.__controls=[];addEventListener('repo-media-control',e=>__controls.push(e.detail));window.__media={reparty:{open:false,active:true,playing:true,paused:false,muted:false,canControl:true,canVolume:true,connected:true,volume:70,title:'Forest radio',room:'The lounge'},voice:{active:true,muted:false,deafened:false,canMute:true,canDeafen:true,name:'Wibs'}};window.repoReparty={open(){__media.reparty.open=true;dispatchEvent(new CustomEvent('repo-media-state',{detail:__media}));}};dispatchEvent(new CustomEvent('repo-media-state',{detail:__media}));});
 assert.equal(await portal.evaluate(()=>document.documentElement.dataset.repoSunoPlayback),'true');await portal.evaluate(()=>{__media.reparty.suno={id:'c72dcf81-5611-4c75-9a62-07a9c9e51fa8',position:25,sampledAt:Date.now(),playing:true};dispatchEvent(new CustomEvent('repo-media-state',{detail:__media}));});await shell.waitForFunction(async()=>(await repoLauncher.getState()).media.reparty.suno?.position===25);await shell.getByRole('button',{name:'Pause Reparty for me',exact:true}).waitFor();await shell.getByRole('button',{name:'Pause Reparty for me',exact:true}).click();await portal.waitForFunction(()=>__controls.some(c=>c.action==='reparty-pause'));
 const mark=shell.locator('.companion-toolbar .reparty-mark');
 await mark.waitFor({state:'visible'});
 assert.deepEqual(await mark.evaluate(el=>{
   const svg=el.shadowRoot.querySelector('.ag-logo');
   const box=svg.getBoundingClientRect();
   return [box.width,box.height,svg.querySelectorAll('mask circle').length];
 }),[21,21,2]);
 await mark.evaluate(el=>el.parentElement.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'})));
 await mark.evaluate(async el=>{
   const animations=el.shadowRoot.querySelector('.ag-core').getAnimations();
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
     if(animations.length!==1||animations[0].effect.getTiming().duration!==450)throw Error('Expected Afterglow hover');
     await animations[0].finished;
   }
 });
 await shell.waitForFunction(()=>document.querySelector('.reparty-mark').dataset.animating==='false');
 assert.equal(await mark.evaluate(el=>el.shadowRoot.querySelector('svg').getAnimations({subtree:true}).length),0);
 await shell.getByRole('slider',{name:'Reparty volume'}).fill('28');await portal.waitForFunction(()=>__controls.some(c=>c.action==='reparty-volume'&&c.value===28));
 await shell.getByRole('button',{name:'Skip track for everyone',exact:true}).click();await portal.waitForFunction(()=>__controls.some(c=>c.action==='reparty-next'));
 await portal.evaluate(()=>{__media.reparty.paused=true;dispatchEvent(new CustomEvent('repo-media-state',{detail:__media}));});await shell.getByRole('button',{name:'Resume Reparty for me',exact:true}).click();await portal.waitForFunction(()=>__controls.filter(c=>c.action==='reparty-pause').length===2);
 await shell.getByRole('button',{name:'Leave Reparty room',exact:true}).click();await portal.waitForFunction(()=>__controls.some(c=>c.action==='reparty-leave'));assert.equal((await shell.evaluate(()=>repoLauncher.getState())).media.voice.active,true);
 for(const [name,action]of [['Mute microphone','wibs-mute'],['Deafen Wibs','wibs-deafen'],['Leave Wibs call','wibs-leave']]){await shell.getByRole('button',{name,exact:true}).click();await portal.waitForFunction(a=>__controls.some(c=>c.action===a),action);}
 await assert.rejects(shell.evaluate(()=>repoLauncher.mediaControl('execute','not allowed')),/Invalid audio control/);
 await shell.getByRole('button',{name:'Reparty · Forest radio',exact:true}).click();await portal.waitForFunction(()=>__media.reparty.open);const state=await shell.evaluate(()=>repoLauncher.getState());assert.equal(state.media.reparty.open,true);assert.equal(state.media.voice.active,true);assert.equal(state.media.reparty.title,'Forest radio');
 await portal.evaluate(()=>dispatchEvent(new Event('repo-collection-open')));await shell.waitForFunction(async()=>(await repoLauncher.getState()).view==='home');await portal.waitForFunction(()=>location.hash==='#collection');assert.equal((await shell.evaluate(()=>repoLauncher.getState())).media.reparty.active,true);
 await portal.evaluate(()=>{
   window.__sections=[];
   window.__controls=[];
   window.repoReparty.close=()=>{__media.reparty.open=false;dispatchEvent(new CustomEvent('repo-media-state',{detail:__media}));};
   window.repoMessaging={close() {window.__inbox=false;}};
   window.accountMenu={
     open({tab}){window.__profile=true;__sections.push(tab);location.hash='#account/'+tab;},
     close(){window.__profile=false;}
   };
   window.repoCollection={open(){
     repoReparty.close();accountMenu.close();__sections.push('home');location.hash='#collection';
     dispatchEvent(new Event('repo-collection-open'));
   }};
   window.__inbox=true;
 });
 assert.equal(await portal.evaluate(()=>document.documentElement.dataset.repoTitlebarNavigation),'true');
 const titleButton=name=>shell.locator('.titlebar').getByRole('button',{name,exact:true});
 const home=titleButton('Home · Collection');
 assert.equal(await home.getAttribute('title'),'Home · Collection');
 assert.equal(await home.locator('svg[aria-hidden=true] path').count(),1);
 assert.equal(await home.evaluate(b=>b===b.parentElement.firstElementChild),true);
 await titleButton('Open profile').click();
 await portal.waitForFunction(()=>window.__profile&&!window.__inbox&&!__media.reparty.open&&location.hash==='#account/profile',null,{timeout:5000});
 assert.equal((await shell.evaluate(()=>repoLauncher.getState())).view,'account');
 await titleButton('Reparty · Forest radio').click();
 await portal.waitForFunction(()=>!window.__profile&&__media.reparty.open);
 await home.click();
 await portal.waitForFunction(()=>!__media.reparty.open&&location.hash==='#collection');
 await home.press('Enter');
 await portal.waitForFunction(()=>__sections.length===3);
 assert.deepEqual(await portal.evaluate(()=>__sections),['profile','home','home']);
 assert.deepEqual(await portal.evaluate(()=>__controls),[]);
 const background=await shell.evaluate(()=>repoLauncher.getState());
 assert.equal(background.view,'home');
 assert.equal(background.media.reparty.active,true);
 assert.equal(background.media.reparty.suno.playing,true);
 assert.equal(background.media.voice.active,true);
 await shell.setViewportSize({width:1050,height:700});assert.equal(await shell.locator('.titlebar').evaluate(e=>e.scrollWidth>e.clientWidth),false);
 const screenshot=await app.evaluate(async({webContents})=>{const wc=webContents.getAllWebContents().find(w=>w.getURL()==='repo-launcher://app/index.html');return wc?(await wc.capturePage()).toPNG().toString('base64'):null;});if(screenshot)await fs.writeFile(path.resolve(root,'qa/reparty-launcher-controls.png'),Buffer.from(screenshot,'base64'));
 await portal.locator('#sign-out').evaluate(n=>n.click());await shell.evaluate(()=>repoLauncher.refresh());await shell.locator('.companion-toolbar').waitFor({state:'hidden'});console.log('PASS: native isolated IPC, titlebar Home by mouse and keyboard, personal playback and Wibs controls, volume, rejection of unknown commands, open Reparty, compact layout and sign-out.');
 }finally{await app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
