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
  videoQuality.source(youtubeId);`);
  replace("// Reparty's own controls drive playback; YouTube's are hidden and a click shield covers the embed.",
    '// Keep the native settings menu usable without replacing the player or its stream.');
  replace('controls: viewing.supported ? 0 : 1, disablekb: viewing.supported ? 1 : 0, fs: 1',
    'controls: 1, disablekb: viewing.supported ? 1 : 0, fs: viewing.supported ? 0 : 1');
  replace('onStateChange: onPlayerState,', `onApiChange: () => captions.sync(),
      onPlaybackQualityChange: event => {
        if (playerVideo && playerVideo === room?.playback?.video_id && !wrongVideo()) videoQuality.report(event.data);
      },
      onStateChange: onPlayerState,`);
  replace('function onPlayerState(event) {', `function onPlayerState(event) {
  if (event.data === 1 || event.data === 5) captions.sync();`);
  replace("m: () => press('mute'),", "m: () => press('mute'), v: () => press('studioCaptions'),");
  return app;
};
