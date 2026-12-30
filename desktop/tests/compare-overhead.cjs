'use strict';
const { _electron } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs/promises'), path = require('node:path');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const baseline=process.argv[2]&&path.resolve(process.argv[2]);
const output=path.resolve(process.argv[3]||path.join(__dirname,'../qa/launcher-overhead.json'));
if(!baseline)throw Error('Supply the desktop directory of a clean 0.1.41 checkout.');
async function bench(root) {
  const profile = await fs.mkdtemp(path.join(require('node:os').tmpdir(),'repo-perf-'));
  const env = { ...process.env, REPO_LAUNCHER_FIXTURES:'1', REPO_LAUNCHER_HIDDEN_TEST:'1', REPO_LAUNCHER_TEST_PROFILE:profile };
  delete env.ELECTRON_RUN_AS_NODE;
  const app=await _electron.launch({executablePath:require('electron'),args:[root, '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'],env});
  try{
    const shell=await app.firstWindow();await shell.waitForFunction(()=>window.repoLauncher, null, {timeout:5000});
    await shell.waitForFunction(async()=> (await repoLauncher.getState()).portalReady);
    let portal;
    for(let i=0;i<100&&!portal;i++) {portal=app.context().pages().find(p=>p.url().startsWith('https://repocompany.uk/'));await wait(50);}
    assert.ok(portal, JSON.stringify(app.context().pages().map(p=>p.url())));
    await portal.locator('#sign-in').evaluate(n=>n.click());
    await shell.evaluate(()=>repoLauncher.refresh());
    await portal.evaluate(()=>{
      const dialog=document.createElement('dialog');
      dialog.id='account-menu';
      dialog.innerHTML='<nav class="account-tabs"><button data-tab="profile" role="tab">Profile</button></nav><footer class="account-footer"></footer>';
      document.body.append(dialog);
      window.__media={reparty:{open:false,active:true,playing:true,canControl:true,connected:true,volume:44,title:'Fixture room'},voice:{active:false}};
      window.tick=position=>{
        __media.reparty.suno={id:'c72dcf81-5611-4c75-9a62-07a9c9e51fa8',position,sampledAt:Date.now(),playing:true};
        dispatchEvent(new CustomEvent('repo-media-state',{detail:__media}));
      };
      tick(0);
    });
    await portal.waitForFunction(()=>document.getElementById('launcher-library-panel'));
    await wait(700);
    const qa = {hidden:await portal.locator('#launcher-library-panel img').count()};
    const requests=()=>app.evaluate(()=>globalThis.__repoLauncherTestServices.stats.requests);
    const art=async()=>[...new Set((await requests()).filter(url=>url.includes('/account-assets/')||url.includes('/original-case-assets/')))];
    qa.hiddenArtworkRequests=(await art()).length;
    await shell.evaluate(()=>{window.__samples=0;window.__unsub=repoLauncher.onState(()=>__samples++);});
    const cpu=()=>app.evaluate(({app,webContents})=>{
      const ids = new Set(webContents.getAllWebContents().filter(w=>w.getURL().startsWith('repo-launcher://app/index.html')||w.getURL().startsWith('https://repocompany.uk/')).map(w=>w.getOSProcessId()));
      return Object.fromEntries(app.getAppMetrics().filter(r=>r.type==='Browser'||ids.has(r.pid)).map(r=>[r.pid,r.cpu.cumulativeCPUUsage]));
    });
    const start=await cpu(), started=performance.now();
    for (let i=1;i<=20;i++){await portal.evaluate(i=>tick(i),i);await wait(125);}
    await wait(320);
    const end=await cpu();
    assert.equal(Object.keys(start).length,3);
    assert.deepEqual(Object.keys(start),Object.keys(end));
    assert.ok(Object.keys(start).every(pid=>end[pid]>=start[pid]),JSON.stringify({start,end}));
    qa.sampleCpuMs=Math.round(1000*Object.keys(start).reduce((sum,pid)=>sum+end[pid]-start[pid],0));
    qa.wallMs=Math.round(performance.now()-started);
    qa.stateBroadcasts=await shell.evaluate(()=>__samples);
    qa.lastPosition=await shell.evaluate(async()=>(await repoLauncher.getState()).media.reparty.suno.position);
    const req=(await requests()).length;
    for(let i=0;i<5;i++) {
      await portal.evaluate(()=>dispatchEvent(new Event('repo-account-state')));
      await wait(320);
    }
    qa.accountChecks=(await requests()).slice(req).filter(url=>url.endsWith('/api/dashboard/identity')||url.endsWith('/api/dashboard/state')||url.endsWith('/auth/v1/user')).length;
    await portal.evaluate(()=>{document.querySelector('#account-menu').showModal();document.querySelector('#launcher-library-tab').click();});
    await portal.waitForFunction(()=>document.querySelectorAll('#launcher-library-panel img').length===6);
    qa.open=await portal.locator('#launcher-library-panel img').count();
    await wait(500);
    qa.openArtworkRequests=(await art()).length;
    assert.equal(qa.open,6);
    await portal.evaluate(()=>{document.getElementById('sign-out').click();dispatchEvent(new Event('repo-account-state'));});
    await shell.waitForFunction(async()=> (await repoLauncher.getState()).account.status==='signed-out',null,{timeout:4000});
    qa.signedOut=true;
    return qa;
  } finally {
    await app.close();
    await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
  }
}
(async()=>{
  await fs.mkdir(path.dirname(output),{recursive:true});
  const report=[];
  for(let i=0; i<3; i++){
    const results={};
    for(const name of (i%2?['after','before']:['before','after'])){
      results[name]=await bench(name==='before'?baseline:path.resolve(__dirname,'..'));
      console.log(i,name,results[name]);
    }
    report.push(results);
    assert.equal(results.after.accountChecks,0);
    assert.equal(results.after.hiddenArtworkRequests,0);
    assert.equal(results.after.lastPosition,20);
    await fs.writeFile(output,JSON.stringify(report,null,2));
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
