'use strict';

// The app module owns permission checks, snapshots and the room mutation API.
// Studio's independent player and panel controller need no change.
module.exports = function patch(appSource, roomSource) {
  let app = appSource;
  function edit(from, to) {
    if (app.split(from).length !== 2) throw Error('Unexpected Reparty source around ' + from.slice(0,70));
    app = app.replace(from, () => to);
  }
  const anchor = "const trackOptions = $('trackOptions');";
  edit(anchor, anchor + `
const removingTracks = new Set();
const removalKey = (playlistId, itemId) => JSON.stringify([generation, playlistId, itemId]);
let lastRemovalKey;
function removeTrack(selection, trigger) {
  if (!user || user.is_anonymous || !room || !roomId) return;
  if (!connectionReady) { notify('Reconnecting. Please try again.'); return; }
  const {playlist_id, item_id} = selection;
  const key = removalKey(playlist_id, item_id);
  if (removingTracks.has(key) || !roomTracks().some(({playlist,item}) =>
      playlist.id === playlist_id && item.id === item_id)) return;
  const ticket = generation;
  const queue = $('queue');
  const index = trigger?.matches(':focus-visible')
    ? Array.from(queue.querySelectorAll('.queue-item:not([hidden])')).indexOf(trigger.closest('li')) : -1;
  removingTracks.add(key);
  trigger?.setAttribute('aria-busy', 'true');
  return run(async () => {
    try {
      await mutate('remove', selection);
    } finally {
      removingTracks.delete(key);
      if (ticket === generation) {
        const button = queue.querySelector('[data-key="' + CSS.escape(item_id + ':remove') + '"]');
        button?.removeAttribute('aria-busy');
        // Keep keyboard users in the list without focusing another destructive action.
        if (index >= 0 && !button && document.activeElement === document.body && !$('playlistPanel').hidden) {
          const options = queue.querySelectorAll('.queue-item:not([hidden]) .track-options-button');
          const fallback = $('queueSearchBox').hidden ? $('focusAdd') : $('queueSearch');
          (options[Math.min(index, options.length - 1)] || fallback).focus({preventScroll:true});
        }
      }
    }
  });
}
function addTrackRemoval(row, options, playlistId, itemId, title) {
  if (!user || user.is_anonymous) return;
  const actions = node('div', undefined, 'track-row-actions');
  const remove = node('button', undefined, 'track-remove-button');
  remove.type = 'button';
  remove.title = 'Remove ' + title + ' from playlist';
  remove.setAttribute('aria-label', remove.title);
  remove.dataset.key = itemId + ':remove';
  if (removingTracks.has(removalKey(playlistId, itemId))) remove.setAttribute('aria-busy', 'true');
  remove.onkeydown = event => {
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
  };
  remove.onclick = event => {
    event.preventDefault();
    event.stopPropagation();
    if (!row.isConnected || row.hidden) return;
    // A fast second tap after a successful removal must not delete the row that slid up.
    const key = removalKey(playlistId, itemId);
    if (event.detail > 1 && key !== lastRemovalKey) return;
    lastRemovalKey = key;
    return removeTrack({playlist_id:playlistId, item_id:itemId}, remove);
  };
  actions.append(options, remove);
  row.append(actions);
}`);
  edit('      trackOptions.close();\n      run(async () => {', `      trackOptions.close();
      if (action === 'remove') return removeTrack(selection);
      run(async () => {`);
  edit('    li.append(cover, copy, options);', `    li.append(cover, copy, options);
    addTrackRemoval(li, options, playlistId, itemId, item.title);`);
  return {app, room:roomSource};
};
