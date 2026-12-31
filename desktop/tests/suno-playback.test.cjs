const test=require('node:test'),assert=require('node:assert/strict');
const {isSunoFrame,syncState,SunoPlayback}=require('../lib/suno-playback.cjs');
const vm=require('node:vm');
const id='c72dcf81-5611-4c75-9a62-07a9c9e51fa8',origin='https://repocompany.uk';
function frame(url='https://suno.com/embed/'+id){const top={url:origin+'/'},parent={url:origin+'/reparty/',parent:top};return {url,parent,top};}
test('Suno controls are limited to the current track inside the portal Reparty frame',()=>{
 assert.equal(isSunoFrame(frame(),origin,id),true);
 for(const url of ['https://evil.suno.com/embed/'+id,'http://suno.com/embed/'+id,'https://suno.com:444/embed/'+id,'https://suno.com/song/'+id,'https://suno.com/embed/11111111-1111-1111-1111-111111111111','https://x@suno.com/embed/'+id])assert.equal(isSunoFrame(frame(url),origin,id),false);
 const direct=frame();direct.parent=direct.top;assert.equal(isSunoFrame(direct,origin,id),false);
 const game=frame();game.parent.url=origin+'/games/';assert.equal(isSunoFrame(game,origin,id),false);
 const foreign=frame();foreign.top.url='https://untrusted.example/';assert.equal(isSunoFrame(foreign,origin,id),false);
 assert.equal(isSunoFrame({},origin,id),false);
});
test('sync state carries only bounded playback data, never source URLs or code',()=>{
 const safe=syncState({id,position:999999,sampledAt:1,playing:true,token:'secret',url:'https://untrusted.example'});
 assert.deepEqual(safe,{id,position:86400,sampledAt:1,playing:true});
 for(const input of [null,{}, {id:'bad',position:2,sampledAt:1},{id,position:NaN,sampledAt:1},{id,position:2,sampledAt:Infinity}])assert.equal(syncState(input),null);
});

test('the background clock runs only for an active Suno room and stops on disposal', () => {
 const contents = Object.assign(new (require('node:events').EventEmitter)(), { isDestroyed: () => false, mainFrame: { framesInSubtree: [] } });
 const playback = new SunoPlayback(contents, origin);
 assert.equal(playback.timer, null);
 const room = { active: true, suno: { id, position: 0, sampledAt: Date.now(), playing: true } };
 playback.update(room);
 const clock = playback.timer;
 assert.ok(clock);
 playback.update(room);
 assert.equal(playback.timer, clock);
 playback.update({active:true, suno:null});
 assert.equal(playback.timer, null);
 playback.update(room);
 contents.emit('destroyed');
 assert.equal(playback.timer, null);
});

test('matching playback settings stay untouched while drift, mute and pause still take effect', async t => {
 const player = frame();
 const writes = [];
 const audio = new Proxy({
   duration: 150, currentTime: 10, readyState: 4, paused: false, volume: .7, playbackRate: 1,
   pause() { this.paused = true; }, async play() { this.paused = false; }
 }, { set(target, key, value) { writes.push(key); return Reflect.set(target, key, value); } });
 const context = vm.createContext({
   window: {}, location: new URL(player.url), performance: { now: () => 0 },
   document: { querySelectorAll: () => [audio], addEventListener() {} }
 });
 player.executeJavaScript = async source => vm.runInContext(source, context);
 const contents = Object.assign(new (require('node:events').EventEmitter)(), {
   isDestroyed: () => false, mainFrame: { framesInSubtree: [player] }
 });
 const playback = new SunoPlayback(contents, origin);
 t.after(() => contents.emit('destroyed'));
 const update = async (playing, muted = false) => {
   playback.update({active:true, volume:70, muted, suno:{id, position:10, sampledAt:Date.now(), playing}});
   await new Promise(resolve => setImmediate(resolve));
 };
 await update(true);
 await update(true);
 assert.deepEqual(writes, []);
 audio.currentTime = 9.7;
 await update(true);
 assert.equal(audio.playbackRate, 1.02);
 audio.currentTime = 2;
 await update(false, true);
 assert.equal(audio.currentTime, 10);
 assert.equal(audio.playbackRate, 1);
 assert.equal(audio.volume, 0);
 assert.equal(audio.paused, true);
 await update(true);
 assert.equal(audio.volume, .7);
 assert.equal(audio.paused, false);
});
