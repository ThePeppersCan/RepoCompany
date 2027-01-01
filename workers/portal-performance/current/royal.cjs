'use strict';

// Build-time adaptation only. Keep the live document's web login, downloads,
// browser game handlers, shelf and service endpoints in charge of their jobs.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '../../../desktop');
const dir = path.join(root, 'royal-ui');
const bundle = require(path.join(dir, 'assets.json'));
const desktop = require(path.join(root, 'lib/royal-portal.cjs')).createRoyalPortal(root);
const assets = {}, prints = {}, urls = new Map();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const source = file => {
  const bytes = fs.readFileSync(path.join(dir, file));
  if (sha(bytes) !== bundle.sha256[file]) throw Error('Royal asset integrity failure: ' + file);
  return bytes;
};

function replaceOnce(text, pattern, replacement) {
  if (!text.includes(pattern) || text.lastIndexOf(pattern) !== text.indexOf(pattern)) {
    throw Error('Unexpected Royal source anchor: ' + pattern);
  }
  return text.replace(pattern, () => replacement);
}

// This code is injected in the web menu, where the preloader is absent.
// Route to each game's existing public detail screen, which owns access
// checks, browser playtests, links and downloads.
function webLibrary(content) {
  if (content.querySelector('#launcher-library-panel')) return;
  const titles = [
    ['craftydd', 'Craftydd', 'Sandbox survival'],
    ['morogue', 'Morogue', 'Action roguelite'],
    ['kure', 'KURE', 'Co-op survival horror'],
    ['velmora-tales', 'Velmora Tales', 'Coming soon'],
    ['comp-9', 'COMP-9', 'Playtest'],
    ['moratales', 'Moratales', 'Story & life sim'],
    ['comp-run', 'COMP-RUN', 'First-person horror parkour'],
    ['manager', 'Velmora Manager', 'Fantasy sports management']
  ];
  const panel = document.createElement('div');
  panel.id = 'launcher-library-panel';
  panel.dataset.cases = 'true';
  panel.innerHTML = '<div class="pa-shelf"><header class="pa-heading"><h2>Library</h2>' +
    '<button type="button" class="pa-refresh">Get the app</button></header>' +
    '<div class="pa-fold" role="group" aria-label="Game cases"></div>' +
    '<div class="pa-bar"><div class="pan-foot pa-enter"><h3></h3>' +
    '<div class="pa-meta"><span class="pa-status"></span><span class="pa-activity" hidden></span>' +
    '<button type="button" class="pa-achievements" hidden></button></div></div>' +
    '<div class="pa-controls"><button type="button" class="launcher-primary">View game</button></div></div></div>';
  const fold = panel.querySelector('.pa-fold');
  const bar = panel.querySelector('.pa-bar');
  const action = bar.querySelector('.launcher-primary');
  const install = panel.querySelector('.pa-refresh');
  install.hidden = !window.repoDownloads;
  install.onclick = () => window.repoDownloads?.open();
  fold.style.setProperty('--count', titles.length);
  const cases = titles.map(([id, name]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pan-volume case-' + id + (id === 'comp-9' ? ' case-other' : '');
    b.dataset.title = id;
    b.setAttribute('aria-label', name);
    b.innerHTML = '<span class="pan-main" aria-hidden="true"><span class="pan-back"></span>' +
      '<canvas width="1" height="1"></canvas><span class="pan-grading"></span><span class="pan-signature"></span></span>' +
      '<span class="pan-spine" aria-hidden="true"><span class="pan-print"></span><span class="pan-shade"></span>' +
      '<span class="pan-foil"><i></i></span><span class="pan-mark"></span><span class="pan-gild"></span></span>' +
      '<span class="pan-lip" aria-hidden="true"></span>';
    if (id === 'comp-9') {
      for (const line of b.querySelectorAll('.pan-mark,.pan-signature')) line.textContent = name;
    }
    fold.append(b);
    return b;
  });
  function select(index) {
    const [id, name, genre] = titles[index];
    if (id === bar.dataset.game) return;
    cases.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    bar.dataset.game = id;
    bar.querySelector('h3').textContent = name;
    const status = bar.querySelector('.pa-status');
    status.textContent = genre;
    status.dataset.availability = id === 'velmora-tales' ? 'private' : 'ready';
    bar.querySelector('.pa-achievements').dataset.openAchievements = id;
    action.setAttribute('aria-label', 'View game — ' + name);
    dispatchEvent(new Event('repo-library-selection'));
  }
  cases.forEach((b, i) => {
    b.onclick = () => select(i);
    b.onpointermove = e => { if (e.pointerType !== 'touch') select(i); };
    b.onfocus = () => { if (b.matches(':focus-visible')) select(i); };
    b.onkeydown = e => {
      const n = cases.length;
      const to = {ArrowLeft: (i+n-1)%n, ArrowRight: (i+1)%n, Home: 0, End: n-1}[e.key];
      if (!Number.isInteger(to)) return;
      e.preventDefault();
      cases[to].focus();
      select(to);
    };
  });
  action.onclick = () => {
    const game = bar.dataset.game;
    window.accountMenu.close({route:false});
    history.pushState({}, '', window.repoRoutes.href(game));
    dispatchEvent(new PopStateEvent('popstate'));
  };
  content.replaceChildren(panel);
  select(0);
}

