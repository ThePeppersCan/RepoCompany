const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { init, seed, call, a, b } = require('./game-mode.cjs');

async function test() {
  const { parseVdoLink, isVdo } = await import('../vdo-player.mjs');
  const id = 'PrivateTest_01';
  const media = 'vdo:' + id;
  for (const url of ['vdo.ninja/?view=' + id, 'https://vdo.ninja/?push=' + id + '&fileshare']) {
    assert.equal(parseVdoLink(url), media);
  }
  for (const url of ['https://vdo.ninja.example/?view=x', 'https://vdo.ninja/?view=a&push=b', 'https://vdo.ninja/?view=', 'https://vdo.ninja/?view=a/b']) {
    assert.equal(parseVdoLink(url), null);
  }
  assert.throws(() => parseVdoLink('https://vdo.ninja/?view=a&password=test'), /public/);
  assert.equal(isVdo(media), true);
  const pg = await init();
  try {
    await seed(pg);
    const dir = path.resolve(__dirname, '../supabase/migrations');
    for (const suffix of ['_reparty_suno_queue.sql', '_reparty_vdo_links.sql']) {
      await pg.exec(fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(name => name.endsWith(suffix))), 'utf8'));
    }
    const action = (user, name, room, data) => call(pg, user, 'reparty_action', name, room, data);
    const { id: room } = await action(a, 'create', null, { name: 'Local test' });
    const first = await action(b, 'join', room);
    const list = first.room.playlists[0].id;
    await assert.rejects(action(a, 'add', room, { playlist_id: list, video_id: 'vdo:bad/invalid' }), /valid/);
    const result = await action(a, 'add', room, { playlist_id: list, video_id: media, title: 'VDO.Ninja' });
    const item = result.room.playlists[0].items[0];
    await action(a, 'play', room, { playlist_id: list, item_id: item.id });
    const guest = await action(b, 'snapshot', room);
    assert.equal(guest.room.playback.video_id, media);
    assert.equal(guest.room.playback.playing, true);
    console.log('PASS host and viewer URLs, validation, shared playback for a second room member');
  } finally { await pg.close(); }
}
test().catch(error => { console.error(error); process.exitCode = 1; });
