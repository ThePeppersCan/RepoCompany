'use strict';

// The portal starts from pinned bundles with their own workspace changes.
// Copy only the shared polling code from the two canonical clients.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {Script} = require('node:vm');

function unique(text, token) {
  const at = text.indexOf(token);
  assert.ok(at >= 0 && at === text.lastIndexOf(token), 'Expected one inbox marker: ' + token);
  return at;
}

function patch(source, file, original, updated, end, before, after) {
  const client = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8').replaceAll('\r\n', '\n');
  const start = unique(source, original), finish = unique(source, end);
  const from = unique(client, updated), to = unique(client, end);
  assert.ok(start < finish && from < to, 'Unexpected inbox code order in ' + file);
  unique(source, before);
  unique(client, after);
  const output = (source.slice(0, start) + client.slice(from, to) + source.slice(finish)).replace(before, after);
  new Script(output, {filename:file});
  return output;
}

exports.messaging = source => patch(source, 'repo-messaging.js',
  '  async function refreshInbox() {', '  // One delivery per poll.',
  '    const newest = result.conversations',
  'window.repoMessaging = Object.freeze({open, close, getState:',
  'window.repoMessaging = Object.freeze({open, close, takeCommunityInbox, getState:');

exports.community = source => patch(source, 'repo-community.js',
  ' async function pollInbox(){', ' async function pollInbox(){',
  '   channelInbox=new Map(result.channels.map(',
  'window.repoCommunity=Object.freeze({show,voiceName,openChannel,isReading,refresh:',
  'window.repoCommunity=Object.freeze({show,voiceName,openChannel,isReading,pollInbox,refresh:');
