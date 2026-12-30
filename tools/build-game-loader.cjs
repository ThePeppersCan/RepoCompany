'use strict';
const fs = require('node:fs'), path = require('node:path');
const {createHash} = require('node:crypto');

// Login and game controllers have separate shadow roots. The phone omits the
// game script, so the login template supplies the shared animation runtime.
function brand(root, dist) {
  const source = path.join(root, 'desktop/renderer');
  const html = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
  const logo = html.match(/<div class="brand-loader"[^>]*>\s*<div class="brand-motion"><\/div>\s*<\/div>/)?.[0];
  if (!logo) throw Error('The shared desktop loading mark is missing.');
  fs.mkdirSync(path.join(dist,'assets'), {recursive:true});
  function publish(file, extension) {
    const relative = 'assets/rc-glass.' + extension;
    const code = fs.readFileSync(path.join(source, file),'utf8');
    if (!code.includes(relative)) throw Error('Missing loader asset reference in ' + file);
    const bytes = fs.readFileSync(path.join(source, relative));
    const version = createHash('sha256').update(bytes).digest('hex').slice(0,12);
    const name = 'assets/rc-glass-' + version + '.' + extension;
    if (!fs.existsSync(path.join(dist, name))) fs.writeFileSync(path.join(dist, name), bytes);
    return code.replaceAll(relative, '/' + name);
  }
  // Only install the factory. The desktop shell also binds a home shortcut
  // in the main document, which is outside the two web shadow roots.
  const script = publish('brand-motion.js','webm');
  const mount = script.indexOf('  const shell=document.querySelector(');
  if (mount < 0 || !script.slice(0, mount).includes('window.repoGlass=Object.freeze(')) {
    throw Error('The desktop brand runtime has changed. Check the web entry point.');
  }
  return {logo, css:publish('brand-motion.css','webp'), motion:script.slice(0, mount) + '})();\n'};
}

module.exports = function buildGameLoader(root, dist) {
  const {logo, css} = brand(root, dist);
  const markup = '<style>' + css + '\n:host{position:absolute;inset:0;display:grid;place-items:center;background:#000}.brand-loader{width:164px;height:164px}.brand-motion{display:block;width:100%;height:100%}</style>' + logo;
  fs.writeFileSync(path.join(dist,'repo-game-loader.js'),
    'window.mountRepoGameLoader = function(host) {\n' +
    '  const root = host.attachShadow({mode:"open"});\n' +
    '  root.innerHTML = ' + JSON.stringify(markup) + ';\n' +
    '  return host.repoBrandMotion = window.repoGlass.create(root.querySelector(".brand-motion"));\n' +
    '};\n');
};
module.exports.brand = brand;
