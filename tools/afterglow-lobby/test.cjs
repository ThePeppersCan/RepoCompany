'use strict';
// node test.cjs <private-build-dir> <studio-public-root> [desktop phone ...]
// Exercise the packaged player in offline Chromium with synthetic rooms.
const {chromium}=require('playwright');
const {open,load,ids,origin}=require('./fixture.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [directory,routes,...chosen]=process.argv.slice(2);
assert(directory&&routes,'Pass a build directory and the public Studio asset root.');
const app=load(directory,routes);
const output=path.join(directory,'lobby-tests');
fs.mkdirSync(output,{recursive:true});
const cases=[
 ['desktop',1440,900],['phone',390,844],['small',320,568],['phone-wide',844,390],
 ['guest-phone',390,844],['guest-small',320,568],['guest-desktop',1280,760],
 ['embedded',1100,720],['embedded-phone',402,850],['reduced',390,844]
].map(([name,width,height])=>({name,width,height,guest:name.startsWith('guest'),embed:name.startsWith('embedded'),reduced:name==='reduced'}));
assert(chosen.every(n=>cases.some(c=>c.name===n)));
const queue=cases.filter(c=>!chosen.length||chosen.includes(c.name));
const clip=s=>s.slice(0,250);
function bounds(){
 const q=s=>document.querySelector(s),root=q('#lobby'),r=root.getBoundingClientRect(),problems=[];
 const widths={};
 const visible=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>0;
 if(r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)problems.push('lobby clipped by viewport');
 for(const s of ['html','body','#lobby','#roomDirectory','#createRoom','#joinRoom','.lobby-current','.lobby-list-heading']){
  const el=q(s);if(!el||!visible(el))continue;
  widths[s]=[el.scrollWidth,el.clientWidth];if(el.scrollWidth>el.clientWidth+1)problems.push(s+' horizontal overflow');
 }
 const items=[...root.querySelectorAll('input,button,summary')].filter(visible);
 const title=q('#lobbyTitle');
 if(!title?.textContent.trim()||!visible(title)||root.getAttribute('aria-labelledby')!=='lobbyTitle')problems.push('missing dialog title');
 for(const el of items){
  const id=el.id||el.getAttribute('aria-label')||el.textContent.trim(),b=el.getBoundingClientRect();
  if(b.left<r.left-1||b.right>r.right+1)problems.push(id+' beyond dialog horizontally');
  if(!b.height||(!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')&&!el.textContent.trim()&&!el.labels?.length))problems.push(id+' missing label');
 }
 for(const row of root.querySelectorAll('.input-row,.lobby-current,.lobby-list-heading,.directory-room')){
  if(!visible(row))continue;
  const kids=[...row.children].filter(visible).map(el=>el.getBoundingClientRect());
  for(let i=0;i<kids.length;i++)for(let j=0;j<i;j++){
   const a=kids[i],b=kids[j];
   if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)problems.push(row.className+' overlapping controls');
  }
 }
 return {height:root.clientHeight,content:root.scrollHeight,widths,controlCount:items.length,problems:[...new Set(problems)]};
}
async function exercise(browser,config){
 const {name,guest,embed,width,height}=config;
 const result={...config,passed:[],observed:{},layout:{},issues:[]};
 const finish=what=>result.passed.push(what);
 let stage='start',ctx,page,f,errors;
 try{
  ({ctx,page,frame:f,errors}=await open(browser,app,config));
  const el=s=>f.locator(s),room=el('#workspaceRooms'),dlg=el('#lobby'),code=el('#roomCode');
  const hit=async s=>{const target=typeof s==='string'?el(s):s;if(width<600||height<=450)await target.tap();else await target.click();};
  const settle=async()=>{await page.waitForTimeout(config.reduced?60:245);await f.evaluate(()=>document.fonts.ready);};
  const wait=async(fn,arg)=>f.waitForFunction(fn,arg,{timeout:4500});
  const callList=action=>f.evaluate(action=>qaLobby.calls.filter(c=>c.action===action),action);
  const callCount=async action=>(await callList(action)).length;
  const mutate=values=>f.evaluate(values=>Object.assign(qaLobby,values)&&null,values);
  const failNext=(action,message)=>mutate({fail:{action,message}});
  const state=()=>f.evaluate(()=>{const {active,roomId,room,playing,title}=repoRepartyPlayer.getState();return {active,roomId,room,playing,title};});
  const shot=kind=>page.screenshot({path:path.join(output,name+'-'+kind+'.jpg'),quality:90,scale:'css'});
  const checkLayout=async kind=>{
   const info=await f.evaluate(bounds);result.layout[kind]=info;
   if(info.problems.length)result.issues.push(kind+': '+info.problems.join(', '));
  };
  const checkRoom=async(id,title)=>{
   await wait(({id,title})=>{const s=repoRepartyPlayer.getState();return s.active&&s.roomId===id&&s.room===title&&
    document.querySelector('#workspaceRoomName').textContent===title&&!document.querySelector('#lobby').open;},{id,title});
   const url=new URL(f.url());assert.equal(url.searchParams.get('room'),id);assert.equal(url.searchParams.get(guest?'guest':'embedded'),'1');
  };
  const ready=async()=>{
   await wait(()=>document.querySelector('#lobby').open&&!document.querySelector('#refreshRooms').disabled&&document.querySelectorAll('#roomDirectory .directory-room').length===4);
  };
  const enter=async()=>{
   await hit(room);await ready();
   assert.equal(await el('#createRoom').isVisible(),!guest,'create form permission');
   assert.equal(await dlg.evaluate(n=>n.contains(document.activeElement)),true,'focus not inside room modal');
  };
  const showCode=async()=>{
   if(!(await code.isVisible()))await hit(el('#lobby summary'));
   await code.waitFor();await code.scrollIntoViewIfNeeded();
  };
  const submitCode=async value=>{await showCode();await code.fill(value);await code.press('Enter');};
  const error=async pattern=>{
   await wait(()=>document.querySelector('#lobby').open&&document.querySelector('#lobbyError').textContent.trim().length>0);
   const msg=await el('#lobbyError').textContent();assert.match(msg,pattern);
   assert.equal(await el('#lobbyError').getAttribute('role'),'alert');return msg;
  };
  const close=async how=>{
   if(how==='escape')await page.keyboard.press('Escape');else await hit(how);
   await wait(()=>!document.querySelector('#lobby').open);
  };
  const pick=title=>dlg.getByRole('button',{name:'Join '+title,exact:true});
  const more=async()=>{
   await hit('#moreRooms');
   await wait(()=>document.querySelectorAll('#roomDirectory .directory-room').length===7);
   assert(await el('#moreRooms').isHidden());assert.equal((await callList('list')).at(-1).offset,4);
   assert.equal(await pick('Friends & family <Sunday> 🎬').count(),1,'duplicate page-boundary room');
  };
  const panelMethod=async action=>page.evaluate(action=>document.querySelector('iframe').contentWindow.postMessage({type:'repo-reparty-control',action},location.origin),action);
  await checkRoom(ids.shared,'Movie Night');
  stage='open, directory, current room & permission controls';
  if(!guest){
   await f.evaluate(()=>setScreening(true));
   await wait(()=>repoRepartyPlayer.getState().playing&&repoRepartyPlayer.getState().title==='Afterglow');
  }
  const initial=await state(),initialLeaves=await callCount('leave');
  await enter();await settle();await checkLayout('opening');await shot('opening');
  {
    assert.equal(await pick('Movie Night').count(),0);
    assert.equal(await el('.directory-room.in-room').count(),1);
    assert(await el('.directory-room.in-room button').isDisabled());
    assert(await el('.directory-room.in-room').isHidden());
    assert(await el('.lobby-current #roomName').isVisible());
    assert(await el('#roomLink').isEnabled());
    assert.equal(await el('#roomDirectory .directory-room:visible').count(),3);
    finish('current pinned once with invite');
  }
  assert(await pick('Indie Weekend').isEnabled());
  assert.equal(await el('#roomName').textContent(),'Movie Night');
  assert.equal(await el('#roomDirectory .directory-room button:disabled').count(),1);
  assert.equal(await el('#roomDirectory .directory-room').count(),4);
  assert.match(await el('#roomDirectory').textContent(),/13h|13 hours?/i);
  assert.equal(await el('#roomDirectory .directory-room sunday').count(),0);
  assert.equal(await el('#roomDirectory .directory-room').last().locator('strong').textContent(),'Friends & family <Sunday> 🎬');
  assert.equal(await el('#lobby input[type=search]').count(),0);
  if(guest){assert.equal(await el('#newRoomName').isVisible(),false);assert.match(await el('#lobbyIntro').textContent(),/log in|sign in/i);}
  finish('directory and membership');
  stage='keyboard focus, shortcuts and return';
  await page.keyboard.press('Tab');assert(await dlg.evaluate(n=>n.contains(document.activeElement)));
  await page.keyboard.press('Shift+Tab');assert(await dlg.evaluate(n=>n.contains(document.activeElement)));
  if(await el('#shortcutHelp').isVisible()){
   await hit('#shortcutHelp');await el('#shortcutsDialog[open]').waitFor();await page.keyboard.press('Escape');
   await el('#shortcutsDialog').waitFor({state:'hidden'});assert(await dlg.isVisible());
  }
  await close('#lobbyBack');
  assert(await room.evaluate(n=>n===document.activeElement),'Back did not restore focus');
  assert.deepEqual(await state(),initial);
  await room.press('Enter');await ready();await close('escape');
  assert.deepEqual(await state(),initial);await enter();await close('[data-close=lobby]');
  assert.deepEqual(await state(),initial);assert.equal(await callCount('leave'),initialLeaves);
  finish('back, escape, close and playback continuity');
  stage='copy and fallback invitation';
  await enter();await hit('#roomLink');
  assert.deepEqual(await f.evaluate(()=>qaLobby.clipboard),[origin+'/Reparty?room='+ids.shared]);
  await mutate({blockCopy:true});await hit('#roomLink');await el('#inviteDialog[open]').waitFor();
  assert.equal(await el('#inviteUrl').inputValue(),origin+'/Reparty?room='+ids.shared);
  await hit('[data-close=inviteDialog]');assert(await dlg.isVisible());finish('invite and clipboard fallback');
  stage='pagination, refresh and empty directory';
  await more();await checkLayout('more');
  await mutate({empty:true});await hit('#refreshRooms');
  await wait(()=>!document.querySelector('#refreshRooms').disabled&&document.querySelectorAll('.directory-room').length===0);
  assert((await el('#roomDirectory').textContent()).trim().length>0);assert(await el('#moreRooms').isHidden());
  await mutate({empty:false});await failNext('list','Network disconnected');await hit('#refreshRooms');
  await error(/connection/i);assert(await el('#refreshRooms').isEnabled());
  await hit('#refreshRooms');await ready();
  result.observed.errorAfterListRecovery=(await el('#lobbyError').textContent()).trim();
  {assert.equal(result.observed.errorAfterListRecovery,'');finish('stale directory error cleared')}
  assert.deepEqual(await state(),initial);finish('pagination, empty list and retry');
  stage='invalid code leaves current room intact';
  const prior=await callCount('join');
  await submitCode('not a valid code');await error(/code|link/i);
  assert.equal(await callCount('join'),prior);assert.deepEqual(await state(),initial);
  await checkLayout('invalid');await shot('invalid');finish('invalid code and alert');
  stage='list join & shared room return';
  await hit(pick('Indie Weekend'));await checkRoom(ids.list,'Indie Weekend');
  await enter();
  {
   assert.equal(await el('.lobby-current #roomName').textContent(),'Indie Weekend');
   assert.equal(await pick('Indie Weekend').count(),0);
   assert.equal(await el('#roomDirectory .in-room button').getAttribute('aria-label'),'Join Indie Weekend');
   assert(await el('#roomDirectory .in-room button').isDisabled());
   finish('new room pinned after switching');
  }
  await hit(pick('Movie Night'));await checkRoom(ids.shared,'Movie Night');finish('list selection');
  stage='code and room-link parsing';
  await enter();await submitCode('  '+ids.code.toUpperCase()+'   ');await checkRoom(ids.code,'Late show');
  await enter();await submitCode('https://repocompany.uk/Reparty?room='+ids.list);await checkRoom(ids.list,'Indie Weekend');
  await enter();await submitCode('https://repocompany.uk/?reparty='+ids.shared);await checkRoom(ids.shared,'Movie Night');
  finish('code and both link formats');
  stage='missing room and recovery';
  await enter();await submitCode(ids.gone);await error(/not found/i);
  result.observed.currentAfterUnavailableCode=(await state()).roomId||null;
  {assert(await pick('Movie Night').isEnabled());assert(await el('.lobby-current').isHidden());await hit(pick('Movie Night'));await checkRoom(ids.shared,'Movie Night');
    await enter();await submitCode(ids.gone);await error(/not found/i);
    finish('previous room restored by rejoining after failed join');}
  assert(await el('#joinRoom button').isEnabled());await submitCode(ids.code);await checkRoom(ids.code,'Late show');finish('failed join retry');
  stage='join paginated room';
  await enter();await more();await hit(pick('Extra screening'));await checkRoom(ids.extra,'Extra screening');finish('join from more rooms');
  if(embed){
   stage='embedded room commands';
   await panelMethod('join-link');await ready();assert(await code.evaluate(n=>n===document.activeElement));await close('escape');
   await panelMethod('create');await ready();assert(await el('#newRoomName').evaluate(n=>n===document.activeElement));await close('escape');
   assert(await page.evaluate(()=>posts.some(list=>list.length===7&&list.some(r=>r.name==='Extra screening'))));finish('embedded commands');
  }
  if(!guest){
   stage='create rejection, recovery and double submit';
   await enter();
   const input=el('#newRoomName');assert.equal(await input.getAttribute('maxlength'),'60');
   await failNext('create','Too many requests');await input.fill('Thursday club');await input.press('Enter');await error(/wait|attempts/i);
   assert.equal((await state()).roomId,ids.extra);assert(await el('#createRoom button').isEnabled());
   const count=await callCount('create');
   await input.fill('Friday screening');await mutate({delay:{action:'create',ms:360}});
   await input.press('Enter');assert(await el('#createRoom button').isDisabled());await input.press('Enter');
   await checkRoom(ids.created,'Friday screening');const calls=await callList('create');
   assert.equal(calls.length,count+1,'duplicate creation');assert.equal(calls.at(-1).mode,'video');
   assert.equal(calls.at(-1).title,'Friday screening');finish('create, recover and suppress duplicate submit');
  }else{
   stage='guest directory, no create requests';
   assert.equal(await callCount('create'),0);assert((await callList('join')).every(c=>c.name==='reparty_guest'));finish('anonymous guest restrictions');
  }
  stage='late refresh after cancel';
  await enter();await mutate({delay:{action:'list',ms:320}});await hit('#refreshRooms');await close('#lobbyBack');
  await page.waitForTimeout(400);assert(await dlg.isHidden());await enter();await close('#lobbyBack');
  assert((await state()).active);finish('late refresh after cancel');
 }catch(e){
  result.issues.push(stage+': '+clip(e.message));if(page)await page.screenshot({path:path.join(output,name+'-issue.jpg'),quality:94}).catch(()=>{});
 }finally{
  if(ctx)await ctx.close();if(errors)result.issues.push(...errors);
 }
 console.log(result.issues.length?'FAIL':'PASS',name,result.passed.length,...result.issues);
 return result;
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--disable-background-networking','--disable-sync','--mute-audio','--host-resolver-rules=MAP * ~NOTFOUND']});
 const results=[];
 try{
  await Promise.all(Array.from({length:3},async()=>{while(queue.length)results.push(await exercise(browser,queue.shift()));}));
 }finally{await browser.close();}
 const report={worker:app.build.worker,rooms:app.build.entry,checks:results.reduce((sum,r)=>sum+r.passed.length,0),results};
 fs.writeFileSync(path.join(output,chosen.length?'focus.json':'report.json'),JSON.stringify(report,null,2)+'\n');
 console.log('Lobby',report.worker.slice(0,12),report.checks+' checks',results.length+' viewports');
 if(results.some(r=>r.issues.length))process.exitCode=1;
})().catch(e=>{console.error(e.stack?.slice(0,510));process.exitCode=1;});
