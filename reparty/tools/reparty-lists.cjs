'use strict';
// The Studio player refreshes these lists on room snapshots. Keep its unread,
// scroll and watch-clock logic, and only create rows whose content changed.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

module.exports = function(source) {
  const start = source.indexOf('function renderMembers(members) {');
  const end = source.indexOf('async function leaveRoom() {');
  const original = source.slice(start, end);
  assert(start >= 0 && end > start && source.lastIndexOf('function renderMembers(members) {') === start &&
    source.lastIndexOf('async function leaveRoom() {') === end, 'Unexpected Studio list boundaries');
  assert.equal(createHash('sha256').update(original).digest('hex'),
    'ca8211424d86b1eed736af6bdffa6798752c3ef74ae255b2655006b8a29ce85b',
    'Unexpected Studio member or message renderer');

  const helper = `// Look up rows only among this room's live children. Removing the children
// on leave releases every row, including its avatar and watch meter.
const roomRowValues = new WeakMap();
function reconcileRoomRows(container, records, fields, build) {
  const byKey = new Map();
  for (const row of container.children) {
    const values = roomRowValues.get(row);
    if (values) byKey.set(values[0], row);
  }
  const keep = new Set();
  const rows = records.map(record => {
    const key = record[fields[0]];
    const previous = byKey.get(key);
    if (previous) {
      byKey.delete(key);
      const values = roomRowValues.get(previous);
      if (fields.every((field, i) => record[field] === values[i])) {
        keep.add(previous);
        return previous;
      }
    }
    const row = build(record);
    roomRowValues.set(row, fields.map(field => record[field]));
    return row;
  });
  // Drop expired history first so a sliding chat window doesn't move every row.
  for (const row of Array.from(container.children)) if (!keep.has(row)) row.remove();
  let cursor = container.firstElementChild;
  for (const row of rows) {
    if (row === cursor) cursor = cursor.nextElementSibling;
    else container.insertBefore(row, cursor);
  }
}
`;
  const lists = original
    .replace("  $('participants').replaceChildren();\n  members.forEach(m => {",
      "  reconcileRoomRows($('participants'), members, ['user_id', 'name'], m => {")
    .replace("e.append(portrait, copy); $('participants').append(e);", "e.append(portrait, copy); return e;")
    .replace("  const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 70;",
      "  const scrollTop = container.scrollTop;\n  const nearBottom = container.scrollHeight - scrollTop - container.clientHeight < 70;")
    .replace("  container.replaceChildren();\n  if (!messages.length) container.append(node('p', 'First one here? Say hello.', 'muted'));\n  messages.forEach(m => {",
      "  if (!messages.length) container.replaceChildren(node('p', 'First one here? Say hello.', 'muted'));\n  else reconcileRoomRows(container, messages, ['id', 'user_id', 'display_name', 'created_at', 'body'], m => {")
    .replace("copy); container.append(e);", "copy); return e;")
    .replace("  if (nearBottom) container.scrollTop = container.scrollHeight;",
      "  container.scrollTop = nearBottom ? container.scrollHeight : scrollTop;");
  assert.equal(lists.split('reconcileRoomRows(').length, 3);
  assert.equal(lists.split('return e;').length, 3);
  return source.slice(0, start) + helper + lists + source.slice(end);
};
