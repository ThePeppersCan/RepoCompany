'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');

const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file));
const text=file=>read(file).toString('utf8').replaceAll('\r','');
test('Afterglow shares a bounded hover between the desktop toolbar and the portal',()=>{
 const src=text('../repo-reparty-intro.js');
 const hover=text('renderer/afterglow.js');
 assert.equal(hover,src.split(' // Room entrance only.')[0]+'})();\n');
 assert.doesNotMatch(src,/\b(?:requestAnimationFrame|setInterval|setTimeout)\s*\(|\binfinite\b/);
 assert.match(hover,/tracks\(.+,450\)/);
 assert.match(src,/tracks\(scene,1550\)/);
 assert.match(src,/prefers-reduced-motion/);
 assert.match(src,/visibilitychange/);
 assert.match(text('renderer/index.html'),/afterglow\.js[\s\S]+media-controls\.js/);
 const {logo}=require('../../tools/build-afterglow-room.cjs').artwork();
 assert.equal(text('../assets/reparty/reparty-tv.svg').trim(),logo(36,false,'ag36'));
 assert.equal(text('../assets/reparty/afterglow-small.svg').trim(),logo(21,false,'ag21'));
 assert.deepEqual(read('renderer/assets/reparty-tv.svg'),read('../assets/reparty/afterglow-small.svg'));
});
test('The launcher packages the approved portrait and wide Reparty artwork locally',()=>{
 const assets=JSON.parse(text('royal-ui/assets.json'));
 const workspace=text('royal-ui'+assets.nextWorkspaces);
 for(const file of ['afterglow.webp','afterglow-wide.webp']){
  const asset='/account-assets/toolshed/'+file;
  assert(assets.files.includes(asset));
  assert(workspace.includes(asset));
  assert.deepEqual(read('royal-ui'+asset),read('../assets/reparty/'+file));
 }
 assert(workspace.includes('repoRepartyHover={mount}'));
 assert(!workspace.includes('/assets/reparty/reparty-tv.svg'));
});
