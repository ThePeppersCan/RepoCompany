'use strict';
// Patch only the two active Studio scripts. Preserve old tabs, routes and
// the complete Worker outside the entry string and immutable asset table.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const pin = 'd7011aa49777518ff0b07f913f04fdec2a6d769c3b5b7063d2f3588f3a5343bf';
function replace(text, before, after) {
  assert.equal(text.split(before).length, 2, 'Unexpected Studio hook ' + before.slice(0, 70));
  return text.replace(before, () => after);
}
function constant(source, name) {
  const prefix = 'const ' + name + '=';
  const lines = source.split('\n').filter(line => line.startsWith(prefix));
  assert.equal(lines.length, 1);
  return JSON.parse(lines[0].slice(prefix.length, -1));
}

// Snapshots never mutate playlist arrays. A validated ETag can reuse the
// previous array. A fresh array, even with identical IDs, gets a fresh index.
function indexTracks(playlists) {
  let result = trackIndexes.get(playlists);
  if (result) return result;
  const tracks = [], byId = new Map();
  for (const playlist of playlists) {
    for (const item of playlist.items) {
      const entry = {item, playlist};
      tracks.push(entry);
      if (!byId.has(item.id)) byId.set(item.id, entry);
    }
  }
  result = {tracks, byId};
  trackIndexes.set(playlists, result);
  return result;
}
function roomTracks() {
  return room?.playlists ? indexTracks(room.playlists).tracks : [];
}
function playingEntry() {
  if (!room?.playlists) return null;
  return indexTracks(room.playlists).byId.get(room.playback.item_id) ?? null;
}
function app(source) {
  let text = require('./reparty-lists.cjs')(require('./reparty-queue.cjs')(source));
  const first = text.indexOf('function roomTracks() {');
  const end = text.indexOf('async function mutate(', first);
  assert(first > 0 && end > first);
  text = replace(text, text.slice(first, end), [
    'const trackIndexes = new WeakMap();', indexTracks, roomTracks, playingEntry, ''
  ].join('\n').replace(/\r\n/g, '\n'));
  text = replace(text, 'window.repoStudio?.sync(room);', 'window.repoStudio?.sync(room, queueSignature);');
  // A volume drag still sends every sample to the provider and parent. The
  // seek and play observers also still run, keeping the idle timeout intact.
  for (const id of ['sunoVolumeNote', 'syncLabel']) {
    const line = text.split('\n').find(line => line.startsWith("  $('" + id + "').textContent = "));
    assert(line);
    text = replace(text, line, "  setLabel('" + id + "', " + line.slice(line.indexOf(' = ') + 3, -1) + ');');
  }
  return text;
}
function studio(text) {
  // A queue token changes when rows, metadata, order, current or next change.
  // Recheck shuffle/repeat too, since Studio computes an implicit next track.
  text = replace(text, ' function sync(room){\n  const pb=room?.playback,settings=room?.settings;',
` let lastQueue, lastVideo, lastShuffle, lastRepeat;
 function sync(room, token){
  const pb=room?.playback,settings=room?.settings;
  if(token && token===lastQueue && pb?.video_id===lastVideo &&
     settings?.shuffle===lastShuffle && settings?.repeat===lastRepeat)return;
  lastQueue=token;lastVideo=pb?.video_id;
  lastShuffle=settings?.shuffle;lastRepeat=settings?.repeat;`);
  text = replace(text, ' function item(row,track){', ' function item(row,track){\n  lastQueue=undefined;');
  text = replace(text, '  rewind.disabled=advance.disabled=seek.disabled;',
`  if(rewind.disabled!==seek.disabled)rewind.disabled=seek.disabled;
  if(advance.disabled!==seek.disabled)advance.disabled=seek.disabled;`);
  return text;
}
function build(source, out) {
  assert.equal(hash(source), pin, 'Rebase against the currently verified player before building');
  const original = constant(source, 'guestEntry'), assets = constant(source, 'lowPowerAssets');
  let html = original;
  const additions = {}, changes = [];
  for (const [kind, transform] of [['app', app], ['room', studio]]) {
    const keys = Object.keys(assets).filter(key => key.endsWith('-' + kind + '.js') && original.includes(key));
    assert.equal(keys.length, 1);
    const from = keys[0], result = transform(assets[from]);
    const to = '/reparty/studio-' + hash(result).slice(0, 16) + '-' + kind + '.js';
    assert(!Object.hasOwn(assets, to));
    changes.push({from, to, sha256:hash(result)});
    additions[to] = result;
    html = replace(html, from, to);
  }
  const oldTable = 'const lowPowerAssets=' + JSON.stringify(assets);
  const patched = replace(replace(source, 'const guestEntry=' + JSON.stringify(original),
    'const guestEntry=' + JSON.stringify(html)), oldTable, oldTable.slice(0, -1) + ',' + JSON.stringify(additions).slice(1));
  assert.deepEqual(constant(patched, 'lowPowerAssets'), {...assets, ...additions});
  assert.equal(constant(patched, 'guestEntry'), html);
  const write = (file, data) => {
    const dest = path.join(out, file);
    fs.mkdirSync(path.dirname(dest), {recursive:true});
    fs.writeFileSync(dest, data);
  };
  for (const [dir, entry, files] of [['live', original, assets], ['optimized', html, additions]]) {
    write(dir + '/reparty/index.html', entry);
    for (const [file, data] of Object.entries(files)) write(dir + file, data);
  }
  const manifest = {previous:pin, worker:hash(patched), entry:hash(html), preserved:Object.keys(assets).length, changes};
  write('room-worker.mjs', patched);
  write('build.json', JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
module.exports = {build, constant};
if (require.main === module) {
  const [file, out] = process.argv.slice(2);
  assert(file && out, 'Pass the pinned room-worker.mjs and a scratch output directory');
  console.log(build(fs.readFileSync(file, 'utf8'), out));
}
