'use strict';
// This isolated-world preload adds desktop controls to the existing website.
// The website never receives a native bridge or access to ipcRenderer.
const { contextBridge, ipcRenderer } = require('electron');

if (process.isMainFrame) {
  const allowed = ['https://repocompany.uk','https://www.repocompany.uk'];
  if (allowed.includes(location.origin)) initialize();
}

function discordStatusText(presence, enabled) {
  if (!enabled || presence?.status === 'disabled') return 'Discord game activity is off on this computer.';
  if (presence?.status === 'connected') return 'Discord accepted your game activity. Its Activity Privacy settings control who can see it.';
  if (presence?.status === 'connecting') return 'Connecting to the Discord desktop app…';
  if (presence?.status === 'unconfigured') return 'Discord activity is available for MoraTales, Morogue and Velmora Manager.';
  if (presence?.status !== 'unavailable') return 'Launch a game to connect to Discord. Keep the Discord desktop app open.';
  const code = Number.isInteger(presence.code) && presence.code >= 0 && presence.code <= 65535 ? ` (code ${presence.code})` : '';
  switch (presence.reason) {
    case 'pipe-not-found': return 'The Discord desktop app was not found. Open it and the launcher will reconnect automatically.';
    case 'pipe-access-denied': return 'Windows blocked the connection to Discord. Run Discord and the launcher with the same Windows permissions.';
    case 'handshake-rejected': return `Discord rejected the game connection${code}. The launcher will retry automatically.`;
    case 'activity-rejected': return `Discord rejected the game activity${code}. The launcher will retry automatically.`;
    case 'handshake-timeout': case 'activity-timeout': return 'Discord took too long to respond. The launcher will retry automatically.';
    case 'discord-closed': case 'connection-closed': return 'Discord closed the connection. The launcher will reconnect automatically.';
    case 'invalid-response': return 'Discord returned an unexpected response. The launcher will retry automatically.';
    default: return 'The launcher could not connect to Discord. Keep its desktop app open; the launcher will retry automatically.';
  }
}

