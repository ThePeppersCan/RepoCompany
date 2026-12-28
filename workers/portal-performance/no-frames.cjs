'use strict';

// The 0.1.42 portal bundles are pinned by studio-build. Rebuild the affected
// bundles under fresh URLs so an open older page can still load its own assets.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {Script} = require('node:vm');
const {createHash} = require('node:crypto');

function omit(text, from, next) {
  const start = text.indexOf(from), end = text.indexOf(next, start+from.length);
  assert.ok(start >= 0 && end > start, 'Missing block '+from);
  return text.slice(0, start)+text.slice(end);
}

function accountService(source) {
  // Stop loading the catalogue, reconciling achievement frames and offering
  // purchases. No server-side ownership or profile data is rewritten.
  const next = omit(source, ' async function refreshFrames()', ' window.repoAccount=Object.freeze(');
  return next.replaceAll("frames:null,framesError:'',compRunFinishes:null,compRunFinishesError:'',compRunRunners:null,compRunRunnersError:'',", '')
    .replace(" frames:null, framesError:'',", '')
    .replace("  compRunFinishes:null, compRunFinishesError:'', compRunRunners:null, compRunRunnersError:'',\n", '')
    .replace('refreshFrames(),refreshCompRunFinishes(),refreshCompRunRunners(),', '')
    .replace('refreshFrames();refreshCompRunFinishes();refreshCompRunRunners();', '')
    .replace('refreshFrames,refreshCompRunFinishes,buyCompRunFinish,refreshCompRunRunners,buyCompRunRunner,', '')
    .replace('buyFrame,equipFrame,', '');
}

function community(source) {
  const next = omit(source, 'if(profile?.frame_id&&window.repoFrames)', 'window.repoProfilePhotos?.paint(n,');
  return next.replace('m.avatar,m.frame_id,m.photo_version','m.avatar,m.photo_version')
    .replace("const gameNames={kure:", "const gameNames={craftydd:'Craftydd',kure:")
    .replace("function gameIcon(game){", "function gameIcon(game){if(game==='craftydd')return '/original-case-assets/craftydd/prospect.webp';")
    .replace("btn('My frames & inventory',()=>openAccount('inventory'),'rc-manage-roles'),",'');
}

const craftyddCSS =
  '\n.account-dashboard .banner-craftydd .profile-banner-art{object-position:50% 48%;mask-image:linear-gradient(90deg,#0005 0%,#0009 42%,#000 74%)}'+
  '\n.account-dashboard .banner-craftydd .profile-banner-logo{width:57%;filter:drop-shadow(0 2px 4px #000b)}\n';

module.exports = function removeAvatarFrames({documents, assets, asset, once, updateWorkspace = source => source}) {
  function replace(file, original, content) {
    assert.doesNotMatch(content, /repoFrames|frame_id|avatar[-_]frame|frame-rewards|frame-card|frame-inventory|frame-shop|buyFrame|equipFrame|data-tab="(?:inventory|shop)"|repoCompRunCosmetics/);
    if (file.endsWith('.js')) new Script(content, {filename:file});
    const url = asset('portal', file, content);
    for (const doc of documents) doc.after = once(doc.after, '"'+original+'"', '"'+url+'"');
  }
  function update(file, convert, destination=file) {
    const urls = Object.keys(assets).filter(url=>url.endsWith('-'+file) && documents[0].after.includes('"'+url+'?v='));
    assert.equal(urls.length, 1, file);
    const url = urls[0];
    replace(destination, url+'?v='+url.slice('/rc041-'.length, '/rc041-'.length+12), convert(assets[url]));
  }
  // The standalone live account menu differs from the older Pages checkout.
  const menu = fs.readFileSync(path.join(__dirname, 'account-menu.js'), 'utf8').replaceAll('\r\n','\n');
  replace('account-menu.js', 'account-menu.js?v=4c8acd7e5658', menu);
  const renderer = fs.readFileSync(path.join(__dirname, '../../avatar-renderer.js'), 'utf8').replaceAll('\r\n','\n');
  assert.equal(createHash('sha256').update(renderer).digest('hex').slice(0,12), '3ab32657a18c');
  replace('avatar-renderer.js', 'avatar-renderer.js?v=3ab32657a18c', once(renderer, 'window.repoFrames?.hydrate(root);', ''));
  for (const doc of documents) {
    doc.after = once(doc.after, '<script src="account-knife-shop.js?v=1c875f4fe02c"></script>', '');
    doc.after = once(doc.after, '<script src="account-runner-shop.js?v=4e4c77efc1d3"></script>', '');
  }

  update('collection.js', source => {
    // Unknown path tabs already fall back to Profile. Migrate old hash links as well.
    let next = once(source, "'friends', 'inventory', 'achievements', 'shop', 'settings'", "'friends', 'achievements', 'settings'");
    next = once(next, 'profile|friends|inventory|achievements|progress|shop|settings', 'profile|friends|achievements|progress|settings');
    return once(next, 'const hash = location.hash.slice(1);',
      "const hash = location.hash.slice(1).replace(/^account[/](?:inventory|shop)(?:[/].*)?$/i, 'account/profile');");
  }, 'portal-shell.js');

  update('account-views.js', source => {
    let next = omit(source, '// avatar-frames.js', '// avatar-studio.js');
    assert.ok(next.includes('// comp-run-cosmetics.js'));
    next = next.slice(0, next.indexOf('// comp-run-cosmetics.js'));
    next = omit(next, '<section class="profile-collection"><div class="profile-section-title"><h3>Your collection</h3>', '</aside>');
    const artwork = ' function artwork(game){';
    next = once(next, artwork, artwork+`
  if(game.id==='craftydd')return '<span class="profile-game-banner banner-craftydd" aria-hidden="true"><img class="profile-banner-art" src="original-case-assets/craftydd/prospect.webp" alt="" loading="lazy"><img class="profile-banner-logo" src="original-case-assets/craftydd/wordmark.png" alt=""></span>';`);
    for (const id of ['friend.frame_id','profile?.frame_id','p.frame_id','f.frame_id']) {
      next = once(next, "${window.repoFrames?.markup("+id+")||''}", '');
    }
    return once(next, ' Repoints are your separate Shop balance.', '');
  });
  update('dashboard-service.js', accountService);
  update('community-ui.js', source => {
    const next = omit(source, '    const frame=window.repoFrames', '    window.repoProfilePhotos?.paint(node,username);');
    return once(next, "{kure: 'KURE', morogue:", "{craftydd: 'Craftydd', kure: 'KURE', morogue:")
      .replace('    const frameId=friend(username)?.frame_id;\n','')
      .replace(', frameId || null','').replace("node.classList.remove('has-avatar-frame');",'');
  });
  update('workspaces.js', source => updateWorkspace(community(source)));
  update('portal.css', source => {
    const next = omit(source, '.repo-avatar-frame{position:absolute;inset:-20%', '.rc-avatar,.repo-social-avatar,.repo-voice-avatar,.profile-initials,.frame-portrait');
    return omit(next,'.account-shop-categories{','.repo-public-intro{')
      .replace(',.frame-portrait,',',').replace(',.frame-detail-balance:empty','')
      .replace(/\.rc-avatar(?: \.avatar-frame|>\.repo-avatar-frame[^{}]*)\{[^}]*\}/g,'')+
      craftyddCSS;
  });
};

Object.assign(module.exports, {accountService,community,craftyddCSS});