const webStyles = `
#account-menu.royal-index>#account-content:has(>#launcher-library-panel){padding:0}
#account-menu #launcher-library-panel[data-cases]{height:100%;min-height:0;box-sizing:border-box;padding-bottom:clamp(18px,4vh,48px)}
#launcher-library-panel .pa-bar .launcher-primary{align-items:center;justify-content:center;font-weight:600}
#launcher-library-panel .pan-volume.case-comp-9{--art:url("/rc041-525b0a2fe6fcf871-shelf-comp9-cover.webp");--paper:#190c0d;--c:#e7744d}
#launcher-library-panel .case-comp-9 :is(.pan-mark,.pan-signature){display:grid;place-items:center;text-align:center;white-space:nowrap}
#account-menu .rt-page .rt-system,#account-menu .rt-head [data-detail-button="downloads"]{display:none!important}
`;

// Match the live production files by content. The banner atlases are the
// smaller editions of the panorama layers, with identical sprite layouts.
const existing = {
  eb5adf59b4af54a0: '/rc041-eb5adf59b4af54a0-craftydd-cover.webp',
  '06ab7080eed4648e': '/rc041-06ab7080eed4648e-craftydd-disc.webp',
  '764a39b47cd0f458': '/rc041-764a39b47cd0f458-shelf-craftydd-abovelands.webp'
};
const sprite = new Set(['morogue','kure','manager','velmora-tales','quaffle','duck','uncrowned','comp-run']);
function artwork(f) {
  if (urls.has(f)) return urls.get(f);
  const name = path.basename(f, '.webp');
  if (f.startsWith('/account-assets/panorama/') && (name === 'full-flight' || sprite.has(name))) {
    return artwork('/account-assets/game-banners/' + (name === 'full-flight' ? 'thirteenth' : name) + '.webp');
  }
  let bytes = source(f);
  const live = existing[sha(bytes).slice(0,16)];
  if (live) return live;
  let label = f.slice('/account-assets/'.length).replaceAll('/', '-');
  // RIV's original icon is a 1 MB PNG rendered at 54 px. Re-encode for
  // high-density displays synchronously during the build, never on request.
  if (label === 'toolshed-riv.png') {
    bytes = execFileSync(process.execPath, ['-e',
      'require("sharp")(require("node:fs").readFileSync(0)).resize(180).webp({quality:92}).toBuffer().then(b=>process.stdout.write(b))'
    ], {cwd:__dirname, input:bytes, windowsHide:true});
    label = 'toolshed-riv.webp';
  }
  const url = '/rc041-studio-' + sha(bytes).slice(0,16) + '-royal-' + label;
  if (/\.(png|webp)$/.test(label)) prints[url] = bytes.toString('base64');
  else assets[url] = bytes.toString('utf8');
  urls.set(f, url);
  return url;
}
const icons = Object.fromEntries(['riv.png','repolink.png','sprout.svg'].map(f => [f, artwork('/account-assets/toolshed/' + f)]));

