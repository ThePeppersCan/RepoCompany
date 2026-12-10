const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {init, seed, call, a, b, c} = require('./game-mode.cjs');

async function test() {
  const pg = await init();
  try {
    await seed(pg);
    const directory = path.join(__dirname, '../supabase/migrations');
    function migrate(suffix) {
      const file = fs.readdirSync(directory).find(name => name.endsWith(suffix + '.sql'));
      return pg.exec(fs.readFileSync(path.join(directory, file), 'utf8'));
    }
    await migrate('reparty_suno_queue');
    await migrate('reparty_vdo_links');
    const action = (user, name, room, data) => call(pg, user, 'reparty_action', name, room, data);
    const {id} = await action(a, 'create', null, {name:'Legacy room'});
    const snapshot = await action(b, 'join', id);
    const original = snapshot.room.playlists[0].id;
    const other = (await action(a,'playlist_create',id,{name:'Older songs'})).room.playlists[1].id;
    const add = (playlist_id,title) => action(a,'add',id,{playlist_id,title,video_id:'abcdefghijk'});
    await add(original,'First');
    await add(original,'Second');
    const before = (await add(other,'Third')).room.playlists;
    const [first, second, third] = before.flatMap(list=>list.items);
    await migrate('reparty_room_queue');
    await migrate('reparty_room_queue');
    assert.deepEqual((await action(a,'snapshot',id)).room.playlists,before);
    await assert.rejects(action(c,'move',id,{room_queue:true,item_id:third.id,direction:'top'}),/Join this room/);
    const shared = (name,data) => action(b,name,id,{...data,room_queue:true});
    const play = await action(a,'play',id,{playlist_id:original,item_id:second.id});
    const advance = {playlist_id:original,item_id:second.id,revision:play.room.revision};
    const next = await shared('next',advance);
    assert.equal(next.room.playback.item_id,third.id);
    assert.equal((await shared('next',advance)).stale,true);
    const moved = await shared('move',{playlist_id:other,item_id:third.id,direction:'up'});
    assert.deepEqual(moved.room.playlists.flatMap(list=>list.items.map(i=>i.id)),[first.id,third.id,second.id]);
    assert.deepEqual(moved.room.playlists.map(list=>list.id),[original,other]);
    const queued = await shared('move',{playlist_id:original,item_id:first.id,direction:'next'});
    assert.equal(queued.room.settings.next_list,original);
    const advanced = await shared('next',{playlist_id:original,item_id:third.id,revision:queued.room.revision});
    assert.equal(advanced.room.playback.item_id,first.id);
    const again = await action(a,'snapshot',id);
    assert.deepEqual(again.room.playlists,advanced.room.playlists);
    console.log('PASS unified playback, cross-list ordering, play next, membership, stale advances and legacy playlist IDs');
  } finally { await pg.close(); }
}
test().catch(error=>{console.error(error);process.exitCode=1;});
