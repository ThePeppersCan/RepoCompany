'use strict';
// node tools/test-reparty-sync.cjs <Studio release> [baseline live/]
// Load the generated room unchanged. All identities, RPCs and media are local.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require('playwright');
const {fixture} = require('./test-reparty-low-power.cjs');
const build = path.resolve(process.argv[2]);
const roots = [path.join(build, 'optimized'), path.resolve(process.argv[3] || path.join(build, 'live'))];
const origin = 'https://reparty.test';

function simulate(options) {
  const {snapshot} = testRoom;
  const {room} = snapshot;
  const next = {id:'next', video_id:'babcdefghij', title:'Second video'};
  room.playlists[0].items.push(next);
  const stamp = () => new Date().toISOString();
  if (options.paused) room.playback.playing = false;
  if (options.badTimestamp) room.playback.updated_at = 'invalid timestamp';
  if (options.expired) room.playback.updated_at = new Date(Date.now()-1200000).toISOString();
  const actions = [], loads = [], seeks = [];
  const update = changes => Object.assign(room.playback, changes, {updated_at:stamp()});
  const create = supabase.createClient;
  supabase.createClient = (...args) => {
    const client = create(...args), rpc = client.rpc.bind(client);
    client.rpc = (name, params) => {
      if (name !== 'reparty_action') return rpc(name,params);
      const {p_action:action, p_data:data} = params;
      if (['playback','next','play','skip_unavailable'].includes(action)) actions.push({action,...data});
      if (action === 'playback') {
        update({playing:data.playing,position:data.position});
        room.revision++;
      }
      if (action === 'next') {
        if (data.item_id !== room.playback.item_id || data.revision !== room.revision) return Promise.resolve({data:{stale:true}});
        update({item_id:next.id, video_id:next.video_id, playing:true, position:0});
        room.revision++;
      }
      return Promise.resolve({data:{...structuredClone(snapshot),server_time:options.badClock?'invalid clock':stamp()}});
    };
    return client;
  };

  YT.Player = class extends YT.Player {
    constructor(...args) {
      super(...args);
      window.provider = this;
      this.set(0,-1);
    }
    getDuration() { return 240; }
    getPlayerState() { return this.state; }
    getCurrentTime() { return this.at + (this.state===1 ? (performance.now()-this.since)/1000 : 0); }
    set(seconds,state) {
      this.since = performance.now();
      // A stream can fall back to its start for an out-of-range request.
      this.at = seconds >= this.getDuration() ? 0 : seconds;
      this.state = state;
    }
    emit(data) { this.events.onStateChange({target:this,data}); }
    load(opts,state) {
      this.id = opts.videoId;
      const seconds = opts.startSeconds ?? 0;
      loads.push({id:this.id,seconds});
      this.set(seconds,state);
      queueMicrotask(()=>this.emit(state));
    }
    loadVideoById(opts) { this.load(opts,1); }
    cueVideoById(opts) { this.load(opts,5); }
    playVideo() { this.set(this.getCurrentTime(),1);this.emit(1); }
    pauseVideo() { this.set(this.getCurrentTime(),2);this.emit(2); }
    stopVideo() { this.set(0,-1); }
    seekTo(time) { seeks.push(time);this.set(time,this.state); }
  };
  window.roomSeek = position => testRoom.update(()=>update({position,playing:true}));
  window.readSync = () => ({
    actions,loads,seeks,player:provider.id,playing:provider.getPlayerState()===1,
    time:provider.getCurrentTime(),shared:room.playback.playing
  });
}

