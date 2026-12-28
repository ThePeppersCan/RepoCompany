// The room clock is authoritative. Keep a monotonic baseline for a playing
// snapshot with a missing, invalid or future timestamp. Repeated polls of
// that snapshot must never turn the reported starting position into a loop.
let clockKey, clockStart, recovering, advancing, previousState;
function roomPosition(pb) {
  const key = JSON.stringify([generation, pb.item_id, pb.video_id, pb.updated_at, pb.position, pb.playing]);
  if (clockKey !== key) {
    clockKey = key;
    clockStart = performance.now();
    recovering = null;
    previousState = null;
  }
  const now = Date.now() + offset;
  if (!pb.playing || Date.parse(pb.updated_at) <= now) return playbackPosition(pb, now);
  return Math.max(0, Number(pb.position) || 0) + (performance.now() - clockStart) / 1000;
}

// Retire old event handlers before destroy(), which may itself dispatch events.
let playerEpoch = 0, nativeControls = false;
function retirePlayer() {
  ++playerEpoch;
  clearTimeout(playerReadyTimer);
  clearTimeout(skipTimer);
  const old = player;
  player = null;
  playerReady = false;
  playerVideo = null;
  previousState = null;
  retryVideo.hidden = true;
  old?.destroy?.();
  if (!$('youtubePlayer')) {
    const target = node('div');
    target.id = 'youtubePlayer';
    $('screen').prepend(target);
  }
  videoQuality.report();
}

// A decoder failure can report a zero time, pause and end in quick
// succession. Keep that failure local and leave the room clock alone.
const retryVideo = node('button', 'Retry video');
retryVideo.id = 'studioRetry';
retryVideo.type = 'button';
retryVideo.hidden = true;
retryVideo.title = 'Reconnect to YouTube at the current room position';
$('seek').after(retryVideo);
retryVideo.onclick = () => {
  if (retryVideo.hidden || !room?.playback?.video_id) return;
  reconnectVideo();
};

// One local reconnect per failure. Arm it again only after the replacement
// has genuinely played. A seek, a stalled clock or repeated errors on startup
// must never turn into a loop of iframe loads.
let recovery;
function reconnectVideo() {
  const pb = room.playback;
  recovery = {generation, item:pb.item_id, video:pb.video_id, elapsed:0};
  retirePlayer();
  // applyPlayback reads the latest room clock when the new player is ready.
  // The failed player often reports 0 here, even halfway through a video.
  run(() => applyPlayback(true));
}
function sameRecovery(pb) {
  return recovery && recovery.generation === generation &&
    recovery.item === pb.item_id && recovery.video === pb.video_id;
}
function observeRecovery(pb, now, current, state) {
  if (!recovery) return;
  if (!sameRecovery(pb)) { recovery = null; return; }
  if (state !== 1 || !pb.playing || localPaused) { recovery.time = undefined; return; }
  const step = current - recovery.time;
  const wall = (now - recovery.at) / 1000;
  recovery.time = current;
  recovery.at = now;
  if (step > 0 && step <= wall + .5 && wall < 3) recovery.elapsed += Math.min(wall, step);
  if (recovery.elapsed >= 20) recovery = null;
}
function decoderStopped() {
  const pb = room?.playback;
  if (!playerVideo || playerVideo !== pb?.video_id || !retryVideo.hidden) return;
  if (connectionReady && pb.playing && !localPaused && !blocked && !sameRecovery(pb)) {
    reconnectVideo();
    return;
  }
  retryVideo.hidden = false;
  document.documentElement.classList.remove('studio-idle');
  $('television').classList.remove('controls-asleep');
  videoQuality.report();
  notify('YouTube stopped playback. Retry to rejoin the room here.');
}

function createRoomPlayer(options) {
  const ticket = ++playerEpoch;
  const events = {};
  for (const [name, handler] of Object.entries(options.events)) {
    events[name] = event => {
      if (ticket === playerEpoch) handler(event);
    };
  }
  return new window.YT.Player('youtubePlayer', {...options, events});
}

function recoverVideo() {
  if (recovering === clockKey) return;
  recovering = clockKey;
  playerVideo = null;
  run(() => applyPlayback(true));
}

function onPlayerState(event) {
  if (!playerReady || sunoActive() || vdoActive() || !retryVideo.hidden) return;
  const pb = room?.playback;
  if (!pb?.video_id || !connectionReady || playerVideo !== pb.video_id) return;
  if (wrongVideo()) { recoverVideo(); return; }
  const state = event.data;
  if (state === 1 || state === 5) captions.sync();
  if (localPaused) return;
  if (state === 1 && blocked) { blocked = false; $('enablePlayback').hidden = true; }
  const wasCued = previousState === 5 || previousState === 2;
  if (state !== 3) previousState = state; // BUFFERING can follow CUED.
  if (blocked || pendingPlayback) return;
  if (state === 0 && pb.playing) {
    // ENDED can be delivered late after a source switch. With repeat enabled
    // even one false Next starts a one-item queue all over again.
    if (player.getPlayerState() !== 0 || loadedVideo() !== pb.video_id || advancing === clockKey) return;
    const duration = player.getDuration();
    if (!(duration > 0 && player.getCurrentTime() >= duration - Math.min(1.5, duration * .15))) return;
    const current = playingEntry();
    if (!current) return;
    const finished = advancing = clockKey;
    run(async () => {
      try {
        await mutate('next', {playlist_id:current.playlist.id, item_id:current.item.id, revision:room.revision});
      } finally {
        if (advancing === finished) advancing = null;
      }
    });
    return;
  }
  // A click on a cued, paused video may arrive before the load guard ends.
  if (performance.now() < suppressUntil && !(state === 1 && !pb.playing && wasCued)) return;
  if (state === 2 && player.getCurrentTime() < .25 && roomPosition(pb) > 2.5) return;
  if ((state === 1 && !pb.playing) || (state === 2 && pb.playing)) {
    if (player.getPlayerState() === state && loadedVideo() === pb.video_id)
      run(() => publishPlayback(state === 1, player.getCurrentTime()));
  }
}

function correctPlayback(now, current, duration, state) {
  const pb = room.playback;
  observeRecovery(pb, now, current, state);
  if (!pb.playing || localPaused || blocked || pendingPlayback || !connectionReady ||
      now < suppressUntil || now - lastCorrection <= 5000 || ![1,2].includes(state)) return;
  const target = roomPosition(pb);
  // A timer can catch a stalled viewer up. Rewinding belongs to a real room
  // change (seek/replay) or an explicit resync, never to a periodic tick.
  if (target - current <= 2.5 || !(duration > 0) || target >= duration) return;
  lastCorrection = now;
  run(() => applyPlayback(true));
}
