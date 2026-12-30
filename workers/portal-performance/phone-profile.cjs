'use strict';

// /app/ is a separate, installable companion. Patch only the reviewed entry.
// Leave the manifest, worker, offline fallback and phone-specific scripts alone.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {Script} = require('node:vm');
const {accountService, community, craftyddCSS} = require('./no-frames.cjs');

function pinned(file, expected) {
  const source = fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n');
  assert.equal(createHash('sha256').update(source).digest('hex'),expected,file);
  return source;
}
module.exports = function phoneProfile({documents,assets,asset,once}) {
  const before = pinned('phone-before.html','29d8586d691fc3536195bfff56fb969448e6b0d3eb820b16db370b1bc77e1d25');
  let after = before;
  function active(file) {
    const urls = Object.keys(assets).filter(url=>url.endsWith('-'+file) && documents[0].after.includes('"'+url+'"'));
    assert.equal(urls.length,1,file);
    return urls[0];
  }
  // These three scripts match phone's versions byte for byte in the original
  // web bundles. Keep the companion's individual script order and boundaries.
  function part(bundle, file) {
    const text = assets[active(bundle)];
    const pieces = text.split('// '+file+'\n');
    assert.equal(pieces.length,2,file);
    const end = pieces[1].indexOf('\n;\n// ');
    assert.ok(end>0,file);
    return pieces[1].slice(0,end);
  }
  function script(original, contents) {
    assert.doesNotMatch(contents,/repoFrames|frame_id|avatar[-_]frame|refreshFrames|frame-rewards|data-tab="(?:inventory|shop)"/);
    const name = 'phone-'+original.split('?')[0];
    new Script(contents,{filename:name});
    after = once(after, '"/'+original+'"', '"'+asset('portal',name,contents)+'"');
  }
  for (const file of ['account-knife-shop.css','avatar-frames.css']) {
    after = once(after, '<link rel="stylesheet" href="'+file+'">', '');
  }
  for (const file of ['avatar-frames.js?v=b0745846ad41','comp-run-cosmetics.js?v=808a644713ea',
    'account-knife-shop.js?v=1c875f4fe02c','account-runner-shop.js?v=4e4c77efc1d3']) {
    after = once(after, '<script src="/'+file+'"></script>', '');
  }
  after = once(after,'"/avatar-renderer.js?v=3ab32657a18c"','"'+active('avatar-renderer.js')+'"');
  after = once(after,'"/account-menu.js?v=4c8acd7e5658"','"'+active('account-menu.js')+'"');
  after = once(after,'</head>','<link rel="stylesheet" href="'+asset('portal','phone-profile.css',craftyddCSS)+'"></head>');
  script('repo-routes.js?v=526c0ea0617e',part('portal-shell.js','repo-routes.js'));
  script('account-profile.js?v=b464fa08ee0c',part('account-views.js','account-profile.js'));
  script('repo-messaging.js?v=6a1047f1ea4b',require('./inbox-build.cjs').messaging(part('community-ui.js','repo-messaging.js')));
  // Phone's own service and community code differ from the portal bundles.
  script('dashboard-service.js?v=28d64e0cdd73',accountService(pinned('phone-service-before.js',
    '28d64e0cdd73d3d1a230b27f250f1dad8aaec68eb826e4b294ec3d6cc3572edd')));
  script('repo-community.js?v=04a457d07e1d',community(pinned('../../repo-community.js',
    'ae23928b4f50c96019be0061e51210292dc0015de65b59967742c46b7aa1bf55')));
  documents.push({before,after});
};
