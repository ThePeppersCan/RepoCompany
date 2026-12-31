'use strict';
// No account or network. Drive the real shell with native state snapshots.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://shell.test' || !/^\/(assets\/)?[\w.-]+$/.test(url.pathname)) return route.abort();
      return route.fulfill({path:path.join(__dirname,'../renderer',url.pathname)});
    });
    await page.addInitScript(() => {
      const listeners = [];
      const state = {
        portalReady:true, entryVisible:false, account:{status:'online'}, gameVisible:true,
        activeGame:{id:'craftydd',name:'Craftydd'}, social:{unread:2,callActive:true},
        media:{reparty:{active:true,open:true,playing:true,volume:70,title:'Radio',canControl:true,canVolume:true},
          voice:{active:true,canMute:true,canDeafen:true}}
      };
      window.snapshot = state;
      window.send = () => listeners.forEach(fn => fn(structuredClone(state)));
      window.repoLauncher = {
        onState(fn) { listeners.push(fn); return () => {}; },
        getState:async () => structuredClone(state), messageAnchor:async () => {}
      };
    });
    await page.goto('https://shell.test/index.html');
    const report = await page.evaluate(async () => {
      const $ = s => document.querySelector(s);
      const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await settle();
      const mail = $('#game-messages'), rect = mail.getBoundingClientRect.bind(mail);
      let reads = 0, edits = 0;
      mail.getBoundingClientRect = () => { reads++; return rect(); };
      new MutationObserver(list => edits += list.length).observe($('.titlebar'), {attributes:true,childList:true,subtree:true});
      async function profile(sample) {
        await settle();
        reads=edits=0;
        for (let i=0;i<30;i++) { sample(i); send(); await Promise.resolve(); }
        await settle();
        return {reads,edits};
      }
      const {reparty,voice} = snapshot.media;
      const same = await profile(i => { reparty.suno={position:i}; });
      const volume = await profile(i => { reparty.volume=i; });
      snapshot.fullscreen=true;send();
      const hidden = await profile(i => {
        snapshot.social.unread=i;
        voice.muted=!!(i%2);
        reparty.title='Room '+i;
        reparty.volume=100-i;
      });
      snapshot.gameVisible=false;snapshot.messageOverlay=true;send();
      await settle();
      return {same,volume,hidden,back:!$('#back-to-game').hidden,
        unread:$('#message-count').textContent,volumeNow:$('.companion-toolbar input').value,
        voice:!!$('[aria-label="Unmute microphone"]'),room:!!$('[aria-label="Reparty · Room 29"]')};
    });
    console.log(report);
    assert.deepEqual(errors,[]);
    assert.deepEqual(report.same,{reads:0,edits:0});
    assert.equal(report.volume.reads,0);
    assert(report.volume.edits<=30);
    assert.deepEqual(report.hidden,{reads:0,edits:0});
    assert(report.back && report.voice && report.room);
    assert.equal(report.unread,'29');
    assert.equal(report.volumeNow,'71');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
