'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {verifyBundle} = require('../tools/royal-build.cjs');
const {build} = require('../package.json');

function fixture() {
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  const contents = new Map();
  function entry(file) {
    const data = Buffer.from('contents of ' + file);
    const url = '/rc041-studio-' + hash(data).slice(0,16) + '-' + file;
    contents.set(url, data);
    return url;
  }
  function previous(url) { return url.replace(/[a-f0-9]{16}/, '0000000000000000'); }
  const views=entry('account-views.js'), nextMenu=entry('account-menu.js');
  const nextShell=entry('portal-shell.js'), nextCommunity=entry('community-ui.js');
  const css=entry('account-toolshed.css'), bootstrap=entry('account-toolshed.js'), script=entry('account-silk.js');
  for (const icon of ['repolink.png','riv.png','sprout.svg']) {
    contents.set('/account-assets/toolshed/'+icon, Buffer.from('icon '+icon));
  }
  contents.set('/account-assets/toolshed/sprout.html', Buffer.from('<html></html>'));
  const bundle = {
    views, previous:previous(views), nextMenu, menu:previous(nextMenu), nextShell, shell:previous(nextShell),
    nextCommunity, community:previous(nextCommunity),
    styles:'<link rel="stylesheet" href="'+css+'">',
    bootstrap:'<script src="'+bootstrap+'"></script>',
    scripts:'<script src="'+script+'"></script>',
    files:[...contents.keys()],
    sha256:Object.fromEntries([...contents].map(([url,data])=>[url,hash(data)]))
  };
  const names=[...bundle.files,'/assets.json'];
  return {bundle, names, contents, verify:()=>verifyBundle(bundle,names,url=>contents.get(url))};
}

test('all Windows package targets share the Royal build hook and bundle',()=>{
  assert.equal(build.beforePack, './tools/royal-build.cjs');
  assert.equal(typeof require('..' + build.beforePack.slice(1)).beforePack, 'function');
  assert(build.files.includes('royal-ui/**/*'));
  assert.equal(fixture().verify().files.length,11);
});

test('Royal validation rejects stale files, missing assets and case-insensitive duplicates',()=>{
  const noPreview=fixture();
  noPreview.bundle.files.pop();
  assert.throws(noPreview.verify,/Missing bundled Sprout preview/);
  const stale=fixture();
  stale.names.push('/rc041-studio-deadbeefdeadbeef-account-silk.js');
  assert.throws(stale.verify,/file list mismatch/);
  const missing=fixture();
  missing.names.shift();
  assert.throws(missing.verify,/file list mismatch/);
  const duplicate=fixture();
  duplicate.bundle.files.push('/account-assets/toolshed/RIV.png');
  assert.throws(duplicate.verify,/Duplicate/);
  const outside=fixture();
  outside.bundle.files.push('/account-assets/toolshed/../../unexpected.svg');
  assert.throws(outside.verify,/Invalid Royal asset/);
});

test('Royal validation checks binary bytes, content-addressed URLs and all injected markup',()=>{
  const changed=fixture();
  changed.contents.set('/account-assets/toolshed/riv.png',Buffer.from('different icon'));
  assert.throws(changed.verify,/asset digest mismatch/);
  const wrongHash=fixture();
  wrongHash.contents.set(wrongHash.bundle.views,Buffer.from('different views'));
  assert.throws(wrongHash.verify,/URL hash mismatch/);
  const missing=fixture();
  missing.bundle.nextMenu=missing.bundle.views;
  assert.throws(missing.verify,/Invalid Royal replacement/);
  const injected=fixture();
  injected.bundle.scripts+='<script>extra()</script>';
  assert.throws(injected.verify,/Invalid Royal markup/);
});
