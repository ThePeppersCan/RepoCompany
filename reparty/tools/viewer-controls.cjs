'use strict';
// Keep the controls in the same module as the provider. The player never leaves
// that scope and local choices never enter the shared playback state.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function withViewerControls(app) {
  const source = ['captions.js', 'quality.js', 'youtube-playback.js'].map(name =>
    fs.readFileSync(path.join(__dirname, name), 'utf8').replace(/\r\n/g, '\n')).join('\n');
  function replace(marker, code) {
    assert.equal(app.split(marker).length, 2, 'Missing or duplicate viewer control hook: ' + marker);
    app = app.replace(marker, () => code);
  }
  // The release builder validates the SHA of the whole input worker. Keep
  // the unmodified providers, room timers, queue and transport handlers.
  function section(start, end, replacement = '') {
    const i = app.indexOf(start), j = app.indexOf(end, i);
    assert(i >= 0 && j > i, 'Missing player section: ' + start);
    replace(app.slice(i,j), replacement);
  }
  section('function onPlayerState(event) {', 'function updateSeek(');
  section('function recoverVideo() {','function scheduleSkip()');
  section('  if (now > suppressUntil && !localPaused', '\n}\n', '  correctPlayback(now, current, duration, state);');
  replace('const memberTimes = new Map();', source + '\nconst memberTimes = new Map();');
  replace('if (response?.server_time) offset = Date.parse(response.server_time)',
    'const serverTime = Date.parse(response?.server_time);\n  if (Number.isFinite(serverTime)) offset = serverTime');
  replace("const queueAction = ['move',", "const requestedAt = room?.playback?.updated_at;\n  const queueAction = ['move',");
  replace('retry && room?.playback.item_id === data.item_id',
    'retry && room?.playback.item_id === data.item_id && room.playback.updated_at === requestedAt');
  replace('function mediaControls() {', `function mediaControls() {
  const id = room?.playback?.video_id;
  const youtubeId = id && !isVdo(id) && !isSuno(id) ? id : null;
  captions.source(youtubeId, !room);
  videoQuality.source(youtubeId);`);
  replace('  if (player) return;\n  player = new window.YT.Player(\'youtubePlayer\', {',
    `  if (!room?.playback?.video_id) return;
  if (player && nativeControls !== videoQuality.native()) retirePlayer();
  if (player) return;
  nativeControls = videoQuality.native();
  player = createRoomPlayer({`);
  replace("// Reparty's own controls drive playback; YouTube's are hidden and a click shield covers the embed.",
    '// Expose the native gear only while the viewer is choosing a resolution.');
  replace('controls: viewing.supported ? 0 : 1, disablekb: viewing.supported ? 1 : 0, fs: 1',
    'controls: nativeControls ? 1 : 0, disablekb: 1, fs: 0');
  section('    player?.destroy?.();', "    $('emptyHint').textContent = 'YouTube could not load.", '    retirePlayer();\n');
  replace("const messages = { 100:", "if (event.data === 5) return decoderStopped();\n        const messages = { 100:");
  replace(", 5: 'This video cannot play in this browser.'", "");
  replace("if (!playerReady || !room?.playback.video_id) return;\n  if (wrongVideo())",
    "if (!playerReady || !room?.playback.video_id || !retryVideo.hidden) return;\n  if (wrongVideo())");
  replace("const different = playerVideo !== pb.video_id || wrongVideo();",
    "const different = playerVideo !== pb.video_id || !retryVideo.hidden || wrongVideo();\n  retryVideo.hidden = true;");
  replace('playerReady ? player.getCurrentTime() : playbackPosition(room.playback, Date.now() + offset)',
    'playerReady && retryVideo.hidden ? player.getCurrentTime() : roomPosition(room.playback)');
  replace('onStateChange: onPlayerState,', `onApiChange: () => captions.sync(),
      onPlaybackQualityChange: event => {
        if (playerVideo && playerVideo === room?.playback?.video_id && !wrongVideo()) videoQuality.report(event.data);
      },
      onStateChange: onPlayerState,`);
  replace('const position = playbackPosition(pb, Date.now() + offset);','const position = roomPosition(pb);');
  replace("m: () => press('mute'),", "m: () => press('mute'), v: () => press('studioCaptions'),");
  return app;
};
