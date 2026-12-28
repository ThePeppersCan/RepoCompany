'use strict';
const {execFileSync}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
const assert=require('node:assert/strict');

// Only sample processes from this isolated browser. Private bytes are committed
// memory, not resident RAM. GPU process CPU time excludes GPU hardware time.
module.exports=async function usage(browser,seconds){
  const session=await browser.newBrowserCDPSession();
  const processes=async()=>new Map((await session.send('SystemInfo.getProcessInfo')).processInfo
    .filter(p=>Number.isSafeInteger(p.id)&&p.id>0).map(p=>[p.id,p]));
  try{
    await wait(2200);
    const before=await processes(),start=performance.now();
    await wait(seconds*1000);
    const after=await processes(),duration=(performance.now()-start)/1000;
    const ids=[...before.keys()].filter(id=>after.has(id));
    assert.ok(ids.some(id=>after.get(id).type==='renderer'));
    const cpu={};
    for(const id of ids){
      const {type,cpuTime}=after.get(id);
      cpu[type]=(cpu[type]||0)+(cpuTime-before.get(id).cpuTime)*1000/duration;
    }
    const cpuMsPerSecond=Math.round(Object.values(cpu).reduce((a,b)=>a+b,0));
    const byProcessType=Object.fromEntries(Object.entries(cpu).map(([key,value])=>[key,Math.round(value)]));
    const command='$ErrorActionPreference="Stop"; (Get-Process -Id '+ids.join(',')+' | Measure-Object PrivateMemorySize64 -Sum).Sum';
    const bytes=Number(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{encoding:'utf8',windowsHide:true}));
    assert.ok(bytes>0);
    return {seconds:+duration.toFixed(2),cpuMsPerSecond,privateMiB:Math.round(bytes/1048576),byProcessType,
      stableProcesses:ids.length,started:after.size-ids.length,exited:before.size-ids.length};
  }finally{await session.detach();}
};
