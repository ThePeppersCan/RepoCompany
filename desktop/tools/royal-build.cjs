'use strict';
// npm run build:royal -- <reviewed-0.1.48/site.mjs> [--prepare-only]
// npm run verify:royal and every electron-builder target use the committed bundle.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { createRoyalPortal } = require('../lib/royal-portal.cjs');

const root = path.resolve(__dirname, '..');
const target = path.join(root, 'royal-ui');
const modulePath = /^\/rc041-studio-([a-f0-9]{16})-([\w-]+\.(?:js|css|svg))$/;
const sproutPage = '/account-assets/toolshed/sprout.html';
const imagePath = /^\/account-assets\/(?:panorama|game-banners|toolshed)\/[\w-]+\.(?:webp|jpg|png|svg)$/;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function checkNames(bundle) {
  assert(Array.isArray(bundle.files) && bundle.files.length, 'Missing Royal files');
  const seen = new Set();
  for (const name of bundle.files) {
    assert(typeof name === 'string' && (modulePath.test(name) || imagePath.test(name) || name === sproutPage), 'Invalid Royal asset ' + name);
    assert(!seen.has(name.toLowerCase()), 'Duplicate Royal asset ' + name);
    seen.add(name.toLowerCase());
  }
  // Only the reviewed portal replacements and their ordered tags are injected.
  const replacements = [['previous','views'], ['menu','nextMenu'], ['shell','nextShell'], ['community','nextCommunity']];
  // Earlier verified bundles predate some of the optional replacements.
  for(const [from,to] of [['identity','nextIdentity'],['collection','nextCollection'],['workspaces','nextWorkspaces']]){
    if(from in bundle || to in bundle) replacements.push([from,to]);
  }
  for (const [old, next] of replacements) {
    const original = modulePath.exec(bundle[old]);
    assert(original && !bundle.files.includes(bundle[old]) && bundle.files.includes(bundle[next]) &&
      modulePath.exec(bundle[next])?.[2] === original[2], 'Invalid Royal replacement ' + next);
  }
  for (const field of ['styles','bootstrap','scripts']) {
    const tags = bundle[field];
    assert(typeof tags === 'string' && tags, 'Missing Royal ' + field);
    const urls = [...tags.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
    const expected = urls.map(url => {
      const style = field === 'styles';
      assert(bundle.files.includes(url) && url.endsWith(style ? '.css' : '.js'), 'Unknown Royal reference ' + url);
      return style ? '<link rel="stylesheet" href="'+url+'">' : '<script src="'+url+'"></script>';
    }).join('');
    assert.equal(tags, expected, 'Invalid Royal markup in ' + field);
  }
  assert(bundle.files.includes(sproutPage), 'Missing bundled Sprout preview');
  for (const icon of ['repolink.png','riv.png','sprout.svg']) {
    assert(bundle.files.includes('/account-assets/toolshed/' + icon), 'Missing Toolshed icon ' + icon);
  }
}

// Pin images as well as scripts. The full digests live in the tracked manifest.
// The URL prefix must also match the actual file, independently of the manifest.
function digests(bundle, read) {
  checkNames(bundle);
  return Object.fromEntries(bundle.files.map(name => {
    const bytes = read(name);
    assert(bytes.length, 'Empty Royal asset ' + name);
    const digest = sha256(bytes);
    const hashed = modulePath.exec(name);
    if (hashed) assert(digest.startsWith(hashed[1]), 'Royal URL hash mismatch ' + name);
    return [name, digest];
  }));
}

function verifyBundle(bundle, names, read) {
  checkNames(bundle);
  assert.deepEqual([...names].sort(), [...bundle.files, '/assets.json'].sort(), 'Royal package file list mismatch');
  assert.deepEqual(digests(bundle, read), bundle.sha256, 'Royal asset digest mismatch');
  return bundle;
}

function verifyDirectory(dir = target) {
  const names = [];
  function visit(folder, prefix) {
    assert(fs.lstatSync(folder).isDirectory(), 'Expected a regular Royal directory: ' + folder);
    for (const file of fs.readdirSync(folder)) {
      const absolute = path.join(folder, file);
      const stat = fs.lstatSync(absolute);
      if (stat.isDirectory()) visit(absolute, prefix + file + '/');
      else {
        assert(stat.isFile() && stat.nlink === 1, 'Unexpected link or special Royal file: ' + absolute);
        names.push(prefix + file);
      }
    }
  }
  visit(dir, '/');
  const read = name => fs.readFileSync(path.join(dir, name.slice(1)));
  return verifyBundle(JSON.parse(read('/assets.json')), names, read);
}

function prepare(source) {
  const stage = path.join(root, 'build', 'royal-stage');
  execFileSync(process.execPath, [path.join(root, '../workers/portal-performance/royal-index.cjs'), source, stage], {stdio:'inherit'});
  const input = path.join(stage, 'royal-ui');
  const bundle = JSON.parse(fs.readFileSync(path.join(input, 'assets.json')));
  bundle.sha256 = digests(bundle, name => fs.readFileSync(path.join(input, name.slice(1))));
  const table = file => JSON.parse(fs.readFileSync(file, 'utf8').split(/\r?\n/).find(line => line.startsWith('const documents=')).slice(16,-1));
  const before = table(source), after = table(path.join(stage, 'site.mjs'));
  const royal = createRoyalPortal(stage);
  for (let i = 0; i < before.length; i++) {
    assert(royal.prepare(before[i].after) === after[i].after, 'Desktop entry mismatch ' + i);
  }
  // Never wipe the tree or overwrite local edits. Only prune paths from a
  // completely verified previous manifest after the new files have copied.
  const prior = fs.existsSync(target) ? verifyDirectory(target).files : [];
  for (const name of bundle.files) {
    const to = path.join(target, name.slice(1));
    fs.mkdirSync(path.dirname(to), {recursive:true});
    fs.copyFileSync(path.join(input, name.slice(1)), to);
  }
  for (const name of prior) {
    if (!bundle.files.includes(name)) fs.unlinkSync(path.join(target, name.slice(1)));
  }
  fs.writeFileSync(path.join(target,'assets.json'), JSON.stringify(bundle) + '\n');
  verifyDirectory();
  console.log('Verified both desktop pages, unchanged companion and ' + bundle.files.length + ' Royal assets.');
}

async function beforePack() {
  const bundle = verifyDirectory();
  console.log('Verified ' + bundle.files.length + ' Royal assets for Windows.');
}

async function main(args) {
  if (args.length === 1 && args[0] === '--verify') return beforePack();
  assert(args[0] && !args[0].startsWith('--') && (args.length === 1 || (args.length === 2 && args[1] === '--prepare-only')),
    'Supply the reviewed Windows 0.1.48 portal site.mjs [--prepare-only] or --verify.');
  prepare(path.resolve(args[0]));
  if (args.includes('--prepare-only')) return;
  const builder = require('electron-builder');
  await builder.build({
    targets:builder.Platform.WINDOWS.createTarget(['dir'], builder.Arch.x64), projectDir:root, publish:'never',
    config:{electronDist:path.join(root,'node_modules','electron','dist'), beforePack}
  });
}

module.exports = { beforePack, verifyBundle, verifyDirectory };
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode=1; });
