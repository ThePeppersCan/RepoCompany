'use strict';
// Exercise both complete Studio builds with the same local room and fake
// providers. Count actual row creation rather than inferring it from timings.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {run} = require('./test-reparty-low-power.cjs');

async function exercise(frame) {
  await frame.evaluate(() => {
    const fixture = window.testRoom;
    fixture.message = id => ({id, user_id:'a', display_name:'Example',
      created_at:'2026-12-01T12:00:00Z', body:'Message ' + id});
    fixture.update(s => {
      s.room.playlist_etag = 'version-1';
      const items = Array.from({length:600}, (_, i) => ({
        id:'t' + i, title:'Screening ' + i, video_id:String(i).padStart(11,'0'),
        duration:180, added_by:'Example', unavailable:i===505
      }));
      s.room.playlists = [{id:'first', items:items.slice(0,300)}, {id:'second', items:items.slice(300)}];
      Object.assign(s.room.playback, {item_id:items[499].id, video_id:items[499].video_id});
      s.messages = Array.from({length:60}, (_, i) => fixture.message(i+1));
    });
  });
  await frame.waitForFunction(() => document.querySelectorAll('.queue-item').length===600 &&
    document.querySelectorAll('.chat-message').length===60);
  await frame.evaluate(() => {
    const work = testRoom.work = {messages:0, tracks:0, participants:0};
    for (const [key,id] of [['messages','messages'],['tracks','queue'],['participants','participants']]) {
      new MutationObserver(records => {
        for (const record of records) work[key]+=record.addedNodes.length;
      }).observe(document.getElementById(id), {childList:true});
    }
  });
  const states = [];
  async function inspect() {
    states.push(await frame.evaluate(() => {
      const $ = selector => document.querySelector(selector);
      const media = repoRepartyPlayer.getState();
      return {
        current:$('.is-playing')?.dataset.id, next:$('.studio-next')?.dataset.id,
        label:$('.studio-next .track-status')?.textContent, title:media.title, id:media.mediaId,
        volume:media.volume, muted:media.muted, last:$('.chat-message:last-child p')?.textContent,
        unread:$('#unread').textContent, count:$('#queueCount').textContent,
        listeners:Array.from(document.querySelectorAll('.member-name'),n=>n.textContent)
      };
    }));
  }
  await inspect();
  for (let i=61;i<=80;i++) {
    await frame.evaluate(i => testRoom.update(s => s.messages.push(testRoom.message(i))), i);
    await frame.waitForFunction(i => document.querySelectorAll('.chat-message').length===i, i);
  }
  await inspect();
  const chat = await frame.evaluate(() => ({...testRoom.work}));
  for (let i=500;i<=504;i++) {
    await frame.evaluate(i => testRoom.update(s => {
      const item=s.room.playlists[1].items[i-300];
      Object.assign(s.room.playback, {item_id:item.id,video_id:item.video_id});
    }), i);
    await frame.waitForFunction(i => document.querySelector('.is-playing')?.dataset.id==='t'+i, i);
    await inspect();
  }
  assert.equal(states.at(-1).next, 't506');
  const switches = await frame.evaluate(() => testRoom.work.tracks);
  await frame.evaluate(() => testRoom.update(s => {s.room.settings.shuffle=true;}));
  await frame.waitForFunction(() => !document.querySelector('.studio-next'));
  await inspect();
  await frame.evaluate(() => testRoom.update(s => {
    s.room.settings.next_id='t12';
    s.members.push({user_id:'new',name:'New viewer'});
  }));
  await frame.waitForFunction(() => document.querySelector('.studio-next')?.dataset.id==='t12');
  const joins = await frame.evaluate(() => testRoom.work.participants);
  await inspect();
  await frame.evaluate(() => testRoom.update(s => {
    s.room.playlist_etag='version-2';
    s.room.playlists[1].items[204].title='Updated metadata';
  }));
  await frame.waitForFunction(() => repoRepartyPlayer.getState().title==='Updated metadata');
  await frame.evaluate(async () => {
    await repoRepartyPlayer.control('mute');
    await repoRepartyPlayer.control('volume',27);
  });
  await inspect();
  assert.equal(states.at(-1).volume,27);
  assert.equal(states.at(-1).muted,false);
  assert(await frame.evaluate(() => testRoom.counts.cacheHits>=27));
  await frame.evaluate(() => repoRepartyPlayer.control('leave'));
  await inspect();
  assert.equal(states.at(-1).title,'');
  return {states, chatRows:chat.messages, tracksDuringChat:chat.tracks, tracksOnFiveChanges:switches, membersOnJoin:joins};
}

(async () => {
  const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:
    process.platform==='win32'?{channel:'msedge'}:{});
  try {
    const {states:reference,...before}=await run(browser,false,exercise);
    const {states,...after}=await run(browser,true,exercise);
    assert.deepEqual(states,reference);
    assert.equal(after.chatRows,20);
    assert.equal(after.tracksDuringChat,0);
    assert(after.tracksOnFiveChanges<=20);
    assert.equal(after.membersOnJoin,1);
    console.log(JSON.stringify({matchedStates:states.length,before,after}));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
