'use strict';
// The pinned Studio player combines all playlists and builds its action dialog
// on demand. Keep those differences and use the same row filter as Pages.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function withQueueFilter(app) {
  function replace(marker, code) {
    assert.equal(app.split(marker).length, 2, 'Missing or duplicate queue hook: ' + marker);
    app = app.replace(marker, () => code);
  }
  const source = fs.readFileSync(path.join(__dirname, '../queue-filter.mjs'), 'utf8')
    .replaceAll('\r\n', '\n').replace('export function createQueueFilter', 'function createQueueFilter');
  replace('function renderPlaylists() {', source + `
const queueView = createQueueFilter($('queue'), text => 'No track matches “' + text + '”.');
function renderPlaylists() {`);
  replace('settings?.next_id, !!settings, queueFilter]);', 'settings?.next_id, !!settings]);');
  replace("isRowVisible(list.querySelector('.is-playing'))", "isRowVisible(list.querySelector('.is-playing:not([hidden])'))");
  const start = app.indexOf('  const query = queueFilter.trim().toLowerCase();');
  const end = app.indexOf('  rows.forEach(({ item, playlist: p, index }) => {', start);
  assert(start >= 0 && end > start && app.slice(start, end).includes('const rows = tracks.map('),
    'Unexpected Studio playlist rendering code');
  replace(app.slice(start, end) + '  rows.forEach(({ item, playlist: p, index }) => {',
    '  const fragment = document.createDocumentFragment();\n  tracks.forEach(({ item, playlist: p }, index) => {');
  replace('    window.repoStudio?.item(li,item);', '    window.repoStudio?.item(li,item);\n    queueView.add(li, item);');
  replace("  const playingRow = list.querySelector('.is-playing');",
    "  const playingRow = list.querySelector('.is-playing:not([hidden])');");
  replace('  list.append(fragment);\n  list.scrollTop = scrollTop;',
    '  list.append(fragment);\n  queueView.apply(queueFilter);\n  list.scrollTop = scrollTop;');
  replace("queueFilter = ''; $('queueSearch').value = ''; }", "queueFilter = ''; $('queueSearch').value = ''; queueView.apply(queueFilter); }");
  replace('function renderPlaylistsIfRoom() { if (room) renderPlaylists(); }',
    'function renderPlaylistsIfRoom() { if (room) queueView.apply(queueFilter); }');
  return app;
};