function adapt(file, body) {
  if (file === bundle.nextMenu) {
    body = replaceOnce(body, "const tabs=['profile','friends'", "const tabs=['profile','library','friends'");
    body = replaceOnce(body, "const labels={profile:'Profile',", "const labels={profile:'Profile',library:'Library',");
    body = replaceOnce(body, 'const views={profile:', webLibrary.toString().replaceAll('\r\n','\n') + '\n const views={profile:');
    body = replaceOnce(body, "if(current==='achievements')window.repoAchievements.mount",
      "if(current==='library'&&state.user)webLibrary(content);\n  else if(current==='achievements')window.repoAchievements.mount");
    body = replaceOnce(body, "window.accountMenu=Object.freeze", [
      "new MutationObserver(()=>dispatchEvent(new Event('repo-library-visibility')))",
      "  .observe(dialog,{attributes:true,attributeFilter:['open','data-account-tab']});",
      "window.accountMenu=Object.freeze"
    ].join('\n '));
  }
  if (file === bundle.nextShell) {
    body = replaceOnce(body, "const tabs = ['profile', 'friends'", "const tabs = ['profile', 'library', 'friends'");
    body = replaceOnce(body, 'profile|friends|achievements|progress|toolshed|settings', 'profile|library|friends|achievements|progress|toolshed|settings');
  }
  if (file.endsWith('-account-index.js')) {
    body = replaceOnce(body, '#launcher-library-tab', '#account-tab-library');
    body = replaceOnce(body, 'openLibrary.hidden=!library||!own;', 'openLibrary.hidden=!own;');
  }
  if (file.endsWith('-account-mixer.js')) {
    body = replaceOnce(body, '.account-email-tools > :is([data-requests],a[href="/app/"])', '.account-email-tools > [data-requests]');
    body = body.replaceAll('Launcher theme', 'Collection theme');
  }
  if (file.endsWith('-account-toolshed.js')) {
    body = replaceOnce(body, '/account-assets/toolshed/$'+'{tool.image}', '$'+'{'+JSON.stringify(icons)+'[tool.image]}');
    body = replaceOnce(body, '/account-assets/toolshed/sprout.html', artwork('/account-assets/toolshed/sprout.html'));
    body = replaceOnce(body, 'button.disabled=active||!desktop;', 'button.disabled=active||!window.repoDownloads;button.onclick=()=>window.repoDownloads?.open();');
    body = replaceOnce(body, "const action=state==='choosing'", "const action=!desktop?'Get the app':state==='choosing'");
  }
  if (file.endsWith('-library-panorama.js')) {
    body = replaceOnce(body, "if(active()&&document.querySelector('#launcher-library-panel:not([hidden]) .pa-fold'))",
      "if(active()&&document.querySelector('#account-menu[open] #launcher-library-panel:not([hidden]) .pa-fold'))");
  }
  if (file.endsWith('-library-panorama.css')) body += webStyles;
  return body.replace(/\/?account-assets\/(?:game-banners|panorama)\/[\w.-]+\.webp/g, f => artwork(f.startsWith('/') ? f : '/' + f));
}

for (const file of bundle.files.filter(f => f.startsWith('/rc041-studio-'))) {
  const text = adapt(file, source(file).toString('utf8'));
  const url = file.replace(/-studio-[a-f0-9]{16}-/, '-studio-' + sha(text).slice(0,16) + '-');
  assets[url] = text;
  urls.set(file, url);
}
const baseline = [
  ['/rc041-studio-fef4e251a1b05b30-portal-shell.js', bundle.shell],
  ['/rc041-studio-97bb72a2365fa69d-account-views.js', bundle.previous],
  ['/rc041-studio-4e443e0b3b4a293e-account-menu.js', bundle.menu]
];
function prepare(html) {
  if (html.includes('data-repo-companion="true"') || html.includes('-account-silk.js')) return html;
  let base = html;
  for (const [url, old] of baseline) {
    const match = 'src="' + url + '"';
    if (!base.includes(match) || base.indexOf(match) !== base.lastIndexOf(match)) return html;
    base = base.replace(match, 'src="' + old + '"');
  }
  let result = desktop.prepare(base);
  if (result === base) return html;
  for (const [from, to] of urls) if (from !== to) result = result.replaceAll(from, to);
  return result;
}
module.exports = {prepare, assets, prints};