function initialize() {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const activeStatuses = new Set(['downloading','updating','verifying','installing','queued','extracting']);
  const pending = new Set();
  const actions = new WeakMap();
  let state = {catalog:{games:[]},library:{},running:[],account:{status:'checking'},connectivity:{online:true},launcherUpdate:{}};
  let libraryActive = false, libraryRequested = false, mountTimer = 0, mountedDialog = null;
  let lastLibrarySignature = '', refreshTimer = null, messageTimer = null;
  let embeddedDemo = null;
  let portalVisible = false;
  function publishPortalVisibility(value) {
    portalVisible = value === true;
    const root = document.documentElement;
    if (!root || root.dataset.repoPortalVisible === String(portalVisible)) return;
    root.dataset.repoPortalVisible = String(portalVisible);
    dispatchEvent(new CustomEvent('repo-launcher-portal-visibility', { detail: { visible: portalVisible } }));
  }
  // Set the initial hidden state as soon as <html> exists, before deferred
  // website scripts can regard an unseen inbox as read during portal reloads.
  function markLauncherDocument() {
    if (!document.documentElement) return false;
    document.documentElement.dataset.repoLauncher = 'true';
    document.documentElement.dataset.sproutBridge = 'ready';
    document.documentElement.dataset.repoKureNative = 'true';
    document.documentElement.dataset.repoScreenSharing = 'true';
    document.documentElement.dataset.repoMouseControl = 'true';
    document.documentElement.dataset.repoBroomflight = 'true';
    document.documentElement.dataset.repoRunners = 'true';
    document.documentElement.dataset.repoNativeMessageSound = 'true';
    document.documentElement.dataset.repoSunoPlayback = 'true';
    document.documentElement.dataset.repoTitlebarNavigation = 'true';
    publishPortalVisibility(portalVisible); return true;
  }
  if (!markLauncherDocument()) {
    const rootObserver = new MutationObserver(() => { if (markLauncherDocument()) rootObserver.disconnect(); });
    rootObserver.observe(document, { childList: true });
  }
  let mouseStarting=false;
  addEventListener('click',async event=>{
    const button=event.target instanceof Element?event.target.closest('[data-mouse-give]'):null;
    if(!button||!event.isTrusted||button.disabled||mouseStarting)return;
    event.preventDefault();mouseStarting=true;const viewer=button.dataset.mouseViewer;
    try{const result=await ipcRenderer.invoke('launcher:mouse-start',{name:button.dataset.mouseName});dispatchEvent(new CustomEvent('repo-mouse-granted',{detail:{id:result.id,viewer}}));}
    catch(error){dispatchEvent(new CustomEvent('repo-mouse-error',{detail:String(error.message||error)}));}
    finally{mouseStarting=false;}
  },true);
  addEventListener('repo-mouse-input',e=>{const v=e.detail;if(v&&typeof v==='object')ipcRenderer.send('launcher:mouse-input',{id:v.id,x:v.x,y:v.y,buttons:v.buttons,wheel:v.wheel,kind:v.kind,key:v.key,down:v.down,text:v.text});});
  addEventListener('repo-mouse-lease',e=>{if(typeof e.detail==='string')ipcRenderer.send('launcher:mouse-lease',e.detail);});
  addEventListener('repo-mouse-stop',()=>ipcRenderer.send('launcher:mouse-stop'));
  ipcRenderer.on('launcher:mouse-state',(_e,value)=>dispatchEvent(new CustomEvent('repo-mouse-state',{detail:value})));
  const invoke = (action,value) => ipcRenderer.invoke('launcher:portal',action,value);
  // The page never receives the IPC bridge or a path to an installed app.
  let openingSprout = false, sproutNavigation = 0;
  function leaveSprout() {
    // A slow Windows activation must not reopen a preview after Home.
    sproutNavigation++;
    dispatchEvent(new Event('repo-sprout-dismiss'));
  }
  addEventListener('click', async event => {
    if (!event.isTrusted || openingSprout || !(event.target instanceof Element)) return;
    const control = event.target.closest('.repo-sprout, [data-open-sprout]');
    if (!control || control.disabled || !control.getClientRects().length) return;
    openingSprout = true;
    const navigation = sproutNavigation;
    let opened = false;
    try {
      opened = await ipcRenderer.invoke('launcher:open-sprout') === true;
    } catch { /* The bundled preview is available even if Windows cannot activate Sprout. */ }
    finally { openingSprout = false; }
    if (!opened && navigation === sproutNavigation && control.isConnected && control.getClientRects().length) dispatchEvent(new Event('repo-sprout-preview'));
  }, true);
  // Only a trusted click on a visible catalogue button can open the native
  // save dialog. The web page cannot specify a release, URL or destination.
  const toolNames = { pigeon: 'Pigeon', riv: 'RIV' };
  let savingTool = null;
  const reportTool = (id, state, received = 0, total = 0) =>
    dispatchEvent(new CustomEvent('repo-toolshed-' + id, { detail: { state, received, total } }));
  for (const id of Object.keys(toolNames)) {
    ipcRenderer.on('launcher:toolshed-' + id + '-progress', (_event, { received, total }) => {
      if (savingTool === id) reportTool(id, 'downloading', received, total);
    });
  }
  addEventListener('click', async event => {
    if (!event.isTrusted || savingTool || !(event.target instanceof Element)) return;
    const button = event.target.closest('#account-menu[open] .rt-page button[data-rt-download]');
    if (!button || button.disabled || !button.getClientRects().length) return;
    const id = button.dataset.rtDownload;
    if (!Object.hasOwn(toolNames, id) || button.closest('[data-software]')?.dataset.software !== toolNames[id]) return;
    event.preventDefault();
    savingTool = id;
    reportTool(id, 'choosing');
    try {
      const result = await invoke('toolshed-' + id);
      reportTool(id, result.state);
    } catch {
      reportTool(id, 'error');
    } finally {
      savingTool = null;
    }
  }, true);
  // Report volume totals on demand. The renderer cannot choose a path or
  // inspect the location of the launcher data folder.
  let storageAt=-Infinity,storageReading;
  addEventListener('repo-toolshed-storage-request',async()=>{
    if(!document.querySelector('#account-menu[open] .rt-page'))return;
    if(performance.now()-storageAt>2500){
      storageAt=performance.now();
      storageReading=invoke('toolshed-storage').catch(()=>null);
    }
    const disk=await storageReading;
    if(disk&&Number.isFinite(disk.total)&&Number.isFinite(disk.free))
      dispatchEvent(new CustomEvent('repo-toolshed-storage',{detail:{drive:disk.drive,free:disk.free,total:disk.total}}));
  });
  const games = () => Array.isArray(state.catalog?.games) ? state.catalog.games : [];
  const demos = () => Array.isArray(state.catalog?.demos) ? state.catalog.demos : [];
  const selectedDemo = () => demos().find(demo => demo.id === document.getElementById('demo-library')?.dataset.selectedDemo);
  const entry = id => state.library?.[id] || {};
  const installed = id => Boolean(entry(id).version) || ['installed','ready','running'].includes(entry(id).status);
  const running = id => (state.running || []).some(item => (typeof item === 'string' ? item : item?.id) === id);
  const busy = id => activeStatuses.has(entry(id).status);
  const pendingGame = id => ['install','update','uninstall','play'].some(action => pending.has(`${action}:${id}`));
  const launcherUpdating = () => pending.has('launcher-update:') || ['checking','downloading','verifying','applying','installing'].includes(state.launcherUpdate?.status);
  const updateAvailable = id => installed(id) && entry(id).availableVersion && entry(id).availableVersion !== entry(id).version;
  const originGame = value => {try {const origin = new URL(value,location.href).origin;return games().find(game => game.origin === origin);}catch{return null;}};
  const imageFor = id => ({kure:'/original-case-assets/kure/cover.webp','comp-run':'/original-case-assets/comp-run/hero-art.webp','velmora-tales':'/original-case-assets/velmora-tales-artwork.png',morogue:'/account-assets/morogue-activity-banner-v1.png',moratales:'/account-assets/moratales-activity-banner-v1.png',manager:'/account-assets/manager-activity-banner-v1.png',dragonbound:'/original-case-assets/dragonbound-menu.png'}[id]);
  function percent(item) {return Math.round(Math.min(100,Math.max(0,item.totalBytes > 0 ? item.bytes / item.totalBytes * 100 : Number(item.progress || 0) * 100)));}
  function size(value) {const amount=Number(value)||0;if(amount<1024)return `${amount} B`;if(amount<1048576)return `${(amount/1024).toFixed(1)} KB`;return `${(amount/1048576).toFixed(1)} MB`;}
  function statusFor(game) {
    if(game.comingSoon)return 'Download coming soon';
    const item=entry(game.id);
    if(running(game.id))return 'Now playing';
    if(busy(game.id))return `${item.status==='verifying'?'Verifying game files':item.status==='updating'?'Updating':'Installing'}${item.totalBytes?' · '+percent(item)+'%':''}`;
    if(game.delivery==='hosted')return 'Play online in the launcher';
    if(!game.installable)return 'Windows edition coming later';
    if(item.error)return 'Installation needs attention';
    if(updateAvailable(game.id))return 'Update available';
    return installed(game.id)?'Installed · Version '+item.version:'Not installed on this computer';
  }
  function actionFor(game) {
    if(game.comingSoon)return {label:'Coming soon',disabled:true};
    if(!game.installable && game.delivery!=='hosted')return {label:'Coming later',disabled:true};
    if(running(game.id))return {label:'Running',disabled:true};
    if(busy(game.id))return {label:entry(game.id).totalBytes?`Installing ${percent(entry(game.id))}%`:'Installing…',disabled:true};
    if(pendingGame(game.id))return {label:'Please wait…',disabled:true};
    if(game.installable&&!installed(game.id))return {label:entry(game.id).error?'Retry install':'Install game',action:'install'};
    if(updateAvailable(game.id))return {label:'Update',action:'update'};
    if(state.connectivity?.online===false)return {label:'Reconnect',action:'refresh'};
    if(state.account?.status==='checking')return {label:'Connecting…',disabled:true};
    if(state.account?.status!=='online')return {label:'Sign in',action:'signin'};
    return {label:'Play',action:'play'};
  }
  function demoAction(demo) {
    if(pending.has('play-web:'+demo.id))return {label:'Opening…',disabled:true};
    if(state.connectivity?.online===false)return {label:'Reconnect',action:'refresh'};
    if(state.account?.status==='checking')return {label:'Connecting…',disabled:true};
    if(state.account?.status!=='online')return {label:'Sign in to play',action:'signin'};
    return {label:'Play',action:'play-web'};
  }
  const css = `
    #download-client{display:none!important}
    /* The website centers its fixed-size scene. Fill its vertical gutters
       with the same backdrop without moving the cases or controls. */
    #dashboard.home-mode .home-backdrop{top:calc(0px - var(--scene-top,0px));bottom:calc(0px - var(--scene-top,0px))}
    #account-menu[data-launcher-library="true"]>#account-content{display:none!important}
    #launcher-library-panel[hidden]{display:none!important}
    #launcher-library-panel{min-height:0;flex:1;overflow:auto}
    #account-menu[data-launcher-library="true"] .account-tabs [data-tab][aria-selected="true"]{color:#a7afa9}
    #launcher-library-panel .launcher-library-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:30px}
    #launcher-library-panel .launcher-library-heading>.account-soft-button{margin-top:15px;white-space:nowrap;font-size:12px}
    #launcher-library-panel .launcher-library-list{border-top:1px solid #a8b5bf25;margin-top:24px}
    #launcher-library-panel .launcher-library-row{display:grid;grid-template-columns:135px minmax(180px,1fr) auto;align-items:center;gap:25px;padding:22px 0;border-bottom:1px solid #a8b5bf20}
    #launcher-library-panel .launcher-library-art{width:135px;height:76px;border-radius:4px;object-fit:cover;object-position:70% center;opacity:.88}
    #launcher-library-panel .launcher-library-copy h3{font-size:21px;font-weight:350;letter-spacing:-.02em;margin:0 0 8px}
    #launcher-library-panel .launcher-library-copy p{font-size:11px;color:#9badae;line-height:1.6;margin:0}
    #launcher-library-panel .launcher-library-actions{display:flex;align-items:center;justify-content:flex-end;gap:23px;min-width:250px}
    #launcher-library-panel .launcher-primary{display:inline-flex;align-items:center;justify-content:center;min-width:134px;border-radius:27px;background:#e9e0c9;color:#121c24;padding:13px 23px;font-size:14px;font-weight:600;white-space:nowrap}
    #launcher-library-panel .launcher-primary:hover:not(:disabled){background:#f5e8c9;box-shadow:0 0 0 2px #e9e0c924}
    #launcher-library-panel .launcher-primary:disabled{background:#b6c3b316;color:#a5b6ad;opacity:.75}
    #launcher-library-panel .launcher-secondary{font-size:11px;color:#abb9b8;white-space:nowrap}
    #launcher-library-panel .launcher-secondary:hover:not(:disabled){color:#f0e3bd}
    #launcher-library-panel .launcher-secondary:disabled{opacity:.4}
    #launcher-library-panel .launcher-management{display:flex;flex-direction:column;gap:13px;align-items:flex-end}
    #launcher-library-panel .launcher-error{color:#dfb0a0!important;max-width:530px;margin-top:6px!important}
    #launcher-library-panel .launcher-progress{display:flex;align-items:center;gap:14px;margin-top:12px}
    #launcher-library-panel progress{height:3px;display:block;flex:1;max-width:380px;border:0;background:#263b37;accent-color:#d5cfaf}
    #launcher-library-panel progress::-webkit-progress-bar{background:#263b37}
    #launcher-library-panel progress::-webkit-progress-value{background:#d5cfaf}
    #launcher-library-panel .launcher-progress span{font-size:10px;color:#8d9f9e;white-space:nowrap}
    #launcher-library-panel .launcher-library-note{display:flex;justify-content:space-between;align-items:center;gap:30px;margin-top:26px;color:#859998;font-size:11px;line-height:1.7}
    #launcher-library-panel .launcher-library-note p{margin:0;max-width:730px;font-size:11px;line-height:1.7;color:inherit}
    #launcher-library-panel .launcher-library-version{display:flex;gap:10px;align-items:center;white-space:nowrap;font-size:10px;color:#748b89}
    #launcher-library-feedback{font-size:12px;line-height:1.7;color:#d9cbaa;margin-top:18px;min-height:20px}
    #launcher-update-settings{margin-top:35px;max-width:760px}
    #launcher-update-settings .account-settings-row{align-items:center}
    #launcher-update-settings .account-switch:disabled{opacity:.6;cursor:wait}
    #launcher-update-settings .account-switch:focus-visible{outline:2px solid #e3dbbf;outline-offset:5px}
    #launcher-update-settings-note{font-size:11px;line-height:1.7;color:#84969e;margin:15px 0 25px}
    #launcher-client-controls{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:0 0 15px}
    #launcher-client-controls button:disabled{opacity:.5;cursor:default}
    #launcher-client-restart[hidden]{display:none!important}
    #launcher-client-note{font-size:11px;line-height:1.7;color:#84969e;margin:0 0 25px}
    #launcher-discord-status{font-size:11px;line-height:1.7;color:#84969e;margin:15px 0 25px}
    [data-launcher-cta][data-launcher-long="true"]{font-size:20px!important}
    #launcher-native-message{position:fixed;left:50%;bottom:32px;transform:translateX(-50%);z-index:100000;max-width:min(640px,90vw);background:#18221eef;border:1px solid #cfc6a44d;border-radius:6px;padding:14px 22px;color:#eee5cf;font:13px/1.7 'Segoe UI',sans-serif;box-shadow:0 12px 36px #0007;pointer-events:none}
    #launcher-native-message[hidden]{display:none!important}
    #account-menu.royal-index > #launcher-native-message{bottom:calc(var(--royal-foot)/2);transform:translate(-50%,50%);padding:7px 14px;overflow-wrap:anywhere}
    @media(max-width:1100px){#launcher-library-panel .launcher-library-row{grid-template-columns:105px minmax(160px,1fr) auto;gap:20px}#launcher-library-panel .launcher-library-art{width:105px;height:66px}#launcher-library-panel .launcher-library-copy h3{font-size:18px}#launcher-library-panel .launcher-library-actions{gap:16px;min-width:210px}#launcher-library-panel .launcher-primary{min-width:115px;padding:12px 18px;font-size:13px}}
  `;
  function toast(message) {
    let node=document.getElementById('launcher-native-message');
    if(!node){node=document.createElement('div');node.id='launcher-native-message';node.setAttribute('role','status');node.setAttribute('aria-live','polite');}
    // The account dialog sits in the browser's top layer. Messages on body
    // would be obscured and inert while Library or Settings is open.
    const account=document.getElementById('account-menu');
    const host=account?.open?account:document.body;
    if(node.parentNode!==host)host.append(node);
    node.textContent=String(message||'Please try again.');node.hidden=false;
    const feedback=document.getElementById('launcher-library-feedback');if(feedback)feedback.textContent=node.textContent;
    clearTimeout(messageTimer);messageTimer=setTimeout(()=>{node.hidden=true;},8000);
  }
  function setLibrary(active,focus=false) {
    libraryActive=Boolean(active);
    const dialog=document.getElementById('account-menu'),tab=document.getElementById('launcher-library-tab'),panel=document.getElementById('launcher-library-panel');
    if(!dialog||!tab||!panel)return;
    const changed=panel.hidden===active;
    if(changed)panel.hidden=!active;
    if(active){if(dialog.dataset.launcherLibrary!=='true')dialog.dataset.launcherLibrary='true';if(document.title!=='Repo Company — Account / Library')document.title='Repo Company — Account / Library';}
    else {closeCaseMenu();delete dialog.dataset.launcherLibrary;}
    if(tab.getAttribute('aria-selected')!==String(active))tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    if(active)dialog.querySelectorAll('.account-tabs [data-tab][role="tab"]').forEach(button=>{if(button.getAttribute('aria-selected')!=='false')button.setAttribute('aria-selected','false');if(button.tabIndex!==-1)button.tabIndex=-1;});
    else {const current=dialog.dataset.accountTab||'profile';dialog.querySelectorAll('.account-tabs [data-tab][role="tab"]').forEach(button=>{const on=button.dataset.tab===current;if(button.getAttribute('aria-selected')!==String(on))button.setAttribute('aria-selected',String(on));button.tabIndex=on?0:-1;});}
    if(active&&focus)renderLibrary();
    if(changed)dispatchEvent(new Event('repo-library-visibility'));
    if(focus){tab.focus({preventScroll:true});tab.scrollIntoView({block:'nearest',inline:'nearest'});}
  }
  function attachActions(panel) {
    panel.querySelectorAll('[data-launcher-action]').forEach(button=>actions.set(button,{action:button.dataset.launcherAction,id:button.dataset.gameId||undefined}));
  }
  // Keep all native actions in the isolated preload. The page receives only
  // the artwork key and the selected game's display metadata.
  const jackets = new Map([
    ['craftydd','Sandbox survival'], ['morogue','Action roguelite'], ['kure','Survival horror'],
    ['moratales','Story & life sim'], ['manager','Fantasy sports'], ['comp-run','Horror parkour'],
    ['velmora-tales','Fantasy adventure']
  ]);
  const renderedBars = new WeakMap();
  let selectedCase = '';
  function libraryGames() {
    const list=games().filter(game=>game.delivery!=='web'&&game.id!=='craftydd');
    if(canPlayCraftydd())list.unshift({id:'craftydd',name:'Craftydd',privatePlaytest:true});
    const order=[...jackets.keys()];
    const rank=game=>order.includes(game.id)?order.indexOf(game.id):order.length-1.5;
    return list.sort((a,b)=>rank(a)-rank(b));
  }
  function caseStatus(game) {
    if(game.privatePlaytest)return running(game.id)?'Now playing':'Private playtest';
    if(game.comingSoon)return 'Coming soon';
    if(!running(game.id)&&!busy(game.id)&&!entry(game.id).error){
      if(game.delivery==='hosted')return 'Online';
      if(game.installable&&!installed(game.id))return 'Not installed';
      if(game.installable&&!updateAvailable(game.id))return 'Installed';
    }
    return statusFor(game);
  }
  function caseAction(game) {
    if(!game.privatePlaytest)return actionFor(game);
    if(running(game.id))return {label:'Running',disabled:true};
    if(pending.has('play-craftydd:'))return {label:'Opening…',disabled:true};
    if(state.connectivity?.online===false)return {label:'Reconnect',action:'refresh'};
    return {label:'Play',action:'play-craftydd'};
  }
  function caseMarkup(game) {
    const {id,name}=game, key=jackets.has(id)?id:'other';
    const label=key==='other'?escape(name):'';
    return `<button type="button" class="pan-volume case-${key}" data-title="${escape(id)}" aria-pressed="${id===selectedCase}" aria-label="${escape(name)}, ${escape(caseStatus(game))}">
      <span class="pan-main" aria-hidden="true"><span class="pan-back"></span><canvas width="1" height="1"></canvas>
        <span class="pan-grading"></span>
        <span class="pan-signature">${label}</span></span>
      <span class="pan-spine" aria-hidden="true"><span class="pan-print"></span><span class="pan-shade"></span>
        <span class="pan-foil"><i></i></span><span class="pan-mark">${label}</span><span class="pan-gild"></span></span>
      <span class="pan-lip"></span></button>`;
  }
  function panoramaIcon(name) {
    const path={
      play:'M5 2.8v18.4L21 12Z', 'play-craftydd':'M5 2.8v18.4L21 12Z',
      install:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
      refresh:'M3 4v6h6M21 20v-6h-6M3 10a9 9 0 0 1 17-2M21 14a9 9 0 0 1-17 2',
      update:'M3 4v6h6M21 20v-6h-6M3 10a9 9 0 0 1 17-2M21 14a9 9 0 0 1-17 2',
      lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
      globe:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M3 12h18M12 2.5Q4 12 12 21.5Q20 12 12 2.5'
    }[name];
    return path?`<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="${name.startsWith('play')?'currentColor':'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`:'';
  }
  function selectCase(panel,id) {
    if(!libraryActive||!panel.isConnected||selectedCase===id||!libraryGames().some(game=>game.id===id))return;
    selectedCase=id;
    renderLibrary();
  }
  function bindCases(panel) {
    const cases=[...panel.querySelectorAll('.pan-volume')];
    for(const [index,button] of cases.entries()) {
      const id=button.dataset.title;
      // A moving cover or a dismissed menu can uncover a button beneath a
      // stationary cursor. Select only when the pointer itself moves onto it.
      button.addEventListener('pointermove',event=>{
        if(selectedCase===id||event.pointerType==='touch'||button.closest('[hidden],[inert]')||panel.querySelector('.pa-more[aria-expanded=true]'))return;
        selectCase(panel,id);
      });
      button.addEventListener('click',()=>selectCase(panel,id));
      button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))selectCase(panel,id);});
      button.addEventListener('keydown',event=>{
        if(!['Home','End','ArrowLeft','ArrowRight'].includes(event.key))return;
        event.preventDefault();
        const next=event.key==='Home'?0:event.key==='End'?cases.length-1:(index+(event.key==='ArrowRight'?1:-1)+cases.length)%cases.length;
        selectCase(panel,cases[next].dataset.title);
        cases[next].focus({preventScroll:true});
        cases[next].scrollIntoView({block:'nearest',inline:'nearest'});
      });
    }
  }
  function closeCaseMenu(restore=false) {
    const toggle=document.querySelector('#launcher-library-panel .pa-more[aria-expanded=true]');
    if(!toggle)return;
    toggle.setAttribute('aria-expanded','false');
    toggle.nextElementSibling.hidden=true;
    if(restore)toggle.focus({preventScroll:true});
  }
  addEventListener('pointerdown',event=>{
    if(libraryActive&&!event.target.closest?.('.pa-menu'))closeCaseMenu();
  },true);
  addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!libraryActive||!document.querySelector('#launcher-library-panel .pa-more[aria-expanded=true]'))return;
    event.preventDefault();event.stopImmediatePropagation();closeCaseMenu(true);
  },true);
  function renderPanorama(panel) {
    const list=libraryGames();
    const selected=list.find(game=>game.id===selectedCase)||list[0];
    selectedCase=selected?.id||'';
    // Preserve the active canvas, focus and pointer targets during downloads.
    const set=JSON.stringify(list.map(game=>[game.id,game.name]));
    if(panel.dataset.cases!==set||!panel.querySelector('.pa-bar')){
      panel.dataset.cases=set;
      panel.innerHTML=`<div class="pa-shelf"><header class="pa-heading"><h2>Library</h2>
        <button class="pa-refresh" type="button" data-launcher-action="refresh">${panoramaIcon('refresh')}Check for updates</button></header>
        <div class="pa-fold" role="group" aria-label="Game cases" style="--count:${list.length}">
          ${list.map(caseMarkup).join('')||'<p class="account-live-status">Loading your games…</p>'}
        </div><div class="pa-bar"></div></div>`;
      attachActions(panel);
      bindCases(panel);
    }
    if(!selected)return;
    for(const [index,button] of panel.querySelectorAll('.pan-volume').entries()){
      const game=list[index]; if(!game)continue;
      const chosen=game.id===selectedCase;
      if(button.getAttribute('aria-pressed')!==String(chosen))button.setAttribute('aria-pressed',String(chosen));
      button.setAttribute('aria-label',game.name+', '+caseStatus(game));
      button.toggleAttribute('data-installing',busy(game.id));
      if(busy(game.id))button.style.setProperty('--progress',percent(entry(game.id))+'%');
    }
    const {id,name}=selected, safeId=escape(id), item=entry(id), action=caseAction(selected);
    const genre=jackets.get(id)||'',status=caseStatus(selected),online=selected.delivery==='hosted'&&action.action==='play';
    const canManage=!selected.privatePlaytest&&installed(id)&&!busy(id);
    const disabled=running(id)||pendingGame(id);
    const icon=selected.comingSoon?'lock':online?'globe':action.action;
    const update=state.launcherUpdate||{};
    const bar=panel.querySelector('.pa-bar');
    const old=bar.dataset.game, focus=bar.contains(document.activeElement)?document.activeElement:null;
    const focusAction=focus&&actions.get(focus)?.action;
    const signature=JSON.stringify([id,name,item,status,action,disabled,canManage,pending.has('cancel:'+id),state.version,update.message,launcherUpdating()]);
    if(signature===renderedBars.get(bar))return;
    renderedBars.set(bar,signature);
    bar.dataset.game=id;
    bar.innerHTML=`<div class="pan-foot">
      <h3>${escape(name)}</h3>
      <div class="pa-meta"><span class="pa-status" data-availability="${selected.privatePlaytest?'private':running(id)||online||installed(id)?'ready':'other'}">${escape(status)}</span>
        ${genre?`<span>${genre}</span>`:''}<span class="pa-activity" hidden></span><button class="pa-achievements" type="button" data-open-achievements="${safeId}" hidden></button></div>
      ${busy(id)?`<div class="launcher-progress"><progress max="100" ${item.totalBytes?'value="'+percent(item)+'"':''} aria-label="${escape(name)} installation progress"></progress><span>${item.totalBytes?size(item.bytes)+' / '+size(item.totalBytes):'Preparing…'}</span></div>`:''}
      ${item.error?`<p class="launcher-error">${escape(item.error)}</p>`:''}</div>
      <div class="pa-controls">
        ${busy(id)?`<button class="pa-cancel" type="button" data-launcher-action="cancel" data-game-id="${safeId}" ${pending.has('cancel:'+id)?'disabled':''}>Cancel</button>`:''}
        <button class="launcher-primary" type="button" data-launcher-action="${action.action||''}" ${selected.privatePlaytest?'':'data-game-id="'+safeId+'"'} ${action.disabled?'disabled':''}>${panoramaIcon(icon)}${online?'Play online':escape(action.label)}</button>
        <div class="pa-menu"><button class="pa-more" type="button" aria-controls="pa-options" aria-expanded="false" aria-label="Manage ${escape(name)}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg></button>
          <div class="pa-options" id="pa-options" hidden>
            <strong>${escape(name)}</strong><small>${escape(selected.privatePlaytest?status:statusFor(selected))}</small>
            ${canManage?`<button type="button" data-launcher-action="install" data-game-id="${safeId}" ${disabled?'disabled':''}>Repair</button><button type="button" data-launcher-action="uninstall" data-game-id="${safeId}" ${disabled?'disabled':''}>Uninstall</button>`:''}
            <small>${state.version?'Launcher '+escape(state.version):'Windows launcher'}</small>
            <button type="button" data-launcher-action="launcher-update" ${launcherUpdating()?'disabled':''}>Check launcher update</button>
            ${update.message?`<small>${escape(update.message)}</small>`:''}
          </div></div></div>`;
    // Bind only the controls synchronously created above.
    attachActions(bar);
    const more=bar.querySelector('.pa-more'),menu=bar.querySelector('.pa-options');
    more.addEventListener('click',()=>{
      menu.hidden=!menu.hidden;
      more.setAttribute('aria-expanded',String(!menu.hidden));
    });
    more.parentElement.addEventListener('focusout',event=>{
      if(!more.parentElement.contains(event.relatedTarget))closeCaseMenu();
    });
    if(focus){
      const replacement=[...bar.querySelectorAll('button')].find(button=>focusAction&&actions.get(button)?.action===focusAction&&!button.disabled&&!button.closest('[hidden]'));
      (replacement||more).focus({preventScroll:true});
    }
    if(old!==id)bar.querySelector('.pan-foot').classList.add('pa-enter');
    dispatchEvent(new Event('repo-library-selection'));
  }
  function renderLibrary() {
    // Creating a hidden image still starts a download. Wait until Library opens.
    if(!libraryActive||!document.getElementById('account-menu')?.open)return;
    const panel=document.getElementById('launcher-library-panel');if(!panel)return;
    const panorama=document.documentElement.dataset.repoPanorama==='1';
    const signature=JSON.stringify([panorama,selectedCase,canPlayCraftydd(),state.library,state.running,state.account?.status,state.connectivity,state.catalog,state.launcherUpdate,state.version,[...pending]]);
    if(signature===lastLibrarySignature)return;lastLibrarySignature=signature;
    if(panorama){renderPanorama(panel);return;}
    const focused=document.activeElement;const focusAction=actions.get(focused);
    const content=games().filter(game=>game.delivery!=='web').map(game=>{
      const item=entry(game.id),action=actionFor(game),disabled=busy(game.id)||running(game.id)||pendingGame(game.id);
      const secondary=busy(game.id)?`<button class="launcher-secondary" data-launcher-action="cancel" data-game-id="${escape(game.id)}" ${pending.has('cancel:'+game.id)?'disabled':''}>Cancel</button>`:installed(game.id)?`<div class="launcher-management"><button class="launcher-secondary" data-launcher-action="install" data-game-id="${escape(game.id)}" ${disabled?'disabled':''}>Repair</button><button class="launcher-secondary" data-launcher-action="uninstall" data-game-id="${escape(game.id)}" ${disabled?'disabled':''}>Uninstall</button></div>`:'';
      return `<article class="launcher-library-row">${imageFor(game.id)?`<img class="launcher-library-art" src="${imageFor(game.id)}" alt="">`:'<span></span>'}<div class="launcher-library-copy"><h3>${escape(game.name)}</h3><p>${escape(statusFor(game))}</p>${busy(game.id)?`<div class="launcher-progress"><progress max="100" ${item.totalBytes?'value="'+percent(item)+'"':''} aria-label="${escape(game.name)} installation progress"></progress><span>${item.totalBytes?size(item.bytes)+' / '+size(item.totalBytes):'Preparing…'}</span></div>`:''}${item.error?`<p class="launcher-error">${escape(item.error)}</p>`:''}</div><div class="launcher-library-actions">${secondary}<button class="launcher-primary" data-launcher-action="${action.action||''}" data-game-id="${escape(game.id)}" ${action.disabled?'disabled':''}>${escape(action.label)}</button></div></article>`;
    }).join('');
    const update=state.launcherUpdate||{};
    panel.innerHTML=`<div class="launcher-library-heading"><div class="account-section-heading"><p class="account-eyebrow">ON THIS COMPUTER</p><h2>Your library.</h2><p class="account-subtitle">Install, update and manage your games.</p></div><button class="account-soft-button" data-launcher-action="refresh">Check for updates →</button></div><div class="launcher-library-list">${content||'<p class="account-live-status">Loading your games…</p>'}</div><div class="launcher-library-note"><p>Sign in with your Repo Company account to play. Your achievements and leaderboard results stay connected to the website.</p><div class="launcher-library-version"><span>${state.version?'Launcher '+escape(state.version):'Windows launcher'}</span><button class="launcher-secondary" data-launcher-action="launcher-update">Check launcher update</button></div></div>${update.message?`<p class="account-section-note">${escape(update.message)}</p>`:''}<p id="launcher-library-feedback" role="status" aria-live="polite"></p>`;
    attachActions(panel);
    if(focusAction){const replacement=[...panel.querySelectorAll('button')].find(button=>{const action=actions.get(button);return action?.action===focusAction.action&&action?.id===focusAction.id;});if(replacement&&!replacement.disabled)replacement.focus({preventScroll:true});}
  }
  // Only the verified main-process account can enable this private launcher action.
  const canPlayCraftydd=()=>state.account?.status==='online'&&state.account.canPlayCraftydd===true;
  let craftyddButton=null;
  function renderCraftydd(controls) {
    if(!controls||!canPlayCraftydd()){
      if(craftyddButton){actions.delete(craftyddButton);craftyddButton.remove();craftyddButton=null;}
      return;
    }
    if(!craftyddButton){
      craftyddButton=document.createElement('button');
      craftyddButton.id='launcher-play-craftydd';craftyddButton.type='button';craftyddButton.className='account-soft-button';
      actions.set(craftyddButton,{action:'play-craftydd'});
    }
    if(craftyddButton.parentElement!==controls)controls.append(craftyddButton);
    const opening=pending.has('play-craftydd:'),label=opening?'Opening Craftydd…':'Play Craftydd';
    craftyddButton.disabled=opening;
    if(craftyddButton.textContent!==label)craftyddButton.textContent=label;
  }
  function renderSettings() {
    const dialog=document.getElementById('account-menu'),content=document.getElementById('account-content');
    if(!content||dialog?.dataset.accountTab!=='settings'){renderCraftydd(null);return;}
    let section=document.getElementById('launcher-update-settings');
    if(!section){
      section=document.createElement('section');section.id='launcher-update-settings';section.setAttribute('aria-labelledby','launcher-update-settings-heading');
      section.innerHTML='<h3 id="launcher-update-settings-heading" class="account-settings-label">Windows launcher</h3><div class="account-settings-row"><div><b>Automatically update installed games</b><p id="launcher-auto-update-description">Keep your library up to date while the launcher is open. Games you are playing update after you close them.</p></div><button id="launcher-auto-update-toggle" type="button" class="account-switch" role="switch" aria-label="Automatically update installed games" aria-describedby="launcher-auto-update-description launcher-update-settings-note"><span></span></button></div><p id="launcher-update-settings-note"></p>';
      const column=content.querySelector('.account-settings-layout>div');
      if(column)column.append(section);else content.prepend(section);
    }
    if(!section.querySelector('#launcher-client-version')){
      const client=document.createElement('div');client.className='launcher-client-update';
      client.innerHTML='<div class="account-settings-row"><div><b id="launcher-client-version"></b><p id="launcher-client-status" role="status" aria-live="polite"></p></div></div><div id="launcher-client-controls"><button id="launcher-client-check" type="button" class="account-soft-button">Check for launcher updates</button><button id="launcher-client-restart" type="button" class="account-soft-button" hidden>Restart to update</button></div><p id="launcher-client-note"></p>';
      section.querySelector('h3').after(client);
    }
    const update=state.launcherUpdate||{},clientVersion=section.querySelector('#launcher-client-version'),versionText='Repo Company'+(state.version?' · '+state.version:'');
    if(clientVersion.textContent!==versionText)clientVersion.textContent=versionText;
    const check=section.querySelector('#launcher-client-check'),restart=section.querySelector('#launcher-client-restart');
    check.disabled=launcherUpdating();actions.set(check,{action:'launcher-update'});
    if(restart.hidden!==(update.status!=='ready'))restart.hidden=update.status!=='ready';
    restart.disabled=!update.canRestart||pending.has('launcher-restart:');actions.set(restart,{action:'launcher-restart'});
    renderCraftydd(section.querySelector('#launcher-client-controls'));
    const clientStatus=section.querySelector('#launcher-client-status');
    let clientText=update.message||'Launcher updates are checked automatically.';
    if(update.status==='downloading'&&Number.isFinite(update.progress))clientText+=' '+Math.round(Math.max(0,Math.min(1,update.progress))*100)+'%';
    if(clientStatus.textContent!==clientText)clientStatus.textContent=clientText;
    const clientNote=section.querySelector('#launcher-client-note'),clientNoteText=update.status==='ready'&&update.restartBlockedReason?update.restartBlockedReason:'Launcher updates download automatically and install when you close Repo Company. Games and calls keep running until you choose to close them.';
    if(clientNote.textContent!==clientNoteText)clientNote.textContent=clientNoteText;
    if(!section.querySelector('#launcher-discord-toggle')){
      const row=document.createElement('div');row.className='account-settings-row';
      row.innerHTML='<div><b>Show games on Discord</b><p id="launcher-discord-description">Let Discord show the game you launch and how long you have been playing. Your account details, saves and scores stay private.</p></div><button id="launcher-discord-toggle" type="button" class="account-switch" role="switch" aria-label="Show games on Discord" aria-describedby="launcher-discord-description launcher-discord-status"><span></span></button>';
      const status=document.createElement('p');status.id='launcher-discord-status';status.setAttribute('role','status');section.append(row,status);
    }
    if(!section.querySelector('#launcher-fast-launch-toggle')){
      const row=document.createElement('div');row.className='account-settings-row';
      row.innerHTML='<div><b>Fast launch</b><p id="launcher-fast-description">Skip the disc and logo animations when opening games on this computer.</p></div><button id="launcher-fast-launch-toggle" type="button" class="account-switch" role="switch" aria-label="Fast launch" aria-describedby="launcher-fast-description"><span></span></button>';
      section.querySelector('#launcher-update-settings-note').after(row);
    }
    const fast=state.preferences?.fastLaunch===true,fastButton=section.querySelector('#launcher-fast-launch-toggle');
    if(fastButton.getAttribute('aria-checked')!==String(fast))fastButton.setAttribute('aria-checked',String(fast));
    fastButton.disabled=[...pending].some(key=>key.startsWith('fast-launch:'));
    actions.set(fastButton,{action:'fast-launch',id:!fast});
    const enabled=state.preferences?.automaticGameUpdates!==false,button=section.querySelector('#launcher-auto-update-toggle');
    if(button.getAttribute('aria-checked')!==String(enabled))button.setAttribute('aria-checked',String(enabled));
    button.disabled=[...pending].some(key=>key.startsWith('automatic-game-updates:'));
    actions.set(button,{action:'automatic-game-updates',id:!enabled});
    const note=section.querySelector('#launcher-update-settings-note'),text='Applies to this computer for every account. '+(enabled?'Switch off to choose when to update from Library.':'Automatic updates are off. Check for updates and choose Update in Library whenever you are ready.')+' Any update already in progress will finish.';
    if(note.textContent!==text)note.textContent=text;
    const discordEnabled=state.preferences?.discordPresence!==false,discordButton=section.querySelector('#launcher-discord-toggle');
    if(discordButton.getAttribute('aria-checked')!==String(discordEnabled))discordButton.setAttribute('aria-checked',String(discordEnabled));
    discordButton.disabled=[...pending].some(key=>key.startsWith('discord-presence:'));
    actions.set(discordButton,{action:'discord-presence',id:!discordEnabled});
    const discordStatus=section.querySelector('#launcher-discord-status');
    const statusText=discordStatusText(state.discordPresence,discordEnabled);
    if(discordStatus.textContent!==statusText)discordStatus.textContent=statusText;
  }
  function updatePlayButtons() {
    const candidates=[...document.querySelectorAll('[data-note="Play"][data-game-url]')].map(button=>({button,game:originGame(button.dataset.gameUrl)}));
    const kureLink=document.querySelector('.kure-play-link:not([hidden])');
    if(kureLink)candidates.push({button:kureLink,game:games().find(game=>game.id==='kure')});
    const demoButton=document.getElementById('demo-launch'),demo=selectedDemo();if(demoButton&&demo)candidates.push({button:demoButton,game:demo,demo:true});
    for(const candidate of candidates){
      const {button,game}=candidate;if(!game)continue;
      const action=candidate.demo?demoAction(game):actionFor(game);
      if(candidate.demo&&button.dataset.launcherDemo!==game.id)button.dataset.launcherDemo=game.id;
      if(button.dataset.launcherCta!==game.id)button.dataset.launcherCta=game.id;
      if(button.dataset.launcherLong!==String(action.label.length>8))button.dataset.launcherLong=String(action.label.length>8);
      let label=button.querySelector('[data-launcher-label]')||button.querySelector('#demo-launch-label');
      if(!label){label=document.createElement('span');label.dataset.launcherLabel='true';for(const child of [...button.childNodes])if(child.nodeType===Node.TEXT_NODE)child.remove();button.append(label);}
      if(label.textContent!==action.label)label.textContent=action.label;
      const title=`${game.name}: ${action.label}`;
      if(button.getAttribute('aria-label')!==title)button.setAttribute('aria-label',title);
      // Leave the original element interactive so capture can also block its old handler.
      if(button.getAttribute('aria-disabled')!==String(Boolean(action.disabled)))button.setAttribute('aria-disabled',String(Boolean(action.disabled)));
    }
  }
  function mount() {
    if(!document.body)return;
    if(!document.getElementById('launcher-account-style')){const style=document.createElement('style');style.id='launcher-account-style';style.textContent=css;document.head.append(style);}
    const dialog=document.getElementById('account-menu');
    if(dialog&&!document.getElementById('launcher-library-tab')){
      const nav=dialog.querySelector('.account-tabs'),profile=nav?.querySelector('[data-tab="profile"]');
      if(nav){const tab=document.createElement('button');tab.id='launcher-library-tab';tab.type='button';tab.setAttribute('role','tab');tab.setAttribute('aria-controls','launcher-library-panel');tab.setAttribute('aria-selected','false');tab.tabIndex=-1;tab.textContent='Library';if(profile)profile.after(tab);else nav.append(tab);
        const panel=document.createElement('section');panel.id='launcher-library-panel';panel.className='account-content';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','launcher-library-tab');panel.tabIndex=0;panel.hidden=true;dialog.insertBefore(panel,dialog.querySelector('.account-footer'));
        lastLibrarySignature='';
      }
    }
    if(dialog&&mountedDialog!==dialog){mountedDialog=dialog;dialog.addEventListener('close',()=>{libraryRequested=false;setLibrary(false);});}
    if(dialog?.open&&libraryRequested){libraryRequested=false;setLibrary(true,true);}
    if(libraryActive&&dialog?.open)setLibrary(true);
    renderLibrary();renderSettings();updatePlayButtons();
    if(embeddedDemo){
      let open=false;
      try{
        if(embeddedDemo.runtime==='dragonbound'){
          const overlay=document.getElementById('dragonboundStandaloneOverlay'),frame=overlay?.querySelector('iframe');
          const url=frame?.src?new URL(frame.src,location.href):null;
          open=Boolean(overlay&&!overlay.hidden&&overlay.classList.contains('is-visible')&&url?.origin===embeddedDemo.origin&&url.pathname==='/');
        }else{
          const dialog=document.getElementById('legacy-feature'),frame=dialog?.querySelector('iframe');
          const url=frame?.src?new URL(frame.src,location.href):null;
          open=Boolean(dialog?.open&&url&&(embeddedDemo.runtime==='repometry'
            ? url.origin===embeddedDemo.origin&&url.pathname==='/'
            : ['broomflight','runners'].includes(embeddedDemo.runtime)
            ? url.origin===embeddedDemo.origin&&url.pathname===(embeddedDemo.runtime==='runners'?'/repo-runners/':'/broomflight/')&&url.searchParams.get('embedded')==='1'
            : url.searchParams.get('dashboard')===embeddedDemo.id));
        }
      }catch{/* A changing frame has not opened yet. */}
      if(open)embeddedDemo.seen=true;
      else if(embeddedDemo.seen){const id=embeddedDemo.id;embeddedDemo=null;void invoke('web-demo-closed',id).catch(()=>{});}
    }
  }
  // Coalesce background broadcasts, but never leave user input waiting behind
  // their 100 ms timer. A zero-delay task lets the portal finish its DOM edits.
  function schedule(immediate=false) {
    if(mountTimer){
      if(!immediate)return;
      clearTimeout(mountTimer);
    }
    mountTimer=setTimeout(()=>{mountTimer=0;mount();},immediate?0:100);
  }
  let presentationSerial = 0;
  async function presentGameLaunch(id) {
    if(running(id)||document.documentElement.dataset.repoLaunchPresentation!=='1')return;
    const ticket=id+':'+(++presentationSerial);
    await new Promise((resolve,reject)=>{
      const finish=event=>{if(event.detail?.ticket!==ticket)return;clearTimeout(timer);removeEventListener('repo-launch-presentation-ready',finish);resolve();};
      const timer=setTimeout(()=>{removeEventListener('repo-launch-presentation-ready',finish);reject(Error('Your game could not open. Please try again.'));},5000);
      addEventListener('repo-launch-presentation-ready',finish);
      dispatchEvent(new CustomEvent('repo-launch-presentation',{detail:{id,ticket}}));
    });
  }
  async function request(action,id) {
    // The account can change between a native state event and the scheduled DOM update.
    if(action==='play-craftydd'&&!canPlayCraftydd())return;
    const token=action+':'+(id||'');if(pending.has(token))return;
    const interactive=action!=='activity-refresh';
    pending.add(token);schedule(interactive);
    // The Library menu closes immediately, hiding its inline updater status.
    const libraryCheck=action==='launcher-update'&&libraryActive;
    if(libraryCheck)toast('Checking for launcher updates…');
    try {
      if(action==='signin'){
        setLibrary(false);await invoke('navigate','account');
        const start=Date.now();const openLogin=()=>{const button=document.querySelector('#account-menu [data-login]');if(button&&button.getBoundingClientRect().width>0){button.click();return;}if(Date.now()-start<5000)setTimeout(openLogin,100);};openLogin();
      } else {
        let value=id;
        if(action==='play'&&!running(id)&&!state.preferences?.fastLaunch&&document.documentElement.dataset.repoLaunchPresentation==='1'){
          // Both the isolated click and the completed transition are required.
          // No account information crosses the preload boundary.
          const [ticket]=await Promise.all([invoke('prepare-play',id),presentGameLaunch(id)]);
          value={id,ticket};
        }
        const next=await invoke(action,value);if(next&&typeof next==='object'&&next.catalog)receive(next);
        const demo=action==='play-web'?demos().find(demo=>demo.id===id):null;
        if(demo?.embedded)embeddedDemo={id,seen:false,runtime:demo.runtime||'legacy',origin:demo.origin};
        if(action==='refresh')toast('Your games and account have been checked for updates.');
        if(libraryCheck&&libraryActive)toast(next?.launcherUpdate?.message||'Launcher update check complete.');
        if(action==='automatic-game-updates')toast(id?'Automatic game updates are on.':'Automatic game updates are off. You can still update games from Library.');
        if(action==='discord-presence')toast(id?'Discord game activity is on.':'Discord game activity is off.');
        if(action==='fast-launch')toast(id?'Fast launch is on.':'Fast launch is off.');
      }
    } catch(error){toast(error?.message||String(error));}
    finally{if(action==='play')dispatchEvent(new Event('repo-launch-presentation-reset'));pending.delete(token);schedule(interactive);}
  }
  let mediaWasOnline=false, registeredSignature='', controlsSignature='';
  function receive(next){
    if(!next||typeof next!=='object')return;
    state={...state,...next};
    const root=document.documentElement;
    const compRunNative=String(games().some(game=>game.id==='comp-run'&&game.installable));
    if(root.dataset.repoCompRunNative!==compRunNative)root.dataset.repoCompRunNative=compRunNative;
    if(next.externalActivity){
      const registered=next.externalActivity.registered||[];
      const signature=JSON.stringify([state.account?.status,state.account?.username,registered]);
      if(signature!==registeredSignature){
        registeredSignature=signature;
        dispatchEvent(new CustomEvent('repo-registered-games',{detail:registered}));
      }
    }
    const mediaOnline=state.account?.status==='online';
    if(mediaOnline&&!mediaWasOnline){
      mediaWasOnline=true;
      dispatchEvent(new Event('repo-media-request'));
      dispatchEvent(new Event('repo-messaging-request'));
    }else if(!mediaOnline)mediaWasOnline=false;
    const overlay=String(!!state.messageOverlay);
    if(root.dataset.repoMessageOverlay!==overlay)root.dataset.repoMessageOverlay=overlay;
    if(typeof next.portalVisible==='boolean')publishPortalVisibility(next.portalVisible);
    // IPC clones the entire snapshot even for volume, call and unread changes.
    // Only the inputs to Library, Settings and play buttons require a DOM pass.
    const signature=JSON.stringify([mountedDialog?.dataset.accountTab,state.account?.status,canPlayCraftydd(),state.catalog,state.library,
      state.running,state.connectivity,state.version,state.launcherUpdate,state.preferences,state.discordPresence]);
    if(signature!==controlsSignature){controlsSignature=signature;schedule();}
  }

  // Only a trusted click can request a launch or change a native setting.
  addEventListener('click',event=>{
    const element=event.target instanceof Element?event.target.closest('button,a'):null;if(!element)return;
    if(element.dataset.launcherActivityAction){event.preventDefault();event.stopImmediatePropagation();if(!event.isTrusted||element.disabled)return;const action=element.dataset.launcherActivityAction;if(action==='add')void request('activity-add',document.getElementById('rc-registered-game-name')?.value||'');else if(action==='remove')void request('activity-remove',element.dataset.activityGame);return;}
    if(element.id==='launcher-library-tab'){event.preventDefault();event.stopImmediatePropagation();setLibrary(true,true);return;}
    if(element.closest('#account-menu')&&(element.matches('[data-tab],.account-back,.account-return,[data-binder],.pa-achievements'))){setLibrary(false);}
    const native=actions.get(element);
    if(native){event.preventDefault();event.stopImmediatePropagation();if(event.isTrusted&&!element.disabled&&native.action){
      if(element.closest('.pa-options'))closeCaseMenu(true);
      void request(native.action,native.id);
    }return;}
    if(element.id==='demo-launch'){
      event.preventDefault();event.stopImmediatePropagation();if(!event.isTrusted)return;
      const demo=selectedDemo();if(!demo){toast('Your demo collection is connecting. Please try again shortly.');return;}
      const action=demoAction(demo);if(!action.disabled&&action.action)void request(action.action,demo.id);return;
    }
    if(element.matches('[data-note="Play"][data-game-url],.kure-play-link')){
      const kureLink=element.matches('.kure-play-link');
      const game=kureLink?games().find(candidate=>candidate.id==='kure'):originGame(element.dataset.gameUrl);
      if(!game&&!kureLink)return;
      event.preventDefault();event.stopImmediatePropagation();
      if(!game){toast('Your game library is connecting. Please try again shortly.');return;}
      if(!event.isTrusted)return;const action=actionFor(game);if(!action.disabled&&action.action)void request(action.action,game.id);
    }
  },true);
  addEventListener('keydown',event=>{
    const tab=event.target instanceof Element?event.target.closest('#account-menu .account-tabs [role="tab"]'):null;
    if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const tabs=[...tab.closest('.account-tabs').querySelectorAll('[role="tab"]')],index=tabs.indexOf(tab);
    const next=event.key==='Home'?tabs[0]:event.key==='End'?tabs.at(-1):tabs[(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
    event.preventDefault();event.stopImmediatePropagation();next.click();next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',inline:'nearest'});
  },true);
  addEventListener('hashchange',()=>{if(!location.hash.startsWith('#account')){libraryRequested=false;setLibrary(false);}schedule();});
  addEventListener('popstate',()=>{if(!location.hash.startsWith('#account')){libraryRequested=false;setLibrary(false);}schedule();});
  addEventListener('repo-account-state',()=>{
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(()=>{void invoke('account-changed').catch(()=>{});},150);
    schedule();
  });
  addEventListener('repo-panorama-ready',()=>schedule(true));
  addEventListener('repo-activity-refresh',()=>{void request('activity-refresh');});
  addEventListener('online',()=>{void invoke('launcher-reconnect').catch(()=>{});});
  let openingSection = false;
  addEventListener('repo-collection-open',()=>{
    if (openingSection) return;
    libraryRequested=false;setLibrary(false);void invoke('navigate','home').catch(error=>toast(error.message));
  });
  ipcRenderer.on('launcher:portal-section', (_event, section) => {
    if (section !== 'home' && section !== 'account') return;
    leaveSprout();
    libraryRequested = false;
    setLibrary(false);
    // Reuse the live portal. Its collection event is synchronous and the shell
    // has already updated the game overlay and navigation for this click.
    openingSection = true;
    try {
      contextBridge.executeInMainWorld({ args: [section], func: destination => {
        if (destination === 'home') {
          if (window.repoCollection?.open) window.repoCollection.open();
          else location.hash = '#collection';
        } else {
          window.repoMessaging?.close();
          window.repoReparty?.close();
          if (window.accountMenu?.open) window.accountMenu.open({tab:'profile'});
          else location.hash = '#account/profile';
        }
      }});
    } finally { openingSection = false; }
  });
  // Social content is bounded, untrusted display data. No credentials or media cross this bridge.
  addEventListener('repo-message-notification',event=>{const d=event.detail;if(!d||typeof d!=='object')return;void invoke('message-notification',{id:d.id,username:d.username,channel:typeof d.channel==='string'?d.channel:'',name:typeof d.name==='string'?d.name.slice(0,32):'',text:typeof d.text==='string'?d.text.slice(0,160):'',volume:d.volume}).catch(()=>{});});
  addEventListener('repo-message-sound',event=>{const d=event.detail;if(d&&typeof d.key==='string'&&Number.isFinite(d.volume))void invoke('notification-sound',{key:d.key,volume:d.volume}).catch(()=>{});});
  ipcRenderer.on('launcher:background-messages',()=>dispatchEvent(new Event('repo-background-messages')));
  addEventListener('repo-messaging-state',event=>{
    const data=event.detail;
    if(!data||typeof data!=='object')return;
    const unread=Number.isSafeInteger(data.unread)?Math.max(0,Math.min(999,data.unread)):0;
    void invoke('social-state',{unread,callActive:data.callActive===true,incomingCall:data.incomingCall===true,open:data.open===true}).catch(()=>{});
  });
  document.addEventListener('repo-workspace-view',()=>{const view=document.getElementById('repo-messages')?.dataset.workspaceView;if(['wibs','wibsworth','reparty'].includes(view))void invoke('workspace-view',view).catch(()=>{});});
  addEventListener('repo-media-state',event=>{const data=event.detail;if(!data||typeof data!=='object')return;const result={reparty:{},voice:{}};for(const [group,keys]of [['reparty',['open','active','playing','paused','muted','canControl','canVolume','connected']],['voice',['active','muted','deafened','canMute','canDeafen']]])for(const key of keys)result[group][key]=data[group]?.[key]===true;for(const key of ['room','title'])result.reparty[key]=typeof data.reparty?.[key]==='string'?data.reparty[key].slice(0,160):'';result.voice.name=typeof data.voice?.name==='string'?data.voice.name.slice(0,80):'Wibs';result.reparty.volume=Number.isFinite(data.reparty?.volume)?Math.max(0,Math.min(100,data.reparty.volume)):70;const sync=data.reparty?.suno;if(sync&&/^[a-f0-9-]{36}$/i.test(sync.id)&&Number.isFinite(sync.position)&&Number.isFinite(sync.sampledAt))result.reparty.suno={id:sync.id,position:Math.max(0,Math.min(86400,sync.position)),sampledAt:sync.sampledAt,playing:sync.playing===true};void invoke('media-state',result).catch(()=>{});});
  ipcRenderer.on('launcher:media-control',(_event,data)=>{if(!data||!['reparty-pause','reparty-next','reparty-mute','reparty-volume','reparty-leave','wibs-mute','wibs-deafen','wibs-leave'].includes(data.action))return;if(data.action==='reparty-volume'&&(!Number.isFinite(data.value)||data.value<0||data.value>100))return;dispatchEvent(new CustomEvent('repo-media-control',{detail:{action:data.action,value:data.value}}));});
  ipcRenderer.on('launcher:state',(_event,next)=>receive(next));
  ipcRenderer.on('launcher:portal-visibility',(_event,visible)=>{if(typeof visible==='boolean')publishPortalVisibility(visible);});
  // Match the shell's final frame while the native website takes its place.
  // The veil never intercepts input or changes the website's own animations.
  ipcRenderer.on('launcher:login-reveal', () => {
    if (!document.body || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const veil = document.createElement('div');
    veil.setAttribute('aria-hidden','true');
    Object.assign(veil.style, {position:'fixed',inset:'0',zIndex:'2147483647',pointerEvents:'none',background:'#101713'});
    const reveal = veil.animate([{opacity:1},{opacity:0}], {duration:340,easing:'cubic-bezier(.22,.66,.34,1)',fill:'both'});
    reveal.onfinish = reveal.oncancel = () => veil.remove();
    document.body.append(veil);
  });
  ipcRenderer.on('launcher:portal-surface',(_event,shown)=>{
    const root=document.documentElement;
    if(typeof shown!=='boolean'||!root||root.dataset.repoSurfaceHidden===String(!shown))return;
    root.dataset.repoSurfaceHidden=String(!shown);
    dispatchEvent(new CustomEvent('repo-launcher-surface',{detail:{shown}}));
  });
  ipcRenderer.on('launcher:portal-library',()=>{leaveSprout();libraryRequested=true;mount();});
  const playControl='[data-note="Play"],.kure-play-link,#demo-launch,#demo-launch-label,[data-launcher-label]';
  const nativeHosts=playControl+',#account-menu,.account-tabs,#account-content,#demo-library,#legacy-feature,#dragonboundStandaloneOverlay';
  function affectsControls(record){
    const {target,attributeName}=record;
    if(target.id==='account-menu'||target.id==='account-content')return true;
    if(embeddedDemo){
      const id=embeddedDemo.runtime==='dragonbound'?'dragonboundStandaloneOverlay':'legacy-feature';
      if(target.closest('#'+id)||record.removedNodes.length&&!document.getElementById(id))return true;
    }
    if(record.type==='attributes'){
      if(attributeName==='data-game-url'||attributeName==='data-selected-demo'||attributeName==='data-selected-game')return true;
      if(attributeName==='aria-selected')return libraryActive&&!!target.closest('.account-tabs');
      return target.matches(playControl);
    }
    if(target.closest('#repo-reparty,#repo-reparty-companion,#repo-media-settings,#repo-messages,.repo-playback-launch,.repo-message-count,.repo-voice-chip,#launcher-library-panel,#launcher-update-settings,#launcher-native-message'))return false;
    if(target.matches(playControl)||target.closest('.account-tabs'))return true;
    // A portal route can replace a control itself or a whole containing panel.
    for(const node of record.addedNodes){
      if(node.nodeType===1&&(node.matches(nativeHosts)||node.querySelector(nativeHosts)))return true;
    }
    return false;
  }
  const ready=()=>{
    document.documentElement.dataset.repoLauncher='true';
    publishPortalVisibility(portalVisible);
    mount();
    // Social badges also update outside the Wibs and Reparty panels. Ignore
    // their timers and our own rendered output to avoid a second full mount.
    new MutationObserver(records=>{
      if(libraryRequested&&document.getElementById('account-menu')?.open){mount();return;}
      // Install the native Settings disclosure before the first paint, while
      // the mixer is still decorating the newly created settings page.
      if(records.some(record=>record.type==='childList'&&record.target.id==='account-content')&&
         document.getElementById('account-menu')?.dataset.accountTab==='settings'&&!document.getElementById('launcher-update-settings')){
        renderSettings();
      }
      if(records.some(affectsControls))schedule();
    }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','class','data-game-url','data-note','href','src','data-account-tab','data-selected-game','data-selected-demo','aria-selected']});
    // An early native broadcast may precede the page's registry listener.
    registeredSignature='';
    invoke('state').then(receive).catch(()=>{});
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
}
