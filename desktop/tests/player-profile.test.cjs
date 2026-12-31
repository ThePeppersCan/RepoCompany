'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the shipped view independently of the avatar editor and achievement app.
const {views} = require('../royal-ui/assets.json');
const bundle = fs.readFileSync(path.join(__dirname, '../royal-ui', views), 'utf8');
const start = bundle.indexOf('// account-profile.js');
const end = bundle.indexOf('// achievement-model.js');
assert.ok(start >= 0 && end > start, 'Missing bundled profile module');
const window = {repoAchievementState: {summary() { assert.fail('Read viewer achievements'); }}};
vm.runInNewContext(bundle.slice(start, end), {window}, {filename: views});

const games = [{id:'morogue', name:'Morogue', genre:'Action roguelite'}];
const activity = hours => [{game:'morogue', played_ms:hours * 3600000, last_played:Date.now()}];
function render(overrides = {}, socialError = '') {
  const player = {
    username:'rowan', relationship:'accepted', activity:activity(8),
    profile:{display_name:'Rowan <Oak>', bio:'A "quiet" & <bright> day', repo_score:2465},
    mutual_friends:[{username:'fern', display_name:'Fern <Pine>'}],
    ...overrides
  };
  const state = {social:{activity:activity(2)}, socialError};
  return window.repoProfile.player({player, games, state, target:player.username});
}

test('player activity compares matching game times without owner controls or achievement data', () => {
  const html = render();
  assert.match(html, /Their time.*<b>8\.0<\/b>.*Your time.*<b>2\.0<\/b>/s);
  assert.match(html, /2,465/);
  assert.doesNotMatch(html, /data-edit-|data-tab="achievements"|data-open-achievements/);
  const stale = render({}, 'Offline');
  assert.match(stale, /No recorded time/);
  assert.doesNotMatch(stale, /<b>2\.0<\/b>/);
});

test('friendship actions target the player and escape visible profile fields', () => {
  const html = render();
  assert.match(html, /data-message-player="rowan"/);
  assert.match(html, /data-remove-friend="rowan"/);
  assert.match(html, /data-friend-profile="fern"/);
  assert.match(html, /Rowan &lt;Oak&gt;/);
  assert.match(html, /&quot;quiet&quot; &amp; &lt;bright&gt;/);
  assert.match(html, /Fern &lt;Pine&gt;/);
  assert.doesNotMatch(html, /<Oak>|<bright>|<Pine>|data-friend-action=/);
  const incoming = render({relationship:'incoming'});
  assert.match(incoming, /data-friend-action="accept"/);
  assert.match(incoming, /data-friend-action="decline"/);
  assert.doesNotMatch(incoming, /data-message-player|data-remove-friend/);
});

test('private and failed responses suppress any remaining player data', () => {
  const locked = render({locked:true, relationship:'none'});
  const failed = render({error:'Unavailable <retry>'});
  assert.match(locked, /data-friend-action="request"/);
  assert.match(failed, /data-retry-profile/);
  assert.match(failed, /Unavailable &lt;retry&gt;/);
  for (const html of [locked, failed]) {
    assert.doesNotMatch(html, /Rowan|quiet|2,465|fern|Morogue|profile-recent-games|data-message-player/);
  }
});
