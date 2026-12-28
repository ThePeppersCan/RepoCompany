'use strict';
// This checkout predates guest and VDO support. Patch only verified deployed inputs.
// See LOW-POWER.md. No publishing, configuration changes or authenticated traffic.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const hash = text => createHash('sha256').update(text).digest('hex');
const pinned = {
  'index.html':'7a7ca5b21cf48939f9894ee1206ee22ab9319f67deab7976e13de2b7d20ce54f',
  'app.js':'5c61e11ce43ae33e2dbcd674530c489647c49d3baa9996704b1c7ae97e973c96',
  'profiles.js':'47df9a8c8fdcc5875b31f01ce2fb73a0a9c0f6d51855e1caf78366c1fb8aa993',
  'viewing.css':'b43c902cd2c6214b40964a02df92e3f25d1cf653cf708aaec9fb344cd091768d'
};
const once = (src,find,replace) => {
  assert.equal(src.split(find).length,2,'Unexpected source for '+find);
  return src.replace(find,()=>replace);
};

async function capture(root) {
  const origin='https://repocompany.uk';
  const visited=new Set();
  async function read(url) {
    const {pathname,origin:host}=url;
    if (visited.has(pathname) || pathname==='/vendor/supabase.js') return;
    assert.equal(host,origin);
    assert.ok(pathname==='/reparty/' || /^\/(?:reparty\/|assets\/reparty\/)?[\w-]+\.(?:m?js|css|svg)$/.test(pathname));
    visited.add(pathname);
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error(pathname+' HTTP '+response.status);
    const text=await response.text();
    const file=path.join(root,pathname,pathname.endsWith('/')?'index.html':'');
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,text);
    const deps=text.matchAll(/(?:src=|href=|from |import |@import )["']([./\w-]+\.(?:js|mjs|css|svg)(?:\?v=[0-9a-f]{12})?)["']/g);
    await Promise.all(Array.from(deps,m=>read(new URL(m[1],url))));
  }
  await read(new URL('/reparty/?embedded=1',origin));
}

function profiles(src) {
  // Retain the full frame image. Tiny roster/chat avatars don't need two
  // 320x320 canvases and a continuous overlay renderer per participant.
  src=once(src,'window.repoAvatar?.hydrate(element); window.repoFrames?.hydrate(element);picture(element,profile);',
    "const frame = element.querySelector('.repo-avatar-frame');\n    frame?.removeAttribute('data-avatar-frame');\n    frame?.querySelector('canvas')?.remove();\n    window.repoAvatar?.hydrate(element);picture(element,profile);");
  src=once(src,'profiles = new Map((data.profiles', 'const old = profiles;\n        profiles = new Map((data.profiles');
  return once(src,"        document.querySelectorAll('.avatar[data-user-id]').forEach(paint);",String.raw`        const changed = new Set();
        for (const id of new Set([...old.keys(), ...profiles.keys()])) {
          if (JSON.stringify(old.get(id)) !== JSON.stringify(profiles.get(id))) changed.add(id);
        }
        document.querySelectorAll('.avatar[data-user-id]').forEach(element => {
          const id = element.dataset.userId;
          if (changed.has(id)) paint(element);
          else if (profiles.get(id)?.photo_version && !element.querySelector('.repo-profile-photo')) {
            picture(element,profiles.get(id)); // Retry a failed download, even when the profile hasn't changed.
          }
        });`);
}

function styles(src) {
  // Static flecks keep the same texture without repainting every visible rail on every display refresh.
  src=once(src,' animation: level-motes 9s linear infinite;','');
  src=once(src,'@keyframes level-motes { to { background-position: 39px 0,57px 0; } }\n','');
  return src+String.raw`
/* Use a short cue on track start. The meter remains visible throughout playback. */
.queue[data-playing="true"] .track-meter i { animation-iteration-count: 1; }
.music-art .music-light, .music-art .music-mark { animation-iteration-count: 1; }
html[data-repo-portal-visible="false"] :is(.track-meter i, .music-light, .music-mark) { animation-play-state: paused; }
`;
}

const presentation=String.raw`// An embedded room can stay connected while its dialog is closed or a game
// covers the launcher. Keep media and sync running, skip invisible presentation.
const panel = window.frameElement?.closest('#repo-reparty');
const portal = window.frameElement?.ownerDocument.documentElement;
let visible = true;
function syncPresentation() {
  visible = !document.hidden && (!panel || panel.open) && portal?.dataset.repoPortalVisible !== 'false';
  document.documentElement.dataset.repoPortalVisible = String(visible);
}
const visibility = new MutationObserver(syncPresentation);
function observePresentation() {
  if (panel) visibility.observe(panel, {attributes:true, attributeFilter:['open']});
  if (portal) visibility.observe(portal, {attributes:true, attributeFilter:['data-repo-portal-visible']});
  syncPresentation();
}
observePresentation();
document.addEventListener('visibilitychange', syncPresentation);
addEventListener('pagehide', () => visibility.disconnect());
addEventListener('pageshow', event => { if (event.persisted) observePresentation(); });

function setLabel(id, value) {
  const target = $(id);
  if (target.textContent !== value) target.textContent = value;
}
function publishMedia() {
  const next = mediaState();
  setLabel('workspaceRoomName', next.room || 'Rooms');
  setLabel('workspaceConnection', next.connected ? 'Connected' : next.active ? 'Reconnecting…' : 'Choose a room');
  // A new wall-clock stamp on its own is not a playback change. Preserve
  // position and all control fields in both the signature and the message.
  const signature = JSON.stringify(next, (key,value) => key === 'sampledAt' ? undefined : value);
  if (signature === lastMediaState) return;
  lastMediaState = signature;
  if (parent !== window) parent.postMessage({type:'repo-reparty-state',state:next},location.origin);
}
let mediaTimer, watchTimer, timelineTimer;
function startRoomTimers() {
  mediaTimer = setInterval(publishMedia, 2000);
  watchTimer = setInterval(watchClock.sample, 1000);
  timelineTimer = setInterval(updatePlayback, 500);
}
function stopRoomTimers() {
  clearInterval(mediaTimer);
  clearInterval(watchTimer);
  clearInterval(timelineTimer);
}
`;

function player(src) {
  src=src.slice(0,src.indexOf('function publishMedia()'))+presentation+src.slice(src.indexOf('function saveAudio()'));
  src=once(src,'setInterval(watchClock.sample, 1000);\ndocument.addEventListener', 'document.addEventListener');
  src=once(src,'  watchClock.finish();','  stopRoomTimers();\n  watchClock.finish();');
  src=once(src,"  applySnapshot(data);\n  $('lobby').close();","  applySnapshot(data);\n  startRoomTimers();\n  $('lobby').close();");
  src=once(src,'  room = data.room;',String.raw`  const nameChanged = !room || room.name !== data.room.name;
  const modeChanged = !room || JSON.stringify(room.settings) !== JSON.stringify(data.room.settings);
  const countChanged = latestMembers.length !== data.members.length;
  const oldQueue = queueSignature;
  room = data.room;
  if (nameChanged) {`);
  src=once(src,'  latestMembers = data.members;\n  renderModes();','  }\n  latestMembers = data.members;\n  if (modeChanged) renderModes();');
  src=once(src,'  setConnected(true,','  if (!connectionReady || playbackChanged || nameChanged || countChanged || oldQueue !== queueSignature) {\n  setConnected(true,');
  src=once(src,"  $('togglePlay').setAttribute('aria-label', room.playback.playing ? 'Pause for everyone' : 'Play for everyone');\n",'');
  src=once(src,'  profiles.refresh([','  }\n  profiles.refresh([');
  src=once(src,'  mediaControls();\n  if (playbackChanged)','  if (playbackChanged)');
  src=once(src,"  $('queue').dataset.playing = String(!!room.playback.playing);",String.raw`  const playing = String(!!room.playback.playing);
  if ($('queue').dataset.playing !== playing) $('queue').dataset.playing = playing;`);
  src=once(src,'    if (!person) continue;','    if (!person || previous === ms) continue;');
  src=once(src,'setInterval(() => {\n  if (vdoActive()) {',String.raw`function updatePlayback() {
  const show = visible && !$('television').classList.contains('controls-asleep');
  if (vdoActive()) {`);
  src=once(src,'}, 500);\n\nasync function run','}\n\nasync function run');
  src=once(src,"    $('seek').max = duration; $('seek').value = Math.min(position, duration);",
    "    if (show) updateSeek(duration, Math.min(position, duration));");
  src=once(src,"  if (document.activeElement !== $('seek')) { $('seek').max = Math.max(duration, 1); $('seek').value = current; }",
    "  if (show && document.activeElement !== $('seek')) updateSeek(Math.max(duration, 1), current);");
  src=once(src,'function updatePlayback() {',String.raw`function updateSeek(max, value) {
  const seek = $('seek');
  if (seek.max !== String(max)) seek.max = max;
  if (seek.value !== String(value)) seek.value = value;
}
function updatePlayback() {`);
  const start=src.indexOf('function updatePlayback() {');
  const end=src.indexOf('async function run',start);
  const progress=src.slice(start,end).replaceAll(/\$\('videoTime'\)\.textContent = (.*);/g,"if (show) setLabel('videoTime', $1);");
  assert.equal(progress.match(/if \(show\) setLabel/g).length,3);
  return src.slice(0,start)+progress+src.slice(end);
}

function build(workspace) {
  const folder=path.join(workspace,'live','reparty');
  const src={};
  for (const [name,expected] of Object.entries(pinned)) {
    const text=fs.readFileSync(path.join(folder,name),'utf8');
    assert.equal(hash(text),expected,name+' no longer matches the reviewed release. Check changes before building.');
    src[name]=text;
  }
  const dest=path.join(workspace,'optimized','reparty');
  const assets={};
  function asset(name,text) {
    const key='low-power-'+hash(text).slice(0,16)+'-'+name;
    assets[key]=text;
    return key;
  }
  const profile=asset('profiles.js',profiles(src['profiles.js']));
  const app=asset('app.js',once(player(src['app.js']),'./profiles.js?v=8a3541de0c90','./'+profile));
  const css=asset('viewing.css',styles(src['viewing.css']));
  assets['index.html']=once(once(src['index.html'],'app.js?v=5c61e11ce43a',app),'viewing.css?v=b43c902cd2c6',css);
  fs.mkdirSync(dest,{recursive:true});
  for (const [name,text] of Object.entries(assets))fs.writeFileSync(path.join(dest,name),text);
  console.log('Reparty overlay:',Object.keys(assets).join(', '));
}
async function main() {
  const workspace=path.resolve(process.argv[2] || '../reparty-test');
  if (process.argv.includes('--capture')) await capture(path.join(workspace,'live'));
  build(workspace);
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={build};
