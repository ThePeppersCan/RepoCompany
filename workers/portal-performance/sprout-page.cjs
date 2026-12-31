'use strict';
// Inline the static page so the sandboxed preview can stay opaque-origin and
// the portable HTML can be opened offline with no loader or local web server.
const fs = require('node:fs');
const path = require('node:path');
const { Script } = require('node:vm');
const base = path.join(__dirname, '../../account-assets/sprout');
const read = name => fs.readFileSync(path.join(base,name),'utf8').replaceAll('\r\n','\n');
function buildSprout() {
  const types = {'.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'};
  const data = name => 'data:' + types[path.extname(name)] + ';base64,' +
    fs.readFileSync(path.join(base, name)).toString('base64');
  const notices = ['Outfit-LICENSE.txt','Inter-LICENSE.txt','CREDITS.txt'].map(read).join('\n');
  const css = read('sprout.css').replace(/url\("([\w-]+\.(?:woff2|webp))"\)/g,
    (_,name) => 'url("' + data(name) + '")');
  return read('index.html')
    .replace(/(src|href)="((?:\.\.\/toolshed\/)?[\w-]+\.(?:webp|svg))"/g,
      (_,attribute,name) => attribute+'="'+data(name)+'"')
    .replace('<link rel="stylesheet" href="sprout.css">', () => '<style>\n'+css+'\n</style>')
    .replace(/<script src="(scene|sprout)\.js"><\/script>/g, (_, file) => {
      const src=read(file+'.js');
      new Script(src, { filename:file+'.js' });
      return '<script>\n'+src+'\n</script>';
    })
    .replace('</html>', () => '<!--\n' + notices.replaceAll('--','- -') + '\n-->\n</html>');
}
module.exports=buildSprout;
if(require.main===module)fs.writeFileSync(process.argv[2],buildSprout());