async function exercise(browser, options, test) {
  const page = await browser.newPage({serviceWorkers:'block'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.clock.install({time:new Date('2026-12-01T12:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-01T12:00:05Z'));
    await page.route('**/*',route=>{
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({contentType:'text/html',body:
        '<dialog id="repo-reparty" open><iframe src="/reparty/?embedded=1"></iframe></dialog>'});
      if (url.pathname === '/vendor/supabase.js') return route.fulfill({contentType:'text/javascript',
        body:'('+fixture+')();('+simulate+')('+JSON.stringify(options)+');'});
      if (url.pathname === '/api/reparty-profiles') return route.fulfill({json:{profiles:[]}});
      const pathname = url.pathname === '/reparty/' ? '/reparty/index.html' : url.pathname;
      for (const root of roots) {
        const file = path.join(root,pathname);
        if (fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({path:file});
      }
      return route.abort();
    });
    await page.goto(origin);
    const room = page.frames().find(f=>f.url().startsWith(origin+'/reparty/'));
    const read = () => room.evaluate(()=>readSync());
    const tick = ms => page.clock.runFor(ms);
    await tick(250);
    assert.deepEqual(errors,[]);
    assert.equal((await read()).player,'abcdefghijk','Initial video must load');
    await test({room,read,tick});
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

function uninterrupted(s) {
  assert.equal(s.loads.length,1,'Unexpected reload: '+JSON.stringify(s));
  assert.equal(s.actions.length,0,'Unexpected room mutation: '+JSON.stringify(s));
  assert.ok(s.seeks.length<=1 && s.time>=15,'Repeated correction or lost progress: '+JSON.stringify(s));
}
const cases = [
  ['healthy room through two snapshot polls',{},async({tick,read})=>{
    await tick(17500);
    const s = await read();
    uninterrupted(s);
    assert.deepEqual(s.seeks,[]);
  }],
  ...[['malformed playback timestamp',{badTimestamp:true}],['malformed server clock',{badClock:true}]].map(
    ([label,options])=>[label,options,async({tick,read})=>{
      await tick(17500);
      uninterrupted(await read());
    }]),
  ['stale ended callbacks and a premature stop',{},async({room,tick,read})=>{
    await room.evaluate(()=>provider.emit(0));
    await tick(4600);
    await room.evaluate(()=>provider.emit(0));
    await tick(200);
    assert.deepEqual((await read()).actions,[],'A delayed ENDED callback skipped a playing video');
    await room.evaluate(()=>{
      provider.set(.08,0);
      provider.emit(0);
    });
    await tick(250);
    assert.deepEqual((await read()).actions,[],'An early stop restarted the queue');
  }],
  ['one advance for duplicate genuine endings',{},async({room,tick,read})=>{
    await tick(4700);
    await room.evaluate(()=>{
      provider.set(provider.getDuration()-.05,0);
      provider.emit(0);
      provider.emit(0);
    });
    await tick(1200);
    const s = await read();
    assert.deepEqual(s.actions.map(a=>a.action),['next']);
    assert.equal(s.player,'babcdefghij');
  }],
  ['first native play from a paused room',{paused:true},async({room,tick,read})=>{
    assert.equal((await read()).playing,false);
    await room.evaluate(()=>{provider.emit(3);provider.playVideo();});
    await tick(17500);
    const s = await read();
    assert.ok(s.playing && s.time>=15,'Initial native play was rewound or paused: '+JSON.stringify(s));
    assert.ok(s.shared,'The room did not receive the native play request');
    assert.equal(s.loads.length,1);
    assert.ok(s.seeks.length<=1);
  }],
  ['separate error 5 events rejoin automatically at room time',{},async({room,tick,read})=>{
    for (let i=1; i<=2; ++i) {
      await tick(28000);
      const before = await read();
      await room.evaluate(()=>{
        const old = provider;
        old.set(0,2);
        old.events.onError({target:old,data:5});
        old.emit(2);
        old.emit(0);
        old.events.onError({target:old,data:5});
      });
      await tick(1500);
      const after = await read();
      assert.equal(after.loads.length,i+1);
      assert.ok(after.playing && after.loads.at(-1).seconds>=before.time-.1);
      assert.deepEqual(after.actions,[]);
      assert.deepEqual(after.seeks,[]);
      assert.ok(await room.evaluate(()=>document.getElementById('studioRetry').hidden));
    }
  }],
  ['an immediate repeat failure stops, even after a seek, and allows manual retry',{},async({room,tick,read})=>{
    await tick(8100);
    await room.evaluate(()=>provider.events.onError({target:provider,data:5}));
    await tick(1100);
    await room.evaluate(()=>provider.set(90,1));
    await tick(1100);
    await room.evaluate(()=>provider.events.onError({target:provider,data:5}));
    await tick(12500);
    const stopped = await read();
    assert.deepEqual(stopped.actions,[]);
    assert.deepEqual(stopped.seeks,[]);
    assert.equal(stopped.loads.length,2);
    await room.evaluate(()=>{
      const retry=document.getElementById('studioRetry');
      if (retry.hidden) throw Error('Retry missing');
      retry.click();
    });
    await tick(2000);
    const resumed = await read();
    assert.equal(resumed.loads.length,3);
    assert.ok(resumed.playing && resumed.time>21,JSON.stringify(resumed));
    assert.deepEqual(resumed.actions,[]);
  }],
  ['a paused room stays paused after error 5',{paused:true},async({room,tick,read})=>{
    await room.evaluate(()=>provider.events.onError({target:provider,data:5}));
    await tick(4000);
    const s = await read();
    assert.equal(s.loads.length,1);
    assert.ok(!s.playing && !s.shared);
    assert.deepEqual(s.actions,[]);
  }],
  ['drift alone cannot rewind a viewer running ahead',{},async({room,tick,read})=>{
    await room.evaluate(()=>provider.set(12,1));
    await tick(17500);
    const s = await read();
    assert.equal(s.loads.length,1);
    assert.deepEqual(s.seeks,[],'A timer rewound the video without a room seek');
    assert.ok(s.time>29);
  }],
  ['a stalled viewer still catches up',{},async({room,tick,read})=>{
    await tick(8500);
    await room.evaluate(()=>provider.set(0,1));
    await tick(7500);
    const s = await read();
    assert.ok(s.time>=15 && s.seeks.length===1 && s.seeks[0]>=8,JSON.stringify(s));
    assert.deepEqual(s.actions,[]);
  }],
  ['explicit room rewind is applied once',{},async({room,tick,read})=>{
    await tick(10400);
    assert.ok((await read()).time>10);
    await room.evaluate(()=>roomSeek(0));
    await tick(600);
    const s = await read();
    assert.ok(s.time<1,'Explicit room seek ignored: '+JSON.stringify(s));
    await tick(12500);
    const after = await read();
    assert.ok(after.time>12 && after.seeks.length===1 && after.loads.length===1,JSON.stringify(after));
  }],
  ['old playing room past the video duration',{expired:true},async({tick,read})=>{
    await tick(17500);
    const s = await read();
    assert.ok(s.loads.length<=2 && s.seeks.length<=1,'Expired position retried: '+JSON.stringify(s));
    assert.ok(!s.seeks.some(t=>t>=240),'Out-of-range correction: '+JSON.stringify(s));
    assert.ok(s.time>=10 || s.player==='babcdefghij','Room remains at the start: '+JSON.stringify(s));
  }]
];
(async()=>{
  const browser = await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:process.platform==='win32'?{channel:'msedge'}:{});
  try {
    for (const [name,options,test] of cases) {
      try { await exercise(browser,options,test); console.log('PASS',name); }
      catch (error) { console.error('FAIL',name,error.message); process.exitCode=1; }
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
