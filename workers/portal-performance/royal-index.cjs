'use strict';

// node royal-index.cjs <reviewed-0.1.48/site.mjs> <output/site.mjs>
// A local build only. Keep the original match strings, phone companion, routes,
// and every immutable URL used by already-open pages.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {Script} = require('node:vm');
const read = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const root = file => read(path.resolve(__dirname, '../..', file));
const hash = text => createHash('sha256').update(text).digest('hex');
const snapshot = 'e1ea44fd2f920f75adbde915f39170f146b0e4bfe619e63c6c3a95502c1e6abd';

function marker(text, token) {
  const at = text.indexOf(token);
  assert(at >= 0 && at === text.lastIndexOf(token), 'Missing or ambiguous marker: '+token.slice(0,80));
  return at;
}
function replace(text, from, to) {
  const at = marker(text, from);
  return text.slice(0, at) + to + text.slice(at + from.length);
}
function section(text, start, end) {
  const left = marker(text, start), right = marker(text, end);
  assert(left < right, 'Unexpected order: '+start+' / '+end);
  return text.slice(left, right);
}

function desktopViews(original) {
  // Reuse the owner's profile components for player visits. Retain the portal hub,
  // achievements, artwork (including Craftydd) and shared friendItem intact.
  const old = section(original, '// account-profile.js\n', '// achievement-model.js\n');
  const next = ' function achievements({state,games})';
  const target = section(old, ' function render({state,games})', next);
  const local = root('account-profile.js');
  let self = section(local, ' function friendItem(', next);
  marker(self, ' function render({state,games})');
  self = self.replaceAll('friendItem(', 'selfFriendItem(')
    .replace('const all=catalog(games)', 'const all=games')
    .replaceAll("${window.repoFrames?.markup(friend.frame_id)||''}", '')
    .replaceAll("${window.repoFrames?.markup(profile?.frame_id)||''}", '');
  const collection = '<section class="profile-collection">';
  if (self.includes(collection)) self = replace(self, section(self, collection, '</aside>'), '');
  assert.doesNotMatch(self, /profile-collection|data-binder|data-tab="(?:inventory|shop)"|catalog\(|demoLibrary|repoFrames|frame_id|avatar-frame/);
  for (const token of ['profile-recent-games', 'profile-meter', 'account-assets/royal-wibs.svg', 'account-assets/royal-wibs-small.svg']) {
    assert(self.includes(token), 'Missing profile component: '+token);
  }
  assert(old.includes("game.id==='craftydd'") && old.includes('original-case-assets/craftydd/wordmark.png'));
  const dates=section(old,' function lastPlayed(value)', ' function artwork(game)');
  const compact=section(local,' function lastPlayed(value,compact=false)', ' function catalog(games)');
  const updated=replace(replace(old,target,self),dates,compact)
    .replace(' function artwork(game){',' function artwork(game){const motion=window.repoGameBanners?.artwork(game.id);if(motion)return motion;');
  const visitor=root('workers/portal-performance/player-profile.js').replaceAll('friendItem(', 'selfFriendItem(');
  const profiles=replace(updated,section(old,' function relationshipActions(player)', ' function hub({state,games,filter})'),visitor);
  const result = replace(original,old,replace(profiles, 'Object.freeze({render,achievements,player,hub})',
    'Object.freeze({render,achievements,player,hub,profileFriends})'));
  return result.slice(0,marker(result,'// account-achievements.js\n'))+'// account-achievements.js\n'+root('account-achievements.js');
}

function build(source, output) {
  assert.notEqual(source, output, 'Choose a separate destination for the generated worker');
  const site = read(source);
  assert.equal(hash(site), snapshot, 'Expected the reviewed unbundled 0.1.48 site.mjs');
  const lines = site.split('\n');
  function table(key) {
    const prefix = 'const '+key+'=';
    const at = lines.findIndex(line => line.startsWith(prefix));
    assert(at >= 0 && lines[at].endsWith(';'), 'Missing worker data: '+key);
    const value = JSON.parse(lines[at].slice(prefix.length, -1));
    return [value, () => { lines[at] = prefix + JSON.stringify(value) + ';'; }];
  }
  const [assets, saveAssets] = table('assets');
  const [documents, saveDocuments] = table('documents');
  assert.equal(documents.length, 3);
  const desktop = documents.filter(d => !d.after.includes('data-repo-companion="true"'));
  assert.equal(desktop.length, 2);
  const retained = Object.keys(assets);
  function current(file) {
    const keys = retained.filter(k => k.endsWith('-'+file) && desktop.every(d => d.after.includes('src="'+k+'"')));
    assert.equal(keys.length, 1, 'Expected one shared desktop '+file);
    return keys[0];
  }
  const previous = current('account-views.js'), menu = current('account-menu.js');
  assert(assets[menu].includes("id:'craftydd'"));
  const icons = new Map();
  function add(file, body) {
    assert(body.trim(), 'Empty asset: '+file);
    for (const [original, url] of icons) {
      body = body.replaceAll('/'+original, url).replaceAll(original, url);
    }
    if (file.endsWith('.js')) new Script(body, {filename:file});
    const url = '/rc041-studio-'+hash(body).slice(0,16)+'-'+file;
    assert(!Object.hasOwn(assets, url), 'Existing immutable asset: '+url);
    assets[url] = body;
    return url;
  }
  for (const file of ['royal-wibs.svg', 'royal-wibs-small.svg']) {
    const asset = 'account-assets/'+file;
    icons.set(asset, add(file, root(asset)));
  }
  const views = add('account-views.js', desktopViews(assets[previous]));
  const mount = section(root('account-menu.js'),"  else if(current==='settings'&&state.ready","  else content.innerHTML=!state.ready");
  const portalMenu=assets[menu];
  let menuBody = replace(portalMenu,'  else content.innerHTML=!state.ready',mount+'  else content.innerHTML=!state.ready');
  menuBody=replace(menuBody,section(portalMenu,' function profileView()', ' function achievementsView()'),
    root('workers/portal-performance/player-navigation.js'));
  menuBody=replace(menuBody,section(portalMenu,' async function loadPlayer()', ' function confirmFriend('),'');
  menuBody=replace(menuBody,"if(route){achievementGame='';viewedName='';viewedPlayer=null;profileRequest++;}",
    "if(route){achievementGame='';resetPlayer();}");
  menuBody=replace(menuBody,'if(viewedName!==target){',
    'if(route||!target){trail.length=0;returning=null;}if(viewedName!==target){');
  menuBody=replace(menuBody,"if(profileUser!==state.user?.id){viewedPlayer=null;",
    "if(profileUser!==state.user?.id){trail.length=0;returning=null;viewedPlayer=null;");
  menuBody=replace(menuBody,'if(b.dataset.friendProfile)return friendProfile(b.dataset.friendProfile);',
    "if(b.dataset.friendProfile)return friendProfile(b.dataset.friendProfile,b.dataset.fromLibrary==='true');");
  menuBody=replace(menuBody,'if(dialog.open){render(current,{route:false});if(viewedName)loadPlayer();}',
    'if(dialog.open){if(shouldRefreshPlayer())render(current,{route:false});if(viewedName)loadPlayer();}');
  menuBody=replace(menuBody,"if(b.hasAttribute('data-retry-profile'))return loadPlayer();",
    "if(b.hasAttribute('data-retry-profile')){b.disabled=true;return loadPlayer();}");
  // Use the same editor route as the account menu, dropping the old modal
  // and the web-only fallback from the packaged desktop menu.
  const edit=section(root('account-menu.js'),"  if(b.hasAttribute('data-edit-profile')){","  if(b.hasAttribute('data-signout'))");
  menuBody=replace(menuBody,section(menuBody,' function editProfile()', ' function showMessage('),'');
  menuBody=replace(menuBody,"if(b.hasAttribute('data-edit-profile'))return editProfile();",
    edit.replace('   if(!window.RoyalMixer)return editProfile();\n',''));
  menuBody=replace(replace(menuBody,'Request an account','Create account'),'/account-access/?mode=request','/account-access/');
  // This pinned portal predates Craftydd awards. Keep its two menu paths
  // (direct links and in-panel navigation) in sync with the game detail page.
  const oldGames="['moratales','manager','morogue','comp-run']";
  assert.equal(menuBody.split(oldGames).length,3);
  menuBody=menuBody.replaceAll(oldGames,"['moratales','manager','morogue','comp-run','craftydd']");
  menuBody=replace(menuBody,"genre:'Sandbox survival',achievements:false","genre:'Sandbox survival',achievements:true");
  const nextMenu=add('account-menu.js',replace(
    replace(menuBody,"'achievements','settings'","'achievements','toolshed','settings'"),
    "settings:'Settings'","toolshed:'Toolshed',settings:'Settings'"));
  const shell=current('portal-shell.js');
  const craftScene="name:'Craftydd',meta:'Sandbox survival · Solo / Co-op',achievements:";
  const shellWithAwards=replace(assets[shell],craftScene+'false',craftScene+'true');
  const nextShell=add('portal-shell.js',replace(
    replace(shellWithAwards,"'achievements', 'settings'","'achievements', 'toolshed', 'settings'"),
    'achievements|progress|settings','achievements|progress|toolshed|settings'));
  // Share the shell's frame scheduler. Keep the reviewed clip URL and all
  // subsequent Wibs, Reparty and login code from the portal unchanged.
  const identity=current('identity.js'), original=assets[identity];
  const split=marker(original,'\n;\n// The TV and Wibs keep');
  const clip=original.slice(0,split).match(/video\.src = '(\/rc041-studio-[a-f0-9]{16}-rc-glass\.webm)'/);
  assert(clip,'Expected the portal identity clip');
  const brand=replace(root('desktop/renderer/brand-motion.js'),'assets/rc-glass.webm',clip[1]);
  const nextIdentity=add('identity.js',brand+original.slice(split).trimEnd()+'\n');
  const workspaces=current('workspaces.js');
  const nextWorkspaces=add('workspaces.js',require('./royal-reparty.cjs')(assets[workspaces]));
  // Electron keeps the page visible to media services while the game owns
  // the window. Only the native surface signal can stop the fireworks and
  // countdown without also suspending them on an unfocused desktop.
  const collection=current('collection.js');
  let seasons=replace(assets[collection],
    "fireworks?.show(visible && theme === 'newyear' && !document.hidden);",
    "fireworks?.show(visible && theme === 'newyear' && !document.hidden && document.documentElement.dataset.repoSurfaceHidden !== 'true');");
  seasons=replace(seasons,
    "observer.observe(document.documentElement, {attributeFilter: ['data-repo-auth']});",
    "observer.observe(document.documentElement, {attributeFilter: ['data-repo-auth','data-repo-surface-hidden']});");
  seasons=replace(seasons,'const ticking = counting && !document.hidden &&',
    "const ticking = counting && !document.hidden && document.documentElement.dataset.repoSurfaceHidden !== 'true' &&");
  const nextCollection=add('collection.js',replace(seasons,
    '  const observer = new MutationObserver(update);',
    "  const observer = new MutationObserver(update);\n  observer.observe(document.documentElement, {attributeFilter:['data-repo-surface-hidden']});"));
  const community=current('community-ui.js'),local=root('repo-messaging.js');
  // Both hotbars share this factory. Keep the original leaf and hover animation.
  const withLeaf=replace(assets[community],
    "const leaf = el('span', 'repo-sprout');\n    leaf.setAttribute('role', 'img');",
    "const leaf = el('button', 'repo-sprout');\n    leaf.type = 'button';\n    leaf.title = 'Open Sprout';");
  // Decode the shared sprite at idle so a first hover needn't wait for the
  // network. Keep pointer entry as a fallback for a busy or metered device.
  const sheet=section(withLeaf,'    // Keep the leaf visible','    return leaf;');
  const motion=sheet.match(/image\.src = '(\/rc041-studio-[a-f0-9]+-sprout-motion\.webp)'/);
  assert(motion,'Expected the reviewed Sprout hover sheet');
  const live=replace(replace(withLeaf,'  function sproutMark() {',
    '  let leafReady;\n  function sproutMark() {'),sheet,`    function prepare(event) {
      if (event?.pointerType === 'touch' || !matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
      leaf.removeEventListener('pointerenter', prepare);
      if (!leafReady) {
        const image = new Image();
        image.fetchPriority = event ? 'auto' : 'low';
        image.src = '${motion[1]}';
        leafReady = image.decode().catch(error => { leafReady = null; throw error; });
      }
      leafReady.then(() => leaf.classList.add('motion-ready'), () => leaf.addEventListener('pointerenter', prepare));
    }
    leaf.addEventListener('pointerenter', prepare);
    if (!navigator.connection?.saveData) window.requestIdleCallback?.(() => {
      if (!document.hidden && leaf.isConnected && !leaf.classList.contains('motion-ready')) prepare();
    });
`);
  const onClick="  document.addEventListener('click', e => { const b = e.target.closest('[data-message-player]');";
  const oldAction=section(live,onClick,'  function renderFriends() {');
  const newAction=section(local,"  document.addEventListener('click',e=>{\n    const b=e.target.closest('[data-message-player]');",'  function renderFriends() {');
  // A pointer or keyboard focus can stay on the mascot underneath a native
  // game. Sleep until the surface returns, keeping the current pose.
  const mascot=replace(replace(live,
    'if(document.hidden||!host.isConnected||reduced.matches)return;const dt=prev?',
    "if(document.hidden||document.documentElement.dataset.repoSurfaceHidden==='true'||!host.isConnected||reduced.matches)return;const dt=prev?"),
    'aiRigs.add(controller);draw(0);',
    "aiRigs.add(controller);draw(0);listen(window,'repo-launcher-surface',()=>{prev=0;if(document.documentElement.dataset.repoSurfaceHidden!=='true'&&(hover||focus||amount>0||mode!=='idle'))wake();});");
  const nextCommunity=add('community-ui.js',replace(replace(replace(mascot,oldAction,newAction),
    '  function open(name, options = {}) {',section(local,'  let releaseRoyalChat=null;', '    if (!userId) { window.accountMenu').trimEnd()),
    "  function close() {\n    if (!drawer.open) return;",section(local,"  function close() {\n    if(releaseRoyalChat)",'    window.repoWibsIntro?.stop();').trimEnd()));
  const styles = ['account-index-profile.css','account-index.css','game-banners.css','account-friends.css','account-achievements.css','account-mixer.css','account-toolshed.css','library-panorama.css'].map(file => {
    // The desktop worker dropped optional avatar frames before this release.
    const css = root(file).replace(/^.*\.has-avatar-frame[^{}]*\{[^{}]*\}\s*$/gm, '');
    assert.doesNotMatch(css, /avatar-frame|profile-collection/);
    return '<link rel="stylesheet" href="'+add(file, css)+'">';
  }).join('');
  const bootstrap=['account-mixer.js','account-toolshed.js','game-banners.js','account-friends.js'].map(file =>
    '<script src="'+add(file, root(file))+'"></script>').join('');
  const scripts = ['account-silk.js','account-index.js','library-panorama.js'].map(file =>
    '<script src="'+add(file, root(file))+'"></script>').join('');
  for (const d of desktop) {
    assert(marker(d.after, previous) < marker(d.after, menu));
    assert(marker(d.after, menu) < marker(d.after, '</body>'));
    d.after = replace(d.after, previous, views);
    d.after = replace(d.after, community, nextCommunity);
    d.after = replace(d.after, shell, nextShell);
    d.after = replace(d.after, identity, nextIdentity);
    d.after = replace(d.after, collection, nextCollection);
    d.after = replace(d.after, workspaces, nextWorkspaces);
    d.after = replace(d.after, '<script src="'+menu+'"',bootstrap+'<script src="'+nextMenu+'"');
    d.after = replace(d.after, '</head>', styles+'</head>');
    d.after = replace(d.after, '</body>', scripts+'</body>');
  }
  saveAssets();
  saveDocuments();
  // The reviewed snapshot's relative import was for its old staging folder.
  const folder = path.dirname(output);
  let api = path.relative(folder, path.join(__dirname, 'fast-api.mjs')).replaceAll('\\', '/');
  if (!api.startsWith('.')) api = './'+api;
  assert(lines[0].startsWith('import {fastAPI} from '));
  lines[0] = 'import {fastAPI} from '+JSON.stringify(api)+';';
  const result = lines.join('\n');
  fs.mkdirSync(folder, {recursive:true});
  if (fs.existsSync(output)) {
    const stat = fs.lstatSync(output);
    assert(stat.isFile() && stat.nlink === 1 && read(output).includes('-account-index-profile.css'),
      'Destination already exists and is not a Royal Index build');
  }
  fs.writeFileSync(output, result);
  // Only the changed modules and their assets belong in the Windows client.
  // The portal still owns authentication, routing, policy headers and all API calls.
  const out=path.join(folder,'royal-ui');
  fs.mkdirSync(out,{recursive:true});
  const files=[];
  for(const [url,text] of Object.entries(assets)){
    if(retained.includes(url))continue;
    fs.writeFileSync(path.join(out,url.slice(1)),text);
    files.push(url);
  }
  for(const key of ['panorama','game-banners','toolshed']){
    const rel='account-assets/'+key,from=path.join(__dirname,'../..',rel);
    fs.mkdirSync(path.join(out,rel),{recursive:true});
    for(const file of fs.readdirSync(from).filter(f=>/\.(png|webp|jpg|svg|avif)$/.test(f))){
      fs.copyFileSync(path.join(from,file),path.join(out,rel,file));
      files.push('/'+rel+'/'+file);
    }
  }
  const sprout='/account-assets/toolshed/sprout.html';
  fs.writeFileSync(path.join(out,sprout),require('./sprout-page.cjs')());
  files.push(sprout);
  fs.writeFileSync(path.join(out,'assets.json'),JSON.stringify({files,styles,scripts,bootstrap,previous,views,menu,nextMenu,community,nextCommunity,shell,nextShell,identity,nextIdentity,collection,nextCollection,workspaces,nextWorkspaces}));
  console.log('Built', output, 'with', retained.length, 'retained assets,', Object.keys(assets).length-retained.length, 'new assets and two desktop pages.');
}

const [input, destination] = process.argv.slice(2);
assert(input && destination, 'Usage: node royal-index.cjs <reviewed-048/site.mjs> <new-directory-or-site.mjs>');
build(path.resolve(input), path.resolve(destination, destination.endsWith('.mjs') ? '' : 'site.mjs'));
