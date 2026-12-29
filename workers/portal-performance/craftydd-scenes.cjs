'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {Script} = require('node:vm');

// Keep the small rail images in place while the full-size captures decode.
// A slow request must not overwrite the image after navigating to another shot.
function showCapture(source, galleryImage) {
  const preview = source.src;
  galleryImage.src = preview;
  if (!source.dataset.capture) return;
  const capture = new Image();
  capture.src = source.dataset.capture;
  capture.decode().then(() => {
    if (galleryImage.src === preview) galleryImage.src = capture.src;
  }).catch(() => {}); // The preview remains usable offline.
}

module.exports = function scenes({portal,documents,assets,asset,hash,once,write}) {
  const paths = [];
  function publish(name) {
    const image = fs.readFileSync(path.join(__dirname,'scenes',name+'.webp'));
    assert.equal(image.toString('ascii',8,12),'WEBP');
    const url = '/rc041-'+hash(image).slice(0,16)+'-shelf-craftydd-'+name+'.webp';
    write('portal/shelf'+url,image);
    paths.push(url);
    return url;
  }
  const shots = require('./scenes/gallery.json').map(({name,caption,alt}) => ({
    preview: publish(name+'-preview'), capture: publish(name), caption, alt
  }));
  assert.equal(shots.length,3);
  const original = Object.keys(assets).find(name => name.endsWith('-portal-shell.js') && documents[0].after.includes(name));
  let js = assets[original];
  const block = js.match(/\{file:'craftydd\/prospect\.webp'[^\n]+\n\s*\{file:'craftydd\/byre\.webp'[^\n]+\n\s*\{file:'craftydd\/frostline\.webp'[^\n]+/);
  assert(block,'Craftydd gallery has changed');
  js = once(js,block[0],shots.map(shot=>JSON.stringify(shot)).join(',\n        '));
  js = once(js,'image.src = assets + shot.file;',`if (shot.capture) image.dataset.capture = shot.capture;
      else delete image.dataset.capture;
      image.src = shot.preview || assets + shot.file;`);
  js = once(js,'galleryImage.src = source.src;',`(${showCapture})(source, galleryImage);`);
  new Script(js);
  const next = asset('portal','portal-shell.js',js);
  for (const doc of documents.slice(0,2)) doc.after = once(doc.after,original,next);
  const marker = '].includes(url.pathname)) {\n      const image=await env.SHELF.fetch(request);';
  return once(portal,marker,','+paths.map(url=>JSON.stringify(url)).join(',')+marker);
};
