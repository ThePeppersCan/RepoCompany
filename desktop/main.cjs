'use strict';
const { app, BrowserWindow, WebContentsView, ipcMain, protocol, session, Menu, dialog, shell, nativeImage, desktopCapturer, globalShortcut, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { Library } = require('./lib/library.cjs');
const { Account } = require('./lib/account.cjs');
const { createHandler, serveFile } = require('./lib/protocol.cjs');
const { mediaFrameURL } = require('./lib/reparty-media.cjs');
const { LauncherUpdater } = require('./lib/updater.cjs');
const { RequiredUpdate } = require('./lib/required-update.cjs');
const { Preferences } = require('./lib/preferences.cjs');
const { DiscordPresence } = require('./lib/discord-presence.cjs');
const { MessageNotifications } = require('./lib/message-notifications.cjs');
const { TaskbarAttention } = require('./lib/taskbar-attention.cjs');
const { ExternalActivity } = require('./lib/external-activity.cjs');
const { NotificationAudio } = require('./lib/notification-audio.cjs');
const { configureMediaPermissions } = require('./lib/media-permissions.cjs');
const { canUseGameInput } = require('./lib/game-input.cjs');
const { requestCompRunAccount } = require('./lib/comp-run-account.cjs');
const { createMouseControl } = require('./lib/mouse-control.cjs');
let mouseControl;
const { createScreenPicker } = require('./lib/screen-picker.cjs');
const { createToolshedAction } = require('./lib/toolshed.cjs');
const saveTool = createToolshedAction({ app, dialog });
const { openSprout } = require('./lib/sprout.cjs');

app.setName('Repo Company');
app.setAppUserModelId('uk.repocompany.launcher');
app.setPath('userData', path.join(app.getPath('appData'), 'Repo Company'));
if (!app.isPackaged && process.env.REPO_LAUNCHER_TEST_PROFILE) app.setPath('userData', path.resolve(process.env.REPO_LAUNCHER_TEST_PROFILE));
protocol.registerSchemesAsPrivileged([{ scheme: 'repo-launcher', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

const desktopRoot = __dirname;
const config = require('./config.cjs')(app.isPackaged ? process.resourcesPath : desktopRoot);
const fixtures = !app.isPackaged && process.env.REPO_LAUNCHER_FIXTURES === '1' ? require('./tests/fixtures/network.cjs') : null;
const hiddenTest = !app.isPackaged && process.env.REPO_LAUNCHER_HIDDEN_TEST === '1';
if (fixtures) { fixtures.configure(config); globalThis.__repoLauncherTestServices = fixtures; }
let messageNotifications, taskbarAttention, notificationAudio, backgroundMessageTimer, externalActivity;
let portalHtmlFullscreen = false;
let mainWindow, portal, portalContents, sharedSession, library, account, updater, preferences, discordPresence, timer, checkTimer;
let view = 'home', selectedGame = null, selectedGameRevision = 0, portalReady = false, portalLoading = false, portalLoadRevision = 0, portalError = '', quitting = false, quitApproved = false, portalContentsId = null;
let updateSweep = null, updateSweepRequested = false, broadcastTimer = null, restorePaint = null, embeddedDemo = null, demoLaunchRevision = 0;
const emptySocialState = () => ({ unread: 0, callActive: false, incomingCall: false, open: false });
const mediaControls = require('./lib/media-controls.cjs');
const { SunoPlayback } = require('./lib/suno-playback.cjs');
let sunoPlayback;
let companionState = mediaControls.empty();
let workspaceView = 'wibs';
let messageOverlay = false, portalNavigation = false, socialState = emptySocialState(), portalViewVisible = false, lastPortalVisibility = null, lastPortalSurface = null;
let mediaPermissions = null, mediaAccountId = null;
let launcherCheckTimer = null, launcherReconnectTimer = null, launcherCheckPending = null, lastLauncherCheck = 0, previousConnectionStatus = null;
let launcherQuitPending = null, launcherQuitFinished = false, launcherRestartRequested = false;
let signingIn = false;
const shutdown = new AbortController();
const games = new Map();
const requiredUpdate = new RequiredUpdate({ enabled: app.isPackaged, prepare: prepareRequiredUpdate, restart: () => { launcherRestartRequested = true; quitApproved = true; app.quit(); } });
requiredUpdate.on('change', () => {
  setPortalVisible(portalReady);
  for (const record of games.values()) {
    if (updateLocked()) record.view.setVisible(false);
    gameContents(record)?.send('launcher:game-connection', gameConnection(record));
  }
  if (updateLocked()) windowContents(mainWindow)?.focus?.();
  else void checkAndApplyUpdates();
  broadcast();
});
function updateLocked() { return requiredUpdate.state.locked; }
function requireCurrentLauncher() { if (updateLocked()) throw Error('Repo Company is updating. Please wait for the launcher to restart.'); }
async function prepareRequiredUpdate() {
  if (updater?.snapshot().status !== 'ready') throw Error('The update is not ready.');
  // Save all games before disposing any view. A failed save keeps the locked
  // application open with a retry, rather than silently ending an adventure.
  let timeout;
  try {
    await Promise.race([
      Promise.all([...games.values()].map(saveBeforeClose)),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(Error('Saving is taking longer than expected.')), 30000); })
    ]);
  } finally { clearTimeout(timeout); }
  await settleGameOperations();
  if (gameOperationsBusy()) throw Error('A game download is still stopping.');
  for (const record of [...games.values()]) disposeGame(record);
  closeEmbeddedDemo();
}
// Configuration is fixed at startup. IPC serializes the public catalogue for
// each receiver, so only the changing portions of a snapshot need rebuilding.
const publicCatalog = { games: config.games.map(({ developmentManifest, approvedOrigins, manifestUrl, ...game }) => game), demos: (config.demos || []).map(demo => ({ ...demo })) };
// Private playtests are intentionally outside the library, download and demo
// catalogues. The authenticated dashboard supplies the unique account name.
const craftydd = Object.freeze({ id: 'craftydd', name: 'Craftydd', origin: 'https://craftydd.repocompany.uk', delivery: 'hosted' });
function canPlayCraftydd() {
  return account?.state.status === 'online' && !!account.identity &&
    ['catasthma', 'covidpanda'].includes(account.state.username?.toLowerCase());
}
function activeGameInfo(id) { return id === craftydd.id ? craftydd : gameById(id); }
function immersiveGame(id) { return id === 'kure' || id === craftydd.id; }
// Let the native HTTPS handler stream the hosted game and its movie. Do
// not add it to the public catalogue or allow arbitrary external links.
function gameProtocolConfig() {
  return { ...config, approvedOrigins: [...config.approvedOrigins, craftydd.origin], games: [...config.games, craftydd] };
}
function state() {
  const game = currentGame();
  return {
    version: app.getVersion(), view, selectedGame, selectedGameRevision,
    account: { ...(account?.snapshot() || { status: 'checking' }), canPlayCraftydd: canPlayCraftydd() }, signingIn,
    connectivity: { online: account?.state.status !== 'offline' },
    library: library?.snapshot() || {}, catalog: publicCatalog, running: [...games.keys(), ...(embeddedDemo ? [embeddedDemo.id] : [])],
    activeGame: game ? { id: game.__gameId, name: activeGameInfo(game.__gameId).name, loading: !!game.loading, introId: game.introId, introLoops: game.introLoops, closing: !!game.__closing } : null,
    gameVisible: !!game && !game.loading && !messageOverlay && !updateLocked(), messageOverlay, portalVisible: isPortalVisible(), social: { ...socialState }, media: companionState, fullscreen: !!(mainWindow?.isFullScreen?.() || game?.htmlFullscreen), maximized: !!mainWindow?.isMaximized?.(),
    entryVisible: updateLocked() || !portalViewVisible && (!game || !!game.loading),
    requiredUpdate: requiredUpdate.snapshot(),
    launcherUpdate: launcherUpdateState(), preferences: preferences?.snapshot() || { automaticGameUpdates: true, discordPresence: true }, discordPresence: discordPresence?.snapshot(), externalActivity: externalActivity?.snapshot(), portalError, portalReady
  };
}
function gameOperationsBusy() {
  return config.games.some(game => game.installable && library?.isBusy?.(game.id)) || Object.values(library?.snapshot() || {}).some(item => ['queued', 'downloading', 'updating', 'verifying', 'installing', 'extracting'].includes(item.status));
}
function restartBlockedReason() {
  if (games.size || embeddedDemo) return 'Close your game before restarting the launcher.';
  if (socialState.callActive) return 'Finish your call before restarting the launcher.';
  if (gameOperationsBusy()) return 'Wait for your game downloads to finish before restarting.';
  if (quitting || quitApproved) return 'The launcher is closing.';
  return '';
}
function launcherUpdateState() {
  const update = updater?.snapshot();
  return update ? { ...update, canRestart: update.status === 'ready' && !restartBlockedReason(), restartBlockedReason: update.status === 'ready' ? restartBlockedReason() : '' } : undefined;
}
function checkLauncherUpdates() {
  if (quitting || quitApproved || !updater) return Promise.resolve(updater?.snapshot());
  if (launcherCheckPending) return launcherCheckPending;
  lastLauncherCheck = Date.now();
  launcherCheckPending = Promise.resolve().then(() => updater.check()).catch(() => updater.snapshot()).finally(() => { launcherCheckPending = null; broadcast(); });
  return launcherCheckPending;
}
function scheduleLauncherReconnect() {
  if (quitting || quitApproved || !updater || launcherReconnectTimer) return;
  // Repeated browser/account events may describe the same reconnection.
  // Keep one retry, and leave at least thirty seconds between network checks.
  launcherReconnectTimer = setTimeout(() => { launcherReconnectTimer = null; void checkLauncherUpdates(); }, Math.max(1000, 30000 - (Date.now() - lastLauncherCheck)));
  launcherReconnectTimer.unref?.();
}
function startLauncherUpdateChecks() {
  if (launcherCheckTimer || quitting || quitApproved) return;
  void checkLauncherUpdates();
  launcherCheckTimer = setInterval(() => { void checkLauncherUpdates(); }, 30 * 60 * 1000);
  launcherCheckTimer.unref?.();
}
function stopLauncherUpdateChecks() { clearInterval(launcherCheckTimer); clearTimeout(launcherReconnectTimer); launcherCheckTimer = null; launcherReconnectTimer = null; requiredUpdate.dispose(); }
async function settleGameOperations() {
  await Promise.allSettled(config.games.filter(game => game.installable && library?.isBusy?.(game.id)).map(game => library.cancel(game.id)));
}
function finishLauncherQuit(event) {
  if (launcherQuitFinished) return;
  // will-quit happens after save approval and native window/view disposal.
  // An installer may request app.quit again; keep that request behind this lock.
  event.preventDefault();
  if (launcherQuitPending) return;
  launcherQuitPending = (async () => {
    await settleGameOperations();
    if (!games.size && !embeddedDemo && !gameOperationsBusy()) await updater?.applyOnQuit?.({ restart: launcherRestartRequested });
  })().catch(() => {}).finally(() => {
    launcherQuitFinished = true;
    updater?.dispose?.();
    // A Promise continuation can run before Electron unwinds its cancelled
    // will-quit event. A nested quit at that point is silently ignored.
    setImmediate(() => app.quit());
  });
}
function requestLauncherRestart() {
  if (updater?.snapshot().status !== 'ready') throw new Error('The launcher update is not ready yet.');
  const blocked = restartBlockedReason(); if (blocked) throw new Error(blocked);
  launcherRestartRequested = true; quitApproved = true; app.quit();
}
function handleMainWindowClose(event) {
  if (quitApproved || quitting) return;
  if (updateLocked() && ['countdown', 'saving', 'save-error', 'restarting'].includes(requiredUpdate.state.phase)) {
    event.preventDefault(); void requiredUpdate.install(); return;
  }
  const busy = gameOperationsBusy();
  if (!games.size && !embeddedDemo && !busy) { quitApproved = true; return; }
  event.preventDefault();
  const window = mainWindow;
  if (!window || window.__askingToClose) return; window.__askingToClose = true;
  return dialog.showMessageBox(window, { type: 'question', title: 'Close Repo Company?', message: 'Close the launcher?', detail: games.has('craftydd') ? 'Use Save & Quit to menu in Craftydd before closing.' : games.has('kure') ? 'Use Save Game in the KURE pause menu before closing.' : games.has('morogue') || games.has('comp-run') || embeddedDemo ? 'Your game will close and its unfinished run will end.' : games.size ? 'Your game progress will be saved before closing.' : 'The current download will stop. You can restart it from your library.', buttons: ['Keep open', 'Close launcher'], defaultId: 0, cancelId: 0, noLink: true }).then(async result => {
    if (!quitting && !window.isDestroyed() && result.response === 1) { for (const game of games.values()) await saveBeforeClose(game); quitApproved = true; app.quit(); }
  }).catch(error => { if (!quitting) dialog.showErrorBox('Unable to save and close', error.message); }).finally(() => { window.__askingToClose = false; });
}
function windowContents(window) {
  if (!window || window.isDestroyed()) return null;
  const contents = window.webContents;
  return contents && !contents.isDestroyed() ? contents : null;
}
function activePortal() { return !quitting && portalContents && !portalContents.isDestroyed() ? portalContents : null; }
function currentGame() { return games.values().next().value || null; }
function gameContents(record) { const contents = record?.webContents; return record && !record.closed && contents && !contents.isDestroyed() ? contents : null; }
function focusGame(record) { const contents = gameContents(record); if (!contents || quitting || updateLocked()) return; messageOverlay = false; portalNavigation = false; setPortalVisible(false); record.view.setVisible(!record.loading); bounds(); showWindow(mainWindow); if (!hiddenTest && !record.loading) contents.focus(); broadcast(); }
function showWindow(window) {
  if (quitting || hiddenTest || !windowContents(window)) return;
  if (window.isMinimized()) window.restore();
  window.show(); window.focus();
}
function isPortalVisible() {
  return !!(portalViewVisible && portalReady && activePortal() && windowContents(mainWindow) && mainWindow.isVisible?.() && mainWindow.isFocused?.() && !mainWindow.isMinimized?.());
}
function pollBackgroundMessages(){if(!quitting&&account?.state.status==='online'&&!isPortalVisible())activePortal()?.send('launcher:background-messages');}
function notifyPortalVisibility(force = false) {
  const visible = isPortalVisible();
  // An unfocused window may still be on screen. Only suspend the remaining
  // decorative layers when the surface is actually hidden or minimized.
  const displayed = visible || !!(portalViewVisible && portalReady && activePortal() &&
    windowContents(mainWindow) && mainWindow.isVisible?.() && !mainWindow.isMinimized?.());
  if (force || displayed !== lastPortalSurface) {
    lastPortalSurface = displayed;
    activePortal()?.send('launcher:portal-surface', displayed);
  }
  if (force || visible !== lastPortalVisibility) {
    lastPortalVisibility = visible;
    // The portal intentionally keeps running for calls and account services.
    // Its document.visibilityState therefore cannot identify a visible inbox.
    activePortal()?.send('launcher:portal-visibility', visible);
    broadcast();
  }
}
function setPortalVisible(visible) {
  portalViewVisible = !!(visible && !updateLocked() && account?.state.status === 'online' && !signingIn && portalReady && portal && activePortal() && windowContents(mainWindow) && (!currentGame() || messageOverlay));
  if (portal && activePortal() && windowContents(mainWindow)) portal.setVisible(portalViewVisible);
  notifyPortalVisibility();
}
function restoreWindowViews() {
  if (restorePaint || quitting) return;
  // Wait for Windows to finish restoring the native child surfaces. Keep the
  // existing page/player alive; a restore must never navigate or reload it.
  restorePaint = setImmediate(() => {
    restorePaint = null;
    const contents = !quitting && windowContents(mainWindow);
    if (!contents || !mainWindow.isVisible() || mainWindow.isMinimized()) return;
    bounds();
    setPortalVisible(portalViewVisible);
    contents.invalidate();
    if (portalViewVisible) activePortal()?.invalidate();
    if (!updateLocked()) for (const record of games.values()) if (!record.loading) gameContents(record)?.invalidate();
  });
  restorePaint.unref?.();
}
function watchWindowVisibility(window) {
  for (const event of ['blur', 'minimize', 'restore', 'show', 'hide']) window.on(event, () => {
    messageNotifications?.sync(mediaAccountId);
    notifyPortalVisibility();
    pollBackgroundMessages();
    if (event === 'restore' || event === 'show') restoreWindowViews();
  });
}
function configureSessionPermissions(targetSession) {
  mouseControl=createMouseControl({BrowserWindow,ipcMain,globalShortcut,screen,dialog,getWindow:()=>mainWindow,getPortal:activePortal,getAccount:()=>account,isPortalUrl});
  const picker=createScreenPicker({BrowserWindow,desktopCapturer,ipcMain,getWindow:()=>mainWindow,hidden:hiddenTest});
  mediaPermissions = configureMediaPermissions(targetSession, { getPortal: activePortal, getAccount: () => account, getWindow: () => mainWindow, isPortalUrl, dialog, canUseGamePointer, canUseGameFullscreen: canUseInstalledGameInput, canUseKureMicrophone: (contents, details, origin) => currentGame()?.__gameId === 'kure' && canUseInstalledGameInput(contents, details, origin), chooseScreen:async valid=>{const source=await picker.choose(valid);mouseControl.select(source);return source;},cancelScreen:()=>{picker.cancel();mouseControl?.reset();} });
}
function canUseInstalledGameInput(contents, details = {}, origin) {
  const record = currentGame();
  if (!record || !(record.__gameId === 'comp-run' || immersiveGame(record.__gameId))) return false;
  if (record.__gameId === craftydd.id && !canPlayCraftydd()) return false;
  return canUseGameInput({ contents, details, origin, record, account, gameId: record.__gameId,
    gameOrigin: activeGameInfo(record.__gameId).origin, window: mainWindow,
    blocked: quitting || updateLocked() || messageOverlay || portalViewVisible });
}
function canUseGamePointer(contents, details = {}, origin) {
  if (canUseInstalledGameInput(contents, details, origin)) return true;
  if (require('./lib/comp9-input.cjs').canUseComp9Pointer({contents,portal:activePortal(),details,origin,account,window:mainWindow,visible:portalViewVisible,blocked:quitting||updateLocked()||messageOverlay})) return true;
  try {
    const record = embeddedDemo, url = new URL(details.requestingUrl);
    return !!(record?.id === 'runners' && record.runtime === 'runners' && record.contents === contents &&
      contents === activePortal() && !contents.isDestroyed() && isPortalUrl(contents.getURL()) &&
      account?.state.status === 'online' && account.identity === record.identity && !quitting && !updateLocked() &&
      portalViewVisible && windowContents(mainWindow) && mainWindow.isVisible() && !mainWindow.isMinimized() &&
      details.isMainFrame === false && isPortalUrl(url.href) && !url.username && !url.password &&
      url.pathname === '/repo-runners/' && url.searchParams.get('embedded') === '1' &&
      (!origin || new URL(origin).origin === url.origin));
  } catch { return false; }
}
function refreshAccount() { if (!quitting) void account?.refresh().catch(() => {}); }
async function reconcilePortalSession() {
  if (!quitting && portalReady && !signingIn) await account.refreshIfSessionChanged();
}
function checkAndApplyUpdates({ reschedule = false } = {}) {
  if (quitting || updateLocked() || !library) return Promise.resolve();
  if (updateSweep) { if (reschedule) updateSweepRequested = true; return updateSweep; }
  updateSweep = (async () => {
    do {
      updateSweepRequested = false;
      await library.checkUpdates().catch(() => {});
      for (const game of config.games) {
        if (quitting || quitApproved || updateLocked() || preferences?.snapshot().automaticGameUpdates === false) break;
        const installed = library.snapshot()[game.id];
        if (game.installable && installed?.availableVersion && installed.version && installed.availableVersion !== installed.version && !games.has(game.id) && !library.isBusy(game.id)) await library.update(game.id).catch(() => {});
      }
      // A game may close after it was skipped by this same sweep. Revisit it
      // before resolving, rather than leaving it until the next ten-minute poll.
    } while (updateSweepRequested && !quitting && !quitApproved);
  })().finally(() => { updateSweep = null; });
  return updateSweep;
}
function broadcast() {
  if (quitting || !windowContents(mainWindow)) return;
  messageNotifications?.sync(account?.state.status === 'online' ? mediaAccountId : null);
  taskbarAttention?.sync(account?.state.status === 'online' ? mediaAccountId : null, socialState.unread);
  notificationAudio?.sync(account?.state.status === 'online' ? mediaAccountId : null);
  if (broadcastTimer) return;
  // Coalesce file, account and game changes into the newest snapshot instead
  // of repeatedly rebuilding the website controls during a burst of events.
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null;
    const contents = !quitting && windowContents(mainWindow);
    if (!contents) return;
    const snapshot = state();
    contents.send('launcher:state', snapshot);
    activePortal()?.send('launcher:state', snapshot);
  }, 80);
  broadcastTimer.unref?.();
}
function bounds() {
  messageNotifications?.layout();
  if (!windowContents(mainWindow) || mainWindow.isMinimized?.()) return;
  const [width, height] = mainWindow.getContentSize();
  if (width < 1 || height <= 44) return;
  const area = { x: 0, y: 44, width: Math.max(1, width), height: Math.max(1, height - 44) };
  const panelWidth = Math.min(440, width);
  const portalArea = messageOverlay && !portalNavigation && currentGame() && !companionState.reparty.open && workspaceView !== 'wibsworth' ? { x: width-panelWidth, y:44, width:panelWidth, height:area.height } : area;
  if (portal && activePortal()) portal.setBounds(portalHtmlFullscreen ? { x:0, y:0, width, height } : portalArea);
  for (const record of games.values()) {
    if (!gameContents(record)) continue;
    const fullscreen = immersiveGame(record.__gameId) && !messageOverlay && (record.htmlFullscreen || mainWindow.isFullScreen());
    record.view.setBounds(fullscreen ? { x: 0, y: 0, width, height } : area);
  }
}
function trustedShell(event) {
  const contents = !quitting && windowContents(mainWindow);
  return contents && event.sender === contents && event.senderFrame && event.senderFrame === contents.mainFrame && event.senderFrame.url === 'repo-launcher://app/index.html';
}
function secureContents(contents, allowedNavigation) {
  contents.setWindowOpenHandler(({ url }) => {
    if (quitting) return { action: 'deny' };
    try {
      const target = new URL(url), targetGame = config.games.find(game => game.origin === target.origin);
      if (contents === activePortal() && target.origin === config.portalOrigin && target.pathname === '/play/kure') selectLibrary('kure');
      else if (targetGame) { selectLibrary(targetGame.id); }
      else if (target.protocol === 'https:' && config.approvedOrigins.includes(target.origin)) void shell.openExternal(target.href).catch(() => {});
    } catch { /* Invalid links have no native action. */ }
    return { action: 'deny' };
  });
  contents.on('will-attach-webview', event => event.preventDefault());
  contents.on('will-navigate', (event, destination) => {
    if (quitting) { event.preventDefault(); return; }
    if (!allowedNavigation(destination)) {
      event.preventDefault();
      const game = config.games.find(item => { try { return item.origin === new URL(destination).origin; } catch { return false; } });
      if (game) selectLibrary(game.id);
    }
  });
  contents.on('will-redirect', (event, destination, _inPlace, isMainFrame) => {
    if (quitting || !(allowedNavigation(destination) || isMainFrame === false && mediaFrameURL(destination))) event.preventDefault();
  });
}
function isPortalUrl(value) { try { const url = new URL(value); return url.origin === config.portalOrigin || url.origin === 'https://www.repocompany.uk'; } catch { return false; } }
function selectLibrary(id) {
  if (quitting) return;
  if (config.games.find(game => game.id === id)?.delivery === 'web') { void openDemos(id).catch(() => {}); return; }
  if (config.games.some(game => game.id === id)) { selectedGame = id; selectedGameRevision++; }
  // The website's existing launch animation must recover when navigation is
  // intercepted. Normal desktop Play clicks are caught before that animation.
  const contents = activePortal();
  if (contents) void contents.executeJavaScript('dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}))').catch(() => {});
  view = 'library'; broadcast(); showWindow(mainWindow);
  if (contents) void navigate('library').catch(() => {});
}
function handlePortalRequest(details, callback) {
  let url; try { url = new URL(details.url); } catch { callback({ cancel: true }); return; }
  if (url.origin === craftydd.origin && ['mainFrame', 'subFrame'].includes(details.resourceType)) {
    const record = games.get(craftydd.id);
    const allowed = !quitting && !updateLocked() && canPlayCraftydd() && record?.__accountId === account.identity &&
      details.resourceType === 'mainFrame' && gameContents(record)?.id === details.webContentsId;
    callback({ cancel: !allowed }); return;
  }
  let pathname; try { pathname = decodeURIComponent(url.pathname); } catch { callback({ cancel: true }); return; }
  if(url.origin==='https://deadbeat-nightmare-dash.fluffy-star-4855.chatgpt.site'&&['mainFrame','subFrame'].includes(details.resourceType)){
    const allowed=!quitting&&details.webContentsId===portalContentsId&&details.resourceType==='subFrame'&&pathname==='/'&&embeddedDemo?.id==='deadbeat'&&embeddedDemo.runtime==='repometry'&&account?.state.status==='online'&&account.identity===embeddedDemo.identity;
    callback({cancel:!allowed});return;
  }
  const standaloneDemo = ['/broomflight', '/broomflight/', '/broomflight/index.html'].includes(pathname) ? 'broomflight'
    : ['/repo-runners', '/repo-runners/', '/repo-runners/index.html'].includes(pathname) ? 'runners' : null;
  if (isPortalUrl(url.href) && (pathname === '/legacy-runtime.html' || standaloneDemo) && portalContentsId !== null && details.webContentsId === portalContentsId && ['mainFrame', 'subFrame'].includes(details.resourceType)) {
    const id = standaloneDemo || url.searchParams.get('dashboard');
    const embedded = (config.demos || []).find(demo => demo.embedded && (demo.runtime || 'legacy') === (standaloneDemo || 'legacy') && demo.id === id);
    const collection = ['binder', 'slabs', 'pack'].includes(id);
    const granted = embedded && embeddedDemo?.id === id && account?.state.status === 'online' && account.identity === embeddedDemo.identity;
    const allowed = !quitting && details.resourceType === 'subFrame' && (collection || granted);
    if (!allowed && !quitting && details.resourceType === 'mainFrame' && embedded) void openDemos(id).catch(() => {});
    callback({ cancel: !allowed }); return;
  }
  const target = config.games.find(game => { try { return game.origin === new URL(details.url).origin; } catch { return false; } });
  if (!quitting && portalContentsId !== null && details.webContentsId === portalContentsId && ['mainFrame', 'subFrame'].includes(details.resourceType) && target) {
    if (details.resourceType === 'subFrame' && target.id === 'moratales' && pathname === '/interface/vampire-survivor/character-bridge.html') { callback({ cancel: false }); return; }
    if (details.resourceType === 'subFrame' && target.delivery === 'web' && embeddedDemo?.id === target.id && embeddedDemo.runtime === 'dragonbound' && account?.state.status === 'online' && account.identity === embeddedDemo.identity) { callback({ cancel: false }); return; }
    // A background embedded game must not change Home/Account navigation. Only
    // top-level Play navigation selects the native game. Both are blocked here,
    // so embedded web games cannot bypass the launcher's account requirement.
    if (details.resourceType === 'mainFrame') selectLibrary(target.id);
    callback({ cancel: true }); return;
  }
  callback({ cancel: quitting });
}
async function navigate(destination, fromShell = false) {
  if (!['library', 'home', 'account', 'achievements'].includes(destination)) throw new Error('Choose a valid launcher page.');
  if (fromShell && (currentGame()?.loading || currentGame()?.__closing)) throw new Error('Wait for your game to finish opening or closing.');
  const contents = activePortal();
  if (!contents || !windowContents(mainWindow)) throw new Error('The launcher is closing.');
  // Home/account navigation keeps the running game behind a full-width portal.
  // Closing a social panel during that navigation must not refocus the game.
  portalNavigation = !!currentGame(); messageOverlay = portalNavigation;
  if (portalNavigation) mainWindow.contentView.addChildView(portal);
  view = destination; portalError = ''; setPortalVisible(true); bounds(); broadcast();
  const hash = { library: '#account/profile', home: '#collection', account: '#account/profile', achievements: '#account/achievements' }[destination];
  if (!portalReady) await loadPortal(hash);
  else if (fromShell && (destination === 'home' || destination === 'account')) {
    if (!hiddenTest) contents.focus();
    contents.send('launcher:portal-section', destination);
  }
  else await contents.executeJavaScript(`location.hash=${JSON.stringify(hash)};`).catch(() => loadPortal(hash));
  if (destination === 'library' && contents === activePortal()) contents.send('launcher:portal-library');
}
async function loadPortal(hash = '#collection') {
  const contents = activePortal();
  if (!contents) return;
  const revision = ++portalLoadRevision;
  portalReady = false; portalLoading = true;
  setPortalVisible(false); broadcast();
  try { await contents.loadURL(config.portalOrigin + '/' + hash); }
  catch {
    if (quitting || contents !== activePortal() || revision !== portalLoadRevision) return;
    portalError = 'Repo Company could not connect. Check your connection and try again.';
    view = 'library'; setPortalVisible(false); broadcast();
  }
  finally { if (revision === portalLoadRevision) portalLoading = false; }
}
async function portalSession() {
  const contents = activePortal();
  if (!portalReady || !contents || !isPortalUrl(contents.getURL())) throw new Error('Portal unavailable');
  return contents.executeJavaScript(`(async()=>{
    const service=window.repoAccount;
    if(!service?.db?.auth)throw Error('Account service is still loading');
    const {data,error}=await service.db.auth.getSession();
    if(error)throw Error('Account session unavailable');
    const session=data?.session;
    return session?{access_token:session.access_token,user:{id:session.user.id}}:null;
  })()`);
}
function gameById(id) {
  const game = typeof id === 'string' && config.games.find(item => item.id === id);
  if (!game) throw new Error('Choose a game from your library.');
  return game;
}
function demoById(id) {
  const demo = typeof id === 'string' && (config.demos || []).find(item => item.id === id);
  if (!demo) throw new Error('Choose a demo from the demo collection.');
  const entry = new URL(demo.webEntry);
  if (entry.protocol !== 'https:' || entry.origin !== demo.origin || entry.username || entry.password || !config.approvedOrigins.includes(entry.origin)) throw new Error('This demo is unavailable.');
  if (!demo.embedded) throw new Error('This demo is unavailable.');
  if (demo.runtime === 'dragonbound') {
    if (demo.id !== 'dragonbound' || demo.origin !== 'https://dragonbound.repocompany.uk' || entry.pathname !== '/') throw new Error('This demo is unavailable.');
  } else if (demo.runtime === 'repometry') {
    if(demo.id!=='deadbeat'||demo.origin!=='https://deadbeat-nightmare-dash.fluffy-star-4855.chatgpt.site'||entry.pathname!=='/')throw new Error('This demo is unavailable.');
  } else if (demo.runtime === 'broomflight') {
    if (demo.id !== 'broomflight' || !isPortalUrl(entry.href) || entry.pathname !== '/broomflight/' || entry.searchParams.get('embedded') !== '1') throw new Error('This demo is unavailable.');
  } else if (demo.runtime === 'runners') {
    if (demo.id !== 'runners' || !isPortalUrl(entry.href) || entry.pathname !== '/repo-runners/' || entry.searchParams.get('embedded') !== '1') throw new Error('This demo is unavailable.');
  } else if (!isPortalUrl(entry.href) || entry.pathname !== '/legacy-runtime.html' || entry.searchParams.get('dashboard') !== demo.id) throw new Error('This demo is unavailable.');
  return demo;
}
async function openDemos(id) {
  demoById(id);
  const contents = activePortal();
  if (!contents || !windowContents(mainWindow)) return;
  if (!portalReady) await loadPortal('#demos');
  if (contents !== activePortal() || !portalReady) return;
  await contents.executeJavaScript(`dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));window.demoLibrary?.open({gameId:${JSON.stringify(id)}});`);
  view = 'home'; setPortalVisible(true); broadcast(); showWindow(mainWindow);
}
function closeEmbeddedDemo(record = embeddedDemo) {
  if (!record || record !== embeddedDemo) return;
  embeddedDemo = null; discordPresence?.gameStopped(record.id); broadcast();
  const close = record.runtime === 'dragonbound' ? 'if(window.DragonboundStandaloneLauncher?.launcherBridgeVersion===1)window.DragonboundStandaloneLauncher.close();' : `const frame=document.querySelector('#legacy-feature iframe');if(frame&&(${demoFrameMatch(record)}))return window.repoLegacy?.close();`;
  if (record.contents === activePortal()) void record.contents.executeJavaScript(`(()=>{if(window.__repoLauncherDemoTicket!==${record.revision})return;delete window.__repoLauncherDemoTicket;${close}})()`).catch(() => {});
}
function demoFrameMatch(record) {
  if(record.runtime==='repometry')return `new URL(frame.src,location.href).origin==='https://deadbeat-nightmare-dash.fluffy-star-4855.chatgpt.site'&&new URL(frame.src,location.href).pathname==='/'`;
  return ['broomflight', 'runners'].includes(record.runtime)
    ? `new URL(frame.src,location.href).origin===${JSON.stringify(config.portalOrigin)}&&new URL(frame.src,location.href).pathname===${JSON.stringify(record.runtime === 'runners' ? '/repo-runners/' : '/broomflight/')}&&new URL(frame.src,location.href).searchParams.get('embedded')==='1'`
    : `new URL(frame.src,location.href).searchParams.get('dashboard')===${JSON.stringify(record.id)}`;
}
function demoVisibility(record) {
  return record.runtime === 'dragonbound'
    ? `const dialog=document.getElementById('dragonboundStandaloneOverlay'),frame=dialog?.querySelector('iframe');return Boolean(dialog&&!dialog.hidden&&dialog.classList.contains('is-visible')&&frame&&new URL(frame.src,location.href).origin==='https://dragonbound.repocompany.uk');`
    : `const dialog=document.getElementById('legacy-feature'),frame=dialog?.querySelector('iframe');return Boolean(dialog?.open&&frame&&(${demoFrameMatch(record)}));`;
}
async function reconcileEmbeddedDemo() {
  const record = embeddedDemo;
  if (!record) return;
  if (record.contents !== activePortal()) { closeEmbeddedDemo(record); return; }
  if (record.opening) return;
  const visible = await record.contents.executeJavaScript(`(()=>{if(window.repoAccount?.state?.user?.id!==${JSON.stringify(record.identity)})return false;${demoVisibility(record)}})()`).catch(() => false);
  if (!visible && record === embeddedDemo) closeEmbeddedDemo(record);
}
function accountChanged() {
  if (preparedPlay?.token && (preparedPlay.identity !== account.identity || preparedPlay.token !== account.token)) preparedPlay = null;
  if (previousConnectionStatus === 'offline' && ['online', 'signed-out'].includes(account.state.status)) scheduleLauncherReconnect();
  if (account.state.status === 'online' && ['signed-out', 'offline'].includes(previousConnectionStatus)) void checkAndApplyUpdates();
  previousConnectionStatus = account.state.status;
  const identity = account.state.status === 'online' ? account.identity : null;
  if (identity !== mediaAccountId) {
    mediaPermissions?.reset(); mediaAccountId = identity; socialState = emptySocialState(); companionState = mediaControls.empty();
    sunoPlayback?.update(companionState.reparty);
    // ExternalActivity has its own 15-second timer. A successful account
    // heartbeat mustn't spawn a second Windows process scan.
    void externalActivity?.tick();
  }
  if (embeddedDemo && (account.state.status !== 'online' || account.identity !== embeddedDemo.identity)) closeEmbeddedDemo();
  else void reconcileEmbeddedDemo();
  for (const record of games.values()) {
    if (record.__gameId === craftydd.id && (account.state.status === 'signed-out' || (identity && (identity !== record.__accountId || !canPlayCraftydd())))) disposeGame(record);
    else if (record.__gameId === 'kure' && (account.state.status === 'signed-out' || (identity && identity !== record.__accountId))) disposeGame(record);
    else gameContents(record)?.send('launcher:game-connection', gameConnection(record));
  }
  if (account.state.status === 'signed-out') { socialState = emptySocialState(); companionState = mediaControls.empty(); }
  setPortalVisible(portalReady);
  broadcast();
}
// The collection is a separate native view. Keep the existing sign-in gate
// closed until the shell fades out, with a hard limit if the renderer stalls.
async function presentVerifiedLogin(contents) {
  const shell = windowContents(mainWindow);
  if (!shell?.executeJavaScript || updateLocked() || quitting || mainWindow.isMinimized?.()) return;
  let timer;
  try {
    const finished = await Promise.race([
      shell.executeJavaScript('window.finishCurrentLogin?.()'),
      new Promise(resolve => { timer = setTimeout(() => resolve(false), 950); })
    ]);
    if (finished === true && !updateLocked() && contents === activePortal() && account.state.status === 'online') {
      contents.send('launcher:login-reveal');
    }
  } catch { /* Losing a view or an animation must not block the account. */ }
  finally { clearTimeout(timer); }
}
async function signIn(value) {
  requireCurrentLauncher();
  if (signingIn) throw new Error('Sign-in is already in progress.');
  if (currentGame() || embeddedDemo) throw new Error('Close your game before changing accounts.');
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !['username', 'password', 'create'].includes(key)) || typeof value.username !== 'string' || !/^[a-zA-Z0-9_-]{3,16}$/.test(value.username) || typeof value.password !== 'string' || value.password.length < 8 || value.password.length > 1024 || typeof value.create !== 'boolean') throw new Error('Enter your Repo Company username and password.');
  const contents = activePortal();
  if (!portalReady || !contents) throw new Error('Connect to Repo Company before signing in.');
  signingIn = true; setPortalVisible(false); broadcast();
  try {
    // Use the website's existing account service and session store. Credentials
    // are not written to launcher preferences, logs, URLs or renderer snapshots.
    const result = await contents.executeJavaScript(`(async()=>{try{if(!window.repoAccount?.signIn)return {ok:false,message:'Your account service is still loading. Please try again.'};await window.repoAccount.signIn(${JSON.stringify(value.username)},${JSON.stringify(value.password)},${value.create});return {ok:true};}catch(error){return {ok:false,message:String(error.message||'Unable to sign in.').slice(0,240)};}})()`);
    if (!result?.ok) throw new Error(result?.message || 'Unable to sign in.');
    // Only wait out a pre-login check when one is actually in flight.
    await account.refreshAfterSignIn();
    if (contents !== activePortal() || account.state.status !== 'online') throw new Error('Your account could not be verified. Reconnect and try again.');
    await presentVerifiedLogin(contents);
    if (contents !== activePortal() || account.state.status !== 'online') throw new Error('Your session changed. Please sign in again.');
  } finally { signingIn = false; setPortalVisible(portalReady); broadcast(); }
  return state();
}
function gameConnection(window) {
  if (updateLocked()) return { status: 'updating', accountId: window.__accountId };
  const status = account?.state.status || 'offline';
  return { status: status === 'online' && account.identity !== window.__accountId ? 'account-changed' : status, accountId: status === 'online' && account.identity === window.__accountId ? window.__accountId : null };
}
async function saveBeforeClose(window) {
  if (window.__gameId === 'morogue' || immersiveGame(window.__gameId) || !gameContents(window)) return;
  if (window.__saving) return window.__saving;
  window.__saving = window.webContents.executeJavaScript(`(async()=>{
    if(!window.REPO_LAUNCHER_GAME?.beforeClose)throw Error('Your game is still starting. Please wait before closing.');
    await window.REPO_LAUNCHER_GAME.beforeClose();
    return true;
  })()`).finally(() => { window.__saving = null; });
  return window.__saving;
}
async function closeGame(window) {
  if (window.__closing) return window.__closing;
  window.__closing = (async () => { await saveBeforeClose(window); disposeGame(window); })().finally(() => { window.__closing = null; broadcast(); });
  broadcast(); return window.__closing;
}
function disposeGame(record) {
  if (!record || record.closed) return;
  record.stopPresence?.(); record.closed = true;
  const current = games.get(record.__gameId) === record;
  if (current) games.delete(record.__gameId);
  if (windowContents(mainWindow)) mainWindow.contentView.removeChildView(record.view);
  record.view.setVisible(false);
  if (!record.webContents.isDestroyed()) record.webContents.close();
  sharedSession?.flushStorageData();
  if (!current) return;
  messageOverlay = false; portalNavigation = false;
  if (!quitting && windowContents(mainWindow)) {
    if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
    setPortalVisible(portalReady); bounds();
    void navigate('library').catch(() => {});
    refreshAccount();
    if (!quitApproved) void checkAndApplyUpdates({ reschedule: true });
  }
  broadcast();
}
async function exitCurrentGame() {
  const record = currentGame();
  if (!record || record.closed) return;
  if (record.loading && record.cancelWhileLoading) { disposeGame(record); return; }
  if (record.__gameId === 'morogue') { await closeGame(record); return; }
  if (record.__exitPrompt) return record.__exitPrompt;
  record.__exitPrompt = (async () => {
    const name = activeGameInfo(record.__gameId).name;
    const result = await dialog.showMessageBox(mainWindow, { type: 'question', title: 'Leave ' + name + '?', message: 'Return to your library?', detail: record.__gameId === 'craftydd' ? 'Use Save & Quit to menu in Craftydd before leaving.' : record.__gameId === 'kure' ? 'Use Save Game in the KURE pause menu before leaving.' : record.__gameId === 'comp-run' ? 'Your unfinished run will end. Completed runs and settings stay on this device.' : record.__gameId === 'morogue' ? 'Your unfinished Mora Mode or Endless Night run will end. Completed online results remain on your account.' : 'Your progress will be saved before leaving ' + name + '.', buttons: ['Keep playing', 'Exit game'], defaultId: 0, cancelId: 0, noLink: true });
    if (!quitting && result.response === 1 && games.get(record.__gameId) === record) await closeGame(record);
  })().catch(error => { if (!quitting) dialog.showErrorBox('Unable to save and close', error.message); throw error; }).finally(() => { record.__exitPrompt = null; });
  return record.__exitPrompt;
}
// The portal can show the collection before the chat and room scripts finish.
// Wait for the whole workspace, including any retry of a failed script.
function openPortalWorkspace(contents, workspace, username = '') {
  const target = {messages:'window.repoMessaging', wibsworth:'window.repoWibsworth', reparty:'window.repoReparty'}[workspace];
  const argument = workspace === 'messages' ? JSON.stringify(username) : '';
  return contents.executeJavaScript(`(async()=>{
    const deadline=Date.now()+5000;
    const ready=()=>!window.repoCommunityPending && ${target}?.open;
    while(!ready() && Date.now()<deadline) await new Promise(r=>setTimeout(r,100));
    if(!ready()) throw Error('The workspace is still connecting. Please try again.');
    await ${target}.open(${argument});
    window.accountMenu?.close({route:false});
  })()`);
}
async function openReparty() {
  if(currentGame()?.loading)throw Error('Wait for your game to open.');
  const contents=activePortal();if(!contents||!windowContents(mainWindow))throw Error('The launcher is closing.');
  portalNavigation=false;messageOverlay=true;const game=currentGame();if(gameContents(game)){game.view.setVisible(true);mainWindow.contentView.addChildView(portal);}
  setPortalVisible(portalReady);bounds();broadcast();if(!portalReady)await loadPortal();if(contents!==activePortal())return;if(!hiddenTest)contents.focus();
  await openPortalWorkspace(contents, 'reparty');
}
async function openWibsworth() { return openMessages('', true); }
async function openMessages(username = '', wibsworth = false) {
  messageNotifications?.hide();
  if (!/^[a-zA-Z0-9_-]{3,16}$/.test(username)) username='';
  if (currentGame()?.loading) throw Error('Wait for your game to open before opening messages.');
  const contents = activePortal();
  if (!contents || !windowContents(mainWindow)) throw Error('The launcher is closing.');
  portalNavigation = false; messageOverlay = true;
  const game = currentGame();
  if (gameContents(game)) { game.view.setVisible(true); mainWindow.contentView.addChildView(portal); }
  setPortalVisible(portalReady); bounds(); broadcast();
  if (!portalReady) await loadPortal();
  if (contents !== activePortal()) return;
  if (!hiddenTest) contents.focus();
  await openPortalWorkspace(contents, wibsworth ? 'wibsworth' : 'messages', username);
}
async function gameCommand(event, action, value) {
  if (quitting || !windowContents(mainWindow)) throw new Error('The launcher is closing.');
  const found = [...games.entries()].find(([_id, window]) => { const contents = gameContents(window); return contents && contents === event.sender && event.senderFrame && event.senderFrame === contents.mainFrame; });
  if (!found || new URL(event.senderFrame.url).origin !== activeGameInfo(found[0]).origin) throw new Error('This action belongs to the game.');
  if (activeGameInfo(found[0]).delivery === 'hosted') throw new Error('This game uses its website account connection.');
  const window = found[1];
  if (action === 'connection') { await account.refresh(); return gameConnection(window); }
  if (action === 'comp-run-account' && found[0] === 'comp-run') return requestCompRunAccount({account,record:window,alive:()=>!!gameContents(window)&&!quitting&&!updateLocked(),portalOrigin:config.portalOrigin,value});
  if (action === 'session') {
    if (found[0] === 'comp-run') throw new Error('COMP-RUN does not use Repo Company account sessions.');
    const identity = await account.requireOnline();
    const session = await portalSession();
    if (!gameContents(window) || identity !== window.__accountId || session?.user?.id !== identity || session.access_token !== account.token) throw new Error('Your account changed. Return to the launcher and sign in again.');
    return { access_token: account.token, user: { id: identity } };
  }
  if (action === 'game') gameById(value);
  if (!['exit', 'account', 'game'].includes(action)) throw new Error('Unknown game action.');
  await closeGame(window); showWindow(mainWindow);
  if (action === 'account') await navigate('account');
  if (action === 'game') selectLibrary(value);
}
async function playWeb(id) {
  requireCurrentLauncher();
  const demo = demoById(id);
  const identity = await account.requireOnline();
  await reconcileEmbeddedDemo();
  requireCurrentLauncher();
  if (quitting || !windowContents(mainWindow) || !activePortal()) throw new Error('The launcher is closing.');
  if (account.state.status !== 'online' || account.identity !== identity) throw new Error('Your account changed. Sign in again before playing.');
  if (games.has(id)) { focusGame(games.get(id)); return; }
  if (embeddedDemo?.id === id) { showWindow(mainWindow); return; }
  if (games.size || embeddedDemo) throw new Error('Close your current game before starting another.');
  {
    const contents = activePortal(), record = { id, identity, contents, runtime: demo.runtime, revision: ++demoLaunchRevision, opening: true };
    embeddedDemo = record; broadcast();
    try {
      const start = demo.runtime === 'dragonbound' ? `
        if(!window.repoAccount?.db?.auth)throw Error('Your account is still loading. Please try again.');
        window.repoSupabaseClient=window.repoAccount.db;
        if(window.DragonboundStandaloneLauncher?.launcherBridgeVersion!==1)await new Promise((resolve,reject)=>{
          const script=document.createElement('script');script.src='/__repo-launcher/dragonbound-web.js';
          const timer=setTimeout(()=>{script.remove();reject(Error('Dragonbound could not connect. Please try again.'));},15000);
          script.onload=()=>{clearTimeout(timer);resolve();};script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error('Dragonbound could not connect. Please try again.'));};document.head.append(script);
        });
        verify();
        if(window.DragonboundStandaloneLauncher?.launcherBridgeVersion!==1||!window.DragonboundStandaloneLauncher?.open)throw Error('Dragonbound is unavailable. Please try again.');
        window.DragonboundStandaloneLauncher.open({accountId:${JSON.stringify(identity)}});`
        : `if(!window.repoLegacy?.open)throw Error('Your demo collection is still loading. Please try again.');await window.repoLegacy.close();verify();await window.repoLegacy.open(${JSON.stringify(id)});`;
      const opened = await contents.executeJavaScript(`(async()=>{
        window.__repoLauncherDemoTicket=${record.revision};
        const verify=()=>{if(window.__repoLauncherDemoTicket!==${record.revision}||window.repoAccount?.state?.user?.id!==${JSON.stringify(identity)})throw Error('Your account changed. Sign in again before playing.');};verify();
        dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
        window.demoLibrary?.close(false);
        ${start}
        ${demoVisibility(record)}
      })()`);
      record.opening = false;
      requireCurrentLauncher();
      if (!opened || embeddedDemo !== record || account.state.status !== 'online' || account.identity !== identity) throw new Error('The demo could not open. Check your account and try again.');
      discordPresence?.gameStarted(id); showWindow(mainWindow); broadcast();
    } catch (error) { closeEmbeddedDemo(record); throw error; }
    return;
  }
}
// A prepared check belongs to a single trusted Play click and portal document.
// Only a short-lived random handle goes back to the isolated preload.
let preparedPlay;
async function preparePlay(id) {
  const game = gameById(id);
  if (!game.installable && game.delivery !== 'hosted') throw Error('This game is coming to the desktop library.');
  const check = { id, portal: activePortal(), revision: portalLoadRevision };
  preparedPlay = check;
  const identity = await account.requireOnline(id === 'morogue' ? game.origin : undefined);
  if (preparedPlay !== check || account.identity !== identity) throw Error('Game launch superseded.');
  check.identity = identity;
  check.token = account.token;
  check.ticket = require('node:crypto').randomUUID();
  check.expires = Date.now() + 6000;
  const ticket = check.ticket;
  setTimeout(() => { if (preparedPlay?.ticket === ticket) preparedPlay = null; }, 6000).unref?.();
  return check.ticket;
}
async function consumePlay(id, ticket) {
  const check = preparedPlay;
  if (!check || !ticket || ticket !== check.ticket || check.id !== id) throw Error('Game launch expired. Try again.');
  preparedPlay = null;
  const latest = await portalSession();
  if (check.portal !== activePortal() || check.revision !== portalLoadRevision || Date.now() > check.expires ||
      !check.token || latest?.user?.id !== check.identity || latest.access_token !== check.token ||
      account.token !== check.token || account.identity !== check.identity) throw Error('Your account changed. Sign in again before playing.');
  return check.identity;
}
async function play(id, fromSettings = false, ticket = null) {
  requireCurrentLauncher();
  const game = fromSettings && id === craftydd.id ? craftydd : gameById(id);
  const hosted = game.delivery === 'hosted';
  if (!hosted && !game.installable) throw new Error('This game is coming to the desktop library.');
  await reconcileEmbeddedDemo();
  if (game === craftydd) {
    const identity = await account.requireOnline();
    if (!canPlayCraftydd() || identity !== account.identity) throw Error('Craftydd is unavailable for this account.');
    requireCurrentLauncher();
  }
  if (games.has(id)) { focusGame(games.get(id)); return; }
  if (games.size || embeddedDemo) throw new Error('Close your current game before starting another.');
  const identity = game === craftydd ? account.identity :
    ticket ? await consumePlay(id, ticket) : await account.requireOnline(id === 'morogue' ? game.origin : undefined);
  if (id === 'morogue') {
    await activePortal()?.executeJavaScript('(async()=>{if(window.repoCharacterSync)await window.repoCharacterSync.ready();})()');
    if ((await portalSession())?.user?.id !== identity) throw new Error('Your account changed. Sign in again before playing.');
  }
  // Reserve synchronously after the account check so a second click cannot create two runs.
  requireCurrentLauncher();
  if (games.has(id)) { focusGame(games.get(id)); return; }
  if (quitting || !mainWindow || mainWindow.isDestroyed()) throw new Error('The launcher is closing.');
  if (games.size || embeddedDemo) throw new Error('Close your current game before starting another.');
  if (account.state.status !== 'online' || account.identity !== identity) throw new Error('Your account changed. Sign in again before playing.');
  if (!hosted && !library.getInstalled(id)) throw new Error('Install this game before playing.');
  if (!hosted && (library.isBusy(id) || ['downloading', 'updating', 'verifying'].includes(library.snapshot()[id]?.status))) throw new Error('Wait for the installation to finish before playing.');
  const localBridge = hosted ? {} : { preload: path.join(desktopRoot, 'game-preload.cjs'), additionalArguments: ['--repo-account-id=' + identity, '--repo-game-id=' + id] };
  const gameView = new WebContentsView({
    webPreferences: { session: sharedSession, ...localBridge, contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, backgroundThrottling: false }
  });
  gameView.setBackgroundColor('#121713');
  const hasIntro = ['morogue', 'moratales', 'manager'].includes(id);
  const introLoops = hasIntro && !preferences?.snapshot().fastLaunch ? 1 : 0;
  const record = { view: gameView, webContents: gameView.webContents, __accountId: identity, __gameId: id, closed: false, loading: true, introLoops, introId: introLoops ? require('node:crypto').randomUUID() : null, introComplete: !introLoops, documentReady: false };
  record.cancelWhileLoading = hasIntro;
  if (hasIntro) record.webContents.setAudioMuted(true);
  games.set(id, record); mainWindow.contentView.addChildView(gameView); focusGame(record);
  let presenceStarted = false, presenceEnded = false;
  function startGamePresence() {
    const contents = gameContents(record);
    if (presenceStarted || presenceEnded || quitting || !contents || games.get(id) !== record) return;
    try { if (new URL(contents.getURL()).origin !== game.origin) return; } catch { return; }
    record.documentReady = true;
    if (!record.introComplete) return;
    contents.setAudioMuted(false);
    record.loading = false; record.view.setVisible(!messageOverlay && !updateLocked()); if (!hiddenTest && !messageOverlay && !updateLocked()) contents.focus();
    if (updateLocked()) contents.send('launcher:game-connection', gameConnection(record)); broadcast();
    presenceStarted = true; discordPresence?.gameStarted(id);
  }
  function stopGamePresence() {
    if (presenceEnded) return;
    presenceEnded = true;
    if (games.get(id) === record) discordPresence?.gameStopped(id);
  }
  record.stopPresence = stopGamePresence;
  record.finishIntro = () => { record.introComplete = true; if (record.documentReady) startGamePresence(); };
  secureContents(record.webContents, value => { try { return new URL(value).origin === game.origin; } catch { return false; } });
  record.webContents.on('will-navigate', (event, destination) => { if (isPortalUrl(destination)) { event.preventDefault(); void exitCurrentGame().catch(() => {}); } });
  // Large optional assets may keep loadURL pending after the game is usable.
  // Register this live game document as soon as its DOM is ready instead.
  record.webContents.on('dom-ready', startGamePresence);
  if (immersiveGame(id)) {
    record.webContents.on('enter-html-full-screen', () => { record.htmlFullscreen = true; bounds(); broadcast(); });
    record.webContents.on('leave-html-full-screen', () => { record.htmlFullscreen = false; bounds(); broadcast(); });
    record.webContents.on('before-input-event', (event, input) => {
      if (currentGame() !== record || messageOverlay || updateLocked() || input.type !== 'keyDown' || input.isAutoRepeat || record.htmlFullscreen) return;
      const fullscreen = mainWindow.isFullScreen();
      // Craftydd uses Escape to close inventory or pause. F11 toggles its window.
      if (input.key !== 'F11' && !(id === 'kure' && fullscreen && input.key === 'Escape')) return;
      event.preventDefault();
      mainWindow.setFullScreen(!fullscreen);
    });
  }
  record.webContents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => { if (isMainFrame && code !== -3) stopGamePresence(); });
  record.webContents.on('focus', () => { if (!record.closed && games.get(id) === record) discordPresence?.gameFocused(id); });
  record.webContents.on('render-process-gone', () => { disposeGame(record); if (!quitting) dialog.showErrorBox(game.name + ' closed unexpectedly', 'Your previously saved progress and completed online results remain. Reopen the game from your library.'); });
  record.webContents.on('destroyed', () => disposeGame(record));
  try { await record.webContents.loadURL(game.origin + '/'); startGamePresence(); }
  catch { const wasClosed = record.closed; disposeGame(record); if (!quitting && !wasClosed) throw new Error(game.name + (hosted ? ' could not connect. Try Play again when the game is online.' : ' could not open. Repair its installation and try again.')); }
}
async function command(event, action, value) {
  if (!trustedShell(event)) throw new Error('This action belongs to the launcher.');
  return executeCommand(action, value, true);
}
// This one-way choice has no renderer-supplied executable, link or arguments.
// The portal preload asks only after a trusted click on a Sprout control.
async function openSproutFromPortal(event, ...args) {
  const contents = activePortal();
  if (args.length || !contents || event.sender !== contents || !event.senderFrame ||
      event.senderFrame !== contents.mainFrame || !isPortalUrl(event.senderFrame.url) ||
      !isPortalVisible() || updateLocked() || account?.state.status !== 'online' ||
      !account.identity || fixtures || hiddenTest) return false;
  return openSprout();
}
async function portalCommand(event, action, value) {
  const contents = activePortal();
  if (!contents || event.sender !== contents || !event.senderFrame || event.senderFrame !== contents.mainFrame || !isPortalUrl(event.senderFrame.url)) throw new Error('This action belongs to the Repo Company website.');
  // The isolated portal preload has no public bridge. It accepts real clicks
  // on the website's own controls and exposes no paths, tokens or execution API.
  if (action === 'toolshed-riv' || action === 'toolshed-pigeon') {
    requireCurrentLauncher();
    return saveTool(action === 'toolshed-pigeon' ? 'pigeon' : 'riv', mainWindow, contents);
  }
  if (!['state', 'toolshed-storage', 'install', 'update', 'uninstall', 'cancel', 'play', 'prepare-play', 'play-craftydd', 'play-web', 'web-demo-closed', 'refresh', 'account-changed', 'navigate', 'launcher-update', 'launcher-reconnect', 'launcher-restart', 'automatic-game-updates', 'fast-launch', 'discord-presence', 'social-state', 'media-state', 'workspace-view', 'message-notification', 'notification-sound', 'activity-refresh', 'activity-add', 'activity-remove'].includes(action)) throw new Error('This desktop action is unavailable.');
  return executeCommand(action, value);
}
async function executeCommand(action, value, fromShell = false) {
  if (['navigate', 'messages', 'reparty', 'wibsworth', 'media-control', 'install', 'update', 'uninstall', 'automatic-game-updates', 'fast-launch', 'discord-presence', 'activity-add', 'activity-remove'].includes(action)) await account.requireOnline();
  if (!['state', 'window', 'launcher-update', 'launcher-reconnect', 'social-state', 'media-state', 'web-demo-closed'].includes(action)) requireCurrentLauncher();
  switch (action) {
    case 'state': return state();
    case 'toolshed-storage': {
      const volume=app.getPath('userData');
      const {bsize,blocks,bavail}=await fs.promises.statfs(volume);
      return {drive:volume.match(/^[A-Za-z]:/)?.[0]||'',free:bavail*bsize,total:blocks*bsize};
    }
    case 'workspace-view':
      if (!['wibs','wibsworth','reparty'].includes(value)) throw Error('Unknown workspace.');
      if (workspaceView !== value) { workspaceView = value; bounds(); }
      return;
    case 'activity-refresh': await externalActivity?.tick();return state();
    case 'activity-add': {
      if(typeof value!=='string'||!value.trim()||value.length>100||/[\u0000-\u001f]/.test(value))throw Error('Enter a game name first.');
      const identity=account.identity;
      const result=await dialog.showOpenDialog(mainWindow,{title:'Choose the game executable',properties:['openFile'],filters:[{name:'Game executable',extensions:['exe']}]});
      if(!result.canceled&&result.filePaths.length===1&&account.identity===identity&&account.state.status==='online')await externalActivity.register(result.filePaths[0],value);
      broadcast();return state();
    }
    case 'activity-remove': await externalActivity?.remove(value);broadcast();return state();
    case 'notification-sound': await notificationAudio?.play(value); return;
    case 'message-notification': taskbarAttention?.notify(value); await messageNotifications?.show(value); return;
    case 'message-anchor': messageNotifications?.setAnchor(value); return;
    case 'game-intro-complete': {
      const record = currentGame();
      if (record && !record.closed && record.introId && value === record.introId) record.finishIntro();
      return state();
    }
    case 'sign-in': return signIn(value);
    case 'navigate': await navigate(value, fromShell); return state();
    case 'exit-game': await exitCurrentGame(); return state();
    case 'messages': await openMessages(); return state();
    case 'reparty': await openReparty(); return state();
    case 'wibsworth': await openWibsworth(); return state();
    case 'media-control': {const message=mediaControls.control(value);activePortal()?.send('launcher:media-control',message);return state();}
    case 'media-state': {
      const previous = companionState, next = mediaControls.status(value);
      companionState = next;
      sunoPlayback?.update(next.reparty);
      // Playback clock samples belong to the player. Only control changes need
      // a complete state broadcast, and only opening/closing affects layout.
      if (mediaControls.sameControls(previous, next)) return;
      if (previous.reparty.open !== next.reparty.open) {
        if (!next.reparty.open && messageOverlay && !portalNavigation && currentGame() && !socialState.open) return focusGame(currentGame());
        bounds();
      }
      broadcast(); return;
    }
    case 'resume-game': if (currentGame()) focusGame(currentGame()); else { messageOverlay = false; broadcast(); } return state();
    case 'social-state':
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !['unread', 'callActive', 'incomingCall', 'open'].includes(key)) || !Object.hasOwn(value, 'unread') || !Object.hasOwn(value, 'callActive') || !Number.isInteger(value.unread) || value.unread < 0 || value.unread > 999 || typeof value.callActive !== 'boolean' || ['incomingCall', 'open'].some(key => Object.hasOwn(value, key) && typeof value[key] !== 'boolean')) throw TypeError('Invalid message status.');
      { const closed = socialState.open && value.open === false;
      const next = { unread: value.unread, callActive: value.callActive, incomingCall: value.incomingCall === true, open: value.open === true };
      if (Object.keys(next).every(key => next[key] === socialState[key])) return;
      socialState = next;
      if (closed && messageOverlay && !portalNavigation && currentGame() && !companionState.reparty.open) focusGame(currentGame());
      broadcast(); return; }
    case 'account-access':
      if (!fromShell || quitting || signingIn || !portalReady || !activePortal() || currentGame() || embeddedDemo)
        return { ok: false, error: 'Return to the login screen and try again.' };
      return account.requestAccess(value);
    case 'website': await shell.openExternal(config.portalOrigin); return;
    case 'account-changed': return reconcilePortalSession();
    case 'refresh': if (!portalReady) await loadPortal(); if (quitting) return; await Promise.allSettled([account.refresh(), checkAndApplyUpdates()]); return state();
    case 'launcher-update': if (requiredUpdate.state.phase === 'save-error') await requiredUpdate.install(); else await checkLauncherUpdates(); return state();
    case 'launcher-reconnect': scheduleLauncherReconnect(); return;
    case 'launcher-restart': requestLauncherRestart(); return;
    case 'fast-launch':
      if (typeof value !== 'boolean') throw new TypeError('Fast launch must be on or off.');
      await preferences.setFastLaunch(value);
      broadcast(); return state();
    case 'automatic-game-updates':
      if (typeof value !== 'boolean') throw new TypeError('Automatic game updates must be on or off.');
      await preferences.setAutomaticGameUpdates(value);
      broadcast();
      if (value && !quitting && !quitApproved) void checkAndApplyUpdates({ reschedule: true });
      return state();
    case 'discord-presence':
      if (typeof value !== 'boolean') throw new TypeError('Discord activity must be on or off.');
      await preferences.setDiscordPresence(value);
      discordPresence?.setEnabled(value); broadcast();
      return state();
    case 'window':
      if (value === 'minimize') mainWindow.minimize();
      else if (value === 'maximize') mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
      else if (value === 'close') mainWindow.close();
      else if (value === 'fullscreen' && currentGame() && !updateLocked()) {
        const entering = !mainWindow.isFullScreen();
        mainWindow.setFullScreen(entering);
        if (entering && immersiveGame(currentGame().__gameId)) focusGame(currentGame());
      }
      else throw new Error('Unknown window action.');
      return;
    case 'play-craftydd': return play(craftydd.id, true);
    case 'prepare-play': return preparePlay(value);
    case 'play': return typeof value === 'string' ? play(value) : play(value?.id, false, value?.ticket);
    case 'play-web': return playWeb(value);
    case 'web-demo-closed': demoById(value); if (embeddedDemo?.id === value) await reconcileEmbeddedDemo(); return;
    case 'cancel': gameById(value); return library.cancel(value);
    case 'install': case 'update': {
      const game = gameById(value);
      if (!game.installable) throw new Error('This game is not available to install yet.');
      if (games.has(value)) throw new Error('Close the game before changing its installation.');
      // Interactive library actions require the same verified account as the portal.
      return action === 'install' ? library.install(value) : library.update(value);
    }
    case 'uninstall': {
      const game = gameById(value);
      if (games.has(value)) throw new Error('Close the game before uninstalling it.');
      const answer = await dialog.showMessageBox(mainWindow, { type: 'question', title: 'Uninstall ' + game.name, message: 'Uninstall ' + game.name + '?', detail: 'Game files will be removed. Your account achievements, leaderboard results and local preferences will be kept.', buttons: ['Keep game', 'Uninstall'], defaultId: 0, cancelId: 0, noLink: true });
      if (answer.response === 1 && !quitting && windowContents(mainWindow)) {
        requireCurrentLauncher();
        if (games.has(value)) throw new Error('Close the game before uninstalling it.');
        await library.uninstall(value);
      }
      return;
    }
    default: throw new Error('Unknown launcher action.');
  }
}
async function launch() {
  preferences = await new Preferences(path.join(app.getPath('userData'), 'preferences.json')).init();
  if (quitting) return;
  // Development smoke tests must never publish fixture activity to a player's
  // real Discord client. Packaged games use only the confirmed application IDs.
  discordPresence = new DiscordPresence({ applications: fixtures || hiddenTest ? {} : config.discordApplications || {}, enabled: preferences.snapshot().discordPresence });
  discordPresence.on('change', broadcast);
  sharedSession = session.fromPartition('persist:repo-company');
  configureSessionPermissions(sharedSession);
  sharedSession.on('will-download', (event, item, contents) => {
    const record = [...games.entries()].find(([id, window]) => id !== 'morogue' && gameContents(window) === contents);
    // Permit existing save exports and COMP-RUN's exact verified offline ZIP.
    const game = record && activeGameInfo(record[0]);
    const offlineCopy = game?.id === 'comp-run' && item.getFilename() === 'COMP-RUN-Offline.zip';
    if (!game || !item.getURL().startsWith('blob:' + game.origin + '/') || !(offlineCopy || game.id !== 'comp-run' && /\.(json|velmora|moratales)$/i.test(item.getFilename()))) { event.preventDefault(); return; }
    item.setSaveDialogOptions({ title: offlineCopy ? 'Download COMP-RUN offline' : 'Export ' + game.name + ' save', defaultPath: path.join(app.getPath('downloads'), path.basename(item.getFilename())) });
  });
  sharedSession.webRequest.onBeforeRequest(handlePortalRequest);
  const network = (request, options = {}) => {
    const signal = AbortSignal.any([shutdown.signal, ...(options.signal ? [options.signal] : request?.signal ? [request.signal] : [])]);
    if (signal.aborted) return Promise.reject(new Error('The launcher connection has closed.'));
    return fixtures ? fixtures.fetch(request, { ...options, signal }) : sharedSession.fetch(request, { ...options, signal, bypassCustomProtocolHandlers: true });
  };
  library = new Library({ root: path.join(app.getPath('userData'), 'library'), catalog: { games: config.games.filter(game => game.installable) }, fetchImpl: network });
  await library.init(); if (quitting) return; library.on('change', broadcast);
  await sharedSession.protocol.handle('https', createHandler({ config: gameProtocolConfig(), library, desktopRoot, fetchNetwork: network }));
  await session.defaultSession.protocol.handle('repo-launcher', request => {
    const url = new URL(request.url);
    if (url.hostname !== 'app') return new Response('Not found', { status: 404 });
    return serveFile(request, path.join(desktopRoot, 'renderer'), url.pathname === '/' ? '/index.html' : url.pathname);
  });
  mainWindow = new BrowserWindow({
    width: 1480, height: 940, minWidth: 1100, minHeight: 720, frame: false, show: false,
    title: 'Repo Company', backgroundColor: '#101713', autoHideMenuBar: true,
    icon: path.join(desktopRoot, 'renderer/assets/app.ico'),
    webPreferences: { preload: path.join(desktopRoot, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true }
  });
  secureContents(mainWindow.webContents, value => value === 'repo-launcher://app/index.html');
  notificationAudio = new NotificationAudio({window:mainWindow,View:WebContentsView,root:desktopRoot});
  taskbarAttention = new TaskbarAttention({window:mainWindow,nativeImage,root:desktopRoot});
  messageNotifications = new MessageNotifications({window:mainWindow,View:WebContentsView,root:desktopRoot,eligible:()=>!quitting&&!!windowContents(mainWindow)&&!!currentGame()&&!currentGame().loading&&!messageOverlay&&!updateLocked()&&account?.state.status==='online'&&mainWindow.isVisible()&&!mainWindow.isMinimized(),open:async(username,channel)=>{await openMessages(channel?'':username);if(channel)await activePortal()?.executeJavaScript('window.repoCommunity?.openChannel('+JSON.stringify(channel)+')');}});
  ipcMain.on('launcher:notification-action',(event,action)=>messageNotifications?.action(event,action));
  portal = new WebContentsView({ webPreferences: { session: sharedSession, preload: path.join(desktopRoot, 'portal-preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, backgroundThrottling: false } });
  portalContents = portal.webContents; portalContentsId = portalContents.id;
  portalHtmlFullscreen = false;
  portalContents.on('enter-html-full-screen', () => { portalHtmlFullscreen = true; bounds(); });
  portalContents.on('leave-html-full-screen', () => { portalHtmlFullscreen = false; bounds(); });
  sunoPlayback = new SunoPlayback(portalContents, config.portalOrigin);
  mainWindow.contentView.addChildView(portal); portal.setVisible(false); bounds();
  secureContents(portalContents, isPortalUrl);
  portalContents.on('destroyed', () => { mediaPermissions?.reset(); if (embeddedDemo) discordPresence?.gameStopped(embeddedDemo.id); embeddedDemo = null; portalReady = false; portalViewVisible = false; lastPortalVisibility = null; portalLoading = false; portalLoadRevision++; portalContentsId = null; portalContents = null; });
  portalContents.on('did-start-navigation', (_event, _url, inPlace, isMainFrame) => { if (isMainFrame && !inPlace) { mediaPermissions?.reset(); closeEmbeddedDemo(); portalReady = false; account?.set({status:'checking',username:'',displayName:'',error:''}); setPortalVisible(false); broadcast(); } });
  portalContents.on('dom-ready', () => { if (!activePortal()) return; portalReady = true; portalError = ''; setPortalVisible(true); notifyPortalVisibility(true); refreshAccount(); broadcast(); });
  portalContents.on('did-finish-load', () => { void reconcilePortalSession().catch(() => {}); });
  portalContents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
    if (!activePortal() || !isMainFrame || code === -3) return;
    portalReady = false; portalError = 'Repo Company could not connect. Check your connection and try again.';
    setPortalVisible(false); view = 'library'; broadcast();
  });
  account = new Account({ config, getSession: portalSession, fetchImpl: network }); account.on('change', accountChanged);
  externalActivity=new ExternalActivity({account,origin:config.portalOrigin,fetchImpl:network,file:path.join(app.getPath('userData'),'registered-games.json'),onChange:broadcast,managedGame:()=>games.size>0||!!embeddedDemo,disabled:!!fixtures||hiddenTest});externalActivity.start();
  updater = new LauncherUpdater({ config: config.launcherUpdates, packaged: app.isPackaged, currentVersion: app.getVersion(), cacheDir: path.join(app.getPath('userData'), 'launcher-updates'), canRestart: () => !games.size && !embeddedDemo && !gameOperationsBusy() });
  updater.on('change', update => { requiredUpdate.observe(update); broadcast(); });
  ipcMain.handle('launcher:command', command);
  ipcMain.handle('launcher:portal', portalCommand);
  ipcMain.handle('launcher:open-sprout', openSproutFromPortal);
  ipcMain.handle('launcher:game', gameCommand);
  Menu.setApplicationMenu(null);
  mainWindow.on('resize', bounds);
  for (const change of ['maximize', 'unmaximize']) mainWindow.on(change, broadcast);
  mainWindow.on('focus', () => { if (currentGame() && !messageOverlay && !updateLocked()) { gameContents(currentGame())?.focus(); discordPresence?.gameFocused(currentGame().__gameId); } else if (embeddedDemo && !updateLocked()) discordPresence?.gameFocused(embeddedDemo.id); notifyPortalVisibility(); });
  watchWindowVisibility(mainWindow);
  mainWindow.on('enter-full-screen', () => { bounds(); broadcast(); });
  mainWindow.on('leave-full-screen', () => { bounds(); broadcast(); });
  mainWindow.once('ready-to-show', () => showWindow(mainWindow));
  mainWindow.on('close', handleMainWindowClose);
  mainWindow.on('closed', () => {
    mainWindow = null; quitting = true; embeddedDemo = null; portalReady = false; portalContentsId = null;
    clearInterval(backgroundMessageTimer);notificationAudio?.dispose();externalActivity?.dispose();
    taskbarAttention?.dispose();
    messageNotifications?.dispose();
    discordPresence?.dispose();
    mediaPermissions?.dispose();
    shutdown.abort(); clearInterval(timer); clearInterval(checkTimer); stopLauncherUpdateChecks(); clearTimeout(broadcastTimer); clearImmediate(restorePaint); restorePaint = null;
    for (const game of [...games.values()]) disposeGame(game);
    const contents = portalContents; portalContents = null; portal = null;
    if (contents && !contents.isDestroyed()) contents.close();
    app.quit();
  });
  await mainWindow.loadURL('repo-launcher://app/index.html');
  if (quitting || !windowContents(mainWindow)) return;
  // Renderer navigation may already have started during the shell's first load.
  // Do not replace its Account/Home request with the background collection load.
  if (!portalReady && !portalLoading) void loadPortal();
  void checkAndApplyUpdates();
  backgroundMessageTimer = setInterval(pollBackgroundMessages, 5000);
  timer = setInterval(refreshAccount, 15000);
  checkTimer = setInterval(() => { void checkAndApplyUpdates(); }, 10 * 60 * 1000);
  startLauncherUpdateChecks();
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => showWindow(mainWindow));
  app.whenReady().then(launch).catch(error => { if (!quitting) { dialog.showErrorBox('Repo Company could not open', error.message); app.exit(1); } });
  app.on('before-quit', event => {
    if (!quitApproved && mainWindow && (games.size || embeddedDemo || gameOperationsBusy())) { event.preventDefault(); mainWindow.close(); return; }
    quitting = true; portalReady = false; portalContentsId = null; externalActivity?.dispose(); discordPresence?.dispose(); mediaPermissions?.dispose(); shutdown.abort(); clearInterval(timer); clearInterval(checkTimer); stopLauncherUpdateChecks(); clearTimeout(broadcastTimer); clearInterval(backgroundMessageTimer);notificationAudio?.dispose();sharedSession?.flushStorageData();
  });
  app.on('will-quit', finishLauncherQuit);
  app.on('window-all-closed', () => app.quit());
}
