'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

for (const native of [true, false]) {
  test('brand keeps one pending frame across visibility changes using '+(native?'video callbacks':'animation frames'), () => {
    const callbacks = new Map();
    let next = 0, time = 0, seeks = 0;
    const request = fn => { callbacks.set(++next, fn); return next; };
    const cancel = id => callbacks.delete(id);
    const video = Object.assign(new EventTarget(), {
      play:async()=>{}, pause(){}, setAttribute(){}, removeAttribute(){}, load(){}, remove(){},
      readyState:1
    });
    Object.defineProperty(video,'currentTime',{get:()=>time, set:t=>{time=t; seeks++;}});
    if(native) Object.assign(video,{requestVideoFrameCallback:request,cancelVideoFrameCallback:cancel});
    const canvas = {setAttribute(){},getContext(){return {};},remove(){}};
    const document = Object.assign(new EventTarget(),{
      documentElement:{dataset:{}}, createElement:tag=>tag==='video'?video:canvas, querySelector:()=>null
    });
    const window = new EventTarget();
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../renderer/brand-motion.js'),'utf8'),{
      window, document, AbortController, matchMedia:()=>new EventTarget(),
      requestAnimationFrame:request, cancelAnimationFrame:cancel, clearTimeout
    });
    const rig = window.repoGlass.create({append(){},classList:{remove(){}}});
    rig.setActive(true);
    for(let i=0;i<10;i++){
      document.hidden=true;
      document.dispatchEvent(new Event('visibilitychange'));
      assert.equal(callbacks.size,0);
      document.hidden=false;
      document.dispatchEvent(new Event('visibilitychange'));
      assert.equal(callbacks.size,1);
      const [id,draw]=callbacks.entries().next().value;
      callbacks.delete(id);
      draw();
      assert.equal(callbacks.size,1);
    }
    time=1;
    for(let i=0;i<30;i++) rig.setActive(false);
    assert.equal(callbacks.size,0);
    assert.equal(seeks,1);
    rig.setActive(true);
    rig.destroy();
    assert.equal(callbacks.size,0);
  });
}
