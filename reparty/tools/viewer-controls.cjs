'use strict';
// Keep the controls in the same module as the provider. The player never leaves
// that scope and local choices never enter the shared playback state.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function withViewerControls(app) {
  const source = ['captions.js', 'quality.js'].map(name =>
    fs.readFileSync(path.join(__dirname, name), 'utf8').replace(/\r\n/g, '\n')).join('\n');
  function replace(marker, code) {
    assert.equal(app.split(marker).length, 2, 'Missing or duplicate viewer control hook: ' + marker);
    app = app.replace(marker, () => code);
  }
  replace('const memberTimes = new Map();', source + '\nconst memberTimes = new Map();');
  replace('function mediaControls() {', `function mediaControls() {
  const id = room?.playback?.video_id;
  const youtubeId = id && !isVdo(id) && !isSuno(id) ? id : null;
  captions.source(youtubeId, !room);
  videoQuality.source(youtubeId, !room);`);
  replace('onStateChange: onPlayerState,', `onApiChange: () => captions.sync(),
      onPlaybackQualityChange: event => videoQuality.report(event.data),
      onStateChange: onPlayerState,`);
  replace('function onPlayerState(event) {', `function onPlayerState(event) {
  if (event.data === 1 || event.data === 5) captions.sync();`);
  replace("m: () => press('mute'),", "m: () => press('mute'), v: () => press('studioCaptions'),");
  return app;
};
