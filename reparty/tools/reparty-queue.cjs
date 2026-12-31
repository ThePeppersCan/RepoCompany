'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

// Pin only the renderer, so the rest of the Studio build can change independently.
module.exports = function(source) {
  const start = 'function renderPlaylists() {';
  const end = 'function jumpToNowPlaying() {';
  for (const marker of [start, end]) assert.equal(source.split(marker).length, 2, 'Unexpected Reparty queue marker: ' + marker);
  const original = source.slice(source.indexOf(start), source.indexOf(end));
  assert.equal(createHash('sha256').update(original).digest('hex'),
    'c3267dedd2ce143f0bab869492c8b19f01d05cc84da4bf2708e862f3b91803bd', 'Unexpected Studio playlist renderer');
  let body = original;
  function replace(before, after) {
    assert.equal(body.split(before).length, 2, 'Unexpected Studio queue hook: ' + before);
    body = body.replace(before, () => after);
  }
  replace('  const signature = JSON.stringify([room.playlists, room.playback.item_id, settings?.next_id, !!settings]);',
`  // Only a matching snapshot ETag reuses the exact previous playlist array.
  // Fresh arrays still get a full comparison, including order, links and metadata.
  const previous = queueSignature;
  const cached = previous && room.playlist_etag && previous.tag === room.playlist_etag &&
    previous.playlists === room.playlists;
  const content = cached ? previous.content : JSON.stringify(room.playlists);
  const sameList = previous && previous.content === content;
  const current = room.playback.item_id, next = settings?.next_id;
  const signature = JSON.stringify([current, next, !!settings]);`);
  replace('  if (signature === queueSignature) return;\n  queueSignature = signature;',
`  if (sameList && signature === previous.signature) {
    previous.playlists = room.playlists;
    previous.tag = room.playlist_etag;
    return;
  }
  // applySnapshot compares this token by identity. Leaving the room drops it.
  queueSignature = {content, signature, current, next, playlists:room.playlists, tag:room.playlist_etag};`);
  replace('  list.replaceChildren();',
`  // With unchanged playlist data, only the old and new playback markers
  // need fresh rows. Preserve the rest, including image loads and focus.
  const patch = sameList && count && list.children.length >= count;
  const oldCurrent = previous.current, oldNext = previous.next;
  if (!patch) list.replaceChildren();`);
  replace('  const fragment = document.createDocumentFragment();',
    '  const fragment = patch ? null : document.createDocumentFragment();');
  replace('    const isPlaying = room.playback.item_id === item.id;',
`    if (patch && item.id !== current && item.id !== next &&
        item.id !== oldCurrent && item.id !== oldNext) return;
    const isPlaying = room.playback.item_id === item.id;`);
  // A reused row must not retain the full playlist from an older RPC response.
  replace("    const playIt = () => run(() => mutate('play', { playlist_id: p.id, item_id: item.id }));",
`    const playlistId = p.id, itemId = item.id;
    const playIt = () => run(() => mutate('play', {playlist_id:playlistId, item_id:itemId}));`);
  replace('    options.onclick = () => openTrackOptions(options, item.id);',
    '    options.onclick = () => openTrackOptions(options, itemId);');
  replace('    fragment.append(li);',
`    if (patch) {
      const old = list.children[index];
      if (old.hidden) li.hidden = true;
      old.replaceWith(li);
    } else fragment.append(li);`);
  replace('  list.append(fragment);\n  queueView.apply(queueFilter);',
`  if (!patch) {
    list.append(fragment);
    queueView.apply(queueFilter);
  }`);
  return source.replace(original, () => body);
};
