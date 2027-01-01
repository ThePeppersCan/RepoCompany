(() => {
  'use strict';
  const bridge = window.repoLauncher;
  const $ = selector => document.querySelector(selector);
  const activeDownloads = new Set(['queued', 'downloading', 'updating', 'verifying']);
  let state = {}, reconnecting = false, connectionError = '', unsubscribe, leaving = false, openingMessages = false, toolbarError = '';
  let authenticating = false, authError = '', previousPhase = '';
  const entry = $('.website-fallback');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let verified = false;
  const glide = window.mountGlide({
    root: document, entry,
    request: (mode, body) => bridge.accountAccess(mode, body),
    onOpen() {
      clearPassword();
      if (authError) {
        authError = '';
        renderConnection();
      }
    }
  });
  function currentLogin(active, busy = false) {
    const mode = !active ? 'off' : verified ? 'success' : busy ? 'pending' : authError ? 'error' : 'ready';
    if (entry.dataset.currentState === mode) return;
    if (!active || busy || verified) glide.reset();
    entry.dataset.current = String(active);
    entry.dataset.currentState = mode;
    $('#sign-in-form').hidden = !active;
    $('.current-fields').inert = !active || busy || verified;
    $('#password-visibility').disabled = busy;
  }

  // Called only by the main process after final account verification. This
  // presentation promise cannot authenticate a user or reveal the portal.
  window.finishCurrentLogin = async () => {
    if (!authenticating || entry.hidden || entry.dataset.currentState !== 'pending') return false;
    verified = true;
    clearPassword();
    currentLogin(true, true);
    $('#connection-message').textContent = 'Signed in. Opening your library.';
    if (reduceMotion.matches || document.hidden) return false;
    const exit = entry.getAnimations().find(animation => animation.animationName === 'current-handoff');
    if (!exit) return false;
    try { await exit.finished; } catch { return false; }
    return !reduceMotion.matches && entry.dataset.currentState === 'success';
  };
  let countdownTimer = null, updateRetrying = false, noticeTimer = null;
  const readable = (error, fallback) => String(error?.message || fallback).replace(/^Error invoking remote method '[^']+': (?:\w*Error: )?/, '');
  function showCountdown(restartAt) {
    // The main process owns the deadline, even after a reload or minimisation.
    const remaining = Math.max(0, restartAt - Date.now());
    const left = Math.ceil(remaining / 1000);
    const seconds = left + 's';
    if ($('#update-percent').textContent !== seconds) $('#update-percent').textContent = seconds;
    const progress = $('#update-progress');
    progress.value = Math.min(1, remaining / 10000);
    progress.setAttribute('aria-valuetext', `Restarting in ${left} second${left === 1 ? '' : 's'}`);
  }

  function renderUpdate() {
    const gate = state.requiredUpdate;
    $('#update-panel').hidden = !gate?.locked;
    if (!gate?.locked) { clearInterval(countdownTimer); countdownTimer = null; return false; }
    currentLogin(false);
    const phase = gate.phase, update = state.launcherUpdate || {};
    const failed = phase === 'error' || phase === 'save-error';
    const ready = phase === 'countdown';
    $('#update-panel').dataset.failed = String(failed);
    $('#update-panel').dataset.step = phase;
    const version = gate.version || update.version;
    $('#update-version').textContent = version ? 'v' + version : '';
    $('.website-fallback').hidden = false;
    $('.website-fallback').dataset.phase = 'updating'; document.body.dataset.locked = 'true';
    $('.connection-card').setAttribute('aria-busy', String(!failed));
    for (const id of ['sign-in-form','connection-actions','connection-note']) $('#' + id).hidden = true;
    $('#shell-notice').hidden = true;
    $('#update-action').textContent = failed ? 'Update paused' : phase === 'checking' ? 'Checking' : ready || phase === 'restarting' ? 'Restarting' : 'Updating';
    const message = failed ? gate.error || 'We couldn’t verify the latest version. Check your connection and try again.' : ready ? 'The launcher will reopen automatically.' : phase === 'saving' ? 'Saving your game before restarting.' : phase === 'restarting' ? 'Installing the update. We’ll bring you straight back.' : phase === 'checking' ? 'Making sure you have the latest version.' : 'The launcher will restart automatically.';
    if ($('#update-message').textContent !== message) $('#update-message').textContent = message;
    const progress = $('#update-progress');
    $('.update-meter').hidden = failed;
    if (!ready) {
      progress.removeAttribute('aria-valuetext');
      if (['saving','restarting','verifying'].includes(phase)) progress.value = 1;
      else if (phase === 'downloading' && Number.isFinite(update.progress)) progress.value = Math.max(0, Math.min(1, update.progress));
      else progress.removeAttribute('value');
      $('#update-percent').textContent = phase === 'downloading' && Number.isFinite(update.progress) ? Math.floor(progress.value * 100) + '%' : phase === 'verifying' ? '100%' : '';
    }
    $('#update-stage').textContent = failed ? phase === 'save-error' ? 'Let’s finish saving' : 'Update required to continue' : ready ? 'Restarting in' : phase === 'checking' ? 'Checking for updates' : phase === 'downloading' ? 'Downloading' : phase === 'verifying' ? 'Verifying update' : phase === 'saving' ? 'Saving progress' : phase === 'restarting' ? 'Closing Repo Company' : '';
    $('#update-note').textContent = state.activeGame?.id === 'kure' ? 'Use Save Game in the KURE pause menu before the update.' : state.activeGame?.id === 'comp-run' ? 'This update ends your unfinished run. Completed runs and settings stay on this device.' : state.activeGame?.id === 'morogue' ? 'This update ends your current run. Completed achievements and scores are kept.' : state.activeGame ? 'Your game will save before the client closes.' : '';
    $('#update-retry').hidden = !failed; $('#update-retry').disabled = updateRetrying;
    if (ready) {
      showCountdown(gate.restartAt);
      countdownTimer ??= setInterval(() => { if (state.requiredUpdate?.phase === 'countdown') showCountdown(state.requiredUpdate.restartAt); }, 250);
    } else { clearInterval(countdownTimer); countdownTimer = null; }
    window.repoBrandMotion?.setIntro(null);
    window.repoBrandMotion?.setVariant('default');
    window.repoBrandMotion?.setActive(!failed);
    return true;
  }

  function downloads() {
    const entries = Object.values(state.library || {}).filter(item => activeDownloads.has(item.status));
    let text = '', percent = '';
    const share = value => Math.floor(Math.max(0, Math.min(1, value)) * 100) + '%';
    if (entries.length) {
      const names = new Map((state.catalog?.games || []).map(game => [game.id, game.name]));
      const item = entries[0];
      if (entries.length > 1) text = `${entries.length} games downloading`;
      else if (item.status === 'verifying') text = `Verifying ${names.get(item.id) || 'game files'}`;
      else {
        text = `${item.status === 'updating' ? 'Updating' : 'Downloading'} ${names.get(item.id) || 'game'}`;
        if (item.totalBytes > 0) percent = share(item.bytes / item.totalBytes);
      }
    } else if (state.launcherUpdate?.status === 'downloading') {
      const progress = state.launcherUpdate.progress;
      text = 'Updating Repo Company';
      if (Number.isFinite(progress)) percent = share(progress);
    } else if (state.launcherUpdate?.status === 'verifying') text = 'Verifying launcher update';
    else if (state.launcherUpdate?.status === 'ready') text = 'Launcher update ready';
    if ($('#download-status').hidden !== !text) $('#download-status').hidden = !text;
    if ($('#download-label').textContent !== text) $('#download-label').textContent = text;
    if ($('#download-percent').textContent !== percent) $('#download-percent').textContent = percent;
  }

  function renderConnection() {
    const fallback = $('.website-fallback');
    // The portal owns the surface. Repeated library or media updates need only
    // the title bar until the next login, update, reconnect or game launch.
    if (fallback.hidden && state.entryVisible === false && !state.requiredUpdate?.locked &&
        state.account?.status === 'online' && document.body.dataset.locked === 'false' &&
        fallback.dataset.gameLoading === 'false' && !state.activeGame?.loading &&
        !authenticating && !state.signingIn && !reconnecting) return;
    if (renderUpdate()) return;
    fallback.hidden = state.entryVisible === false;
    const busy = authenticating || !!state.signingIn;
    const account = state.account || { status: 'checking' };
    const gameLoading = state.activeGame?.loading;
    const introId = gameLoading ? state.activeGame.introId : null;
    const error = connectionError || state.portalError || (account.status === 'offline' ? account.error || 'Connect to the internet to continue.' : '');
    const showForm = state.portalReady && account.status === 'signed-out' && !error && !gameLoading;
    const phase = busy ? 'signing-in' : reconnecting || gameLoading ? 'loading' : error ? 'error' : showForm ? 'sign-in' : 'loading';
    fallback.dataset.phase = phase;
    fallback.dataset.gameLoading = String(!!gameLoading);
    window.repoBrandMotion?.setVariant(gameLoading ? state.activeGame.id : 'default');
    window.repoBrandMotion?.setIntro(introId, state.activeGame?.introLoops || 2, () => {
      bridge.completeGameIntro(introId).then(receive).catch(() => { connectionError = 'Your game could not open. Return to your library and try again.'; renderConnection(); });
    });
    // The client keeps retrying a lost connection by itself, so show it working.
    const retrying = phase === 'error' && (account.status === 'offline' || !!state.portalError);
    const current = !fallback.hidden && !gameLoading && !reconnecting && (showForm || busy);
    currentLogin(current, busy);
    window.repoBrandMotion?.setActive(state.entryVisible !== false && (current || retrying || ['loading', 'signing-in'].includes(phase)));
    document.body.dataset.locked = String(account.status !== 'online' || busy);
    $('.connection-card').setAttribute('aria-busy', String(['loading', 'signing-in'].includes(phase)));
    $('#connection-title').textContent = verified ? 'Welcome back' : busy ? 'Signing in' : gameLoading ? 'Opening ' + state.activeGame.name : reconnecting ? 'Reconnecting' : error ? 'Let’s reconnect' : showForm ? 'Log in' : 'Opening Repo Company';
    const message = verified ? 'Signed in. Opening your library.' : busy ? 'Signing in to your Repo Company account.' : gameLoading ? 'Getting your game ready.' : reconnecting ? 'Connecting to your collection.' : error || (showForm ? 'Sign in to your Repo Company account.' : 'Connecting to your collection.');
    if ($('#connection-message').textContent !== message) $('#connection-message').textContent = message;
    $('#sign-in-error').hidden = !authError;
    $('#sign-in-error').textContent = authError;
    $('#sign-in-submit').disabled = busy;
    $('#sign-in-mode').disabled = busy;
    $('#sign-in-reset').disabled = busy;
    $('#connection-actions').hidden = !error || busy;
    $('#connection-note').hidden = !error || busy;
    $('#reconnect').disabled = reconnecting;
    $('#reconnect').textContent = reconnecting ? 'Connecting…' : 'Reconnect';
    if (phase === 'sign-in' && previousPhase !== phase) requestAnimationFrame(() => {
      if (previousPhase === 'sign-in' && !glide.active() && !$('#sign-in-form').hidden &&
          (authError || !$('#sign-in-form').contains(document.activeElement))) {
        (authError && $('#sign-in-username').value ? $('#sign-in-password') : $('#sign-in-username')).focus();
      }
    });
    previousPhase = phase;
  }

  function receive(next) {
    if (state.activeGame?.id !== next?.activeGame?.id) toolbarError = '';
    state = next || {};
    if (state.account?.status === 'online') { $('#sign-in-password').value = ''; authError = ''; }
    if (!state.portalError) connectionError = '';
    downloads(); renderConnection(); renderGame(); renderWindow();
  }
  function renderWindow() {
    const button = $('#maximize'), label = state.maximized ? 'Restore' : 'Maximize';
    if (button.getAttribute('aria-label') === label) return;
    button.setAttribute('aria-label', label);
    button.querySelector('path').setAttribute('d', state.maximized ? 'M5 7.5h7.5V15H5ZM7.5 7.5V5H15v7.5h-2.5' : 'M5 5h10v10H5Z');
  }
  let lastGameControls;
  function renderGame() {
    const game = state.activeGame;
    const titlebar = $('.titlebar'), toolbar = $('#game-toolbar');
    const hideTitle = ['kure','craftydd'].includes(game?.id) && !!state.gameVisible && !!state.fullscreen;
    const hideToolbar = !game || !!state.requiredUpdate?.locked;
    if (titlebar.hidden !== hideTitle) titlebar.hidden = hideTitle;
    if (toolbar.hidden !== hideToolbar) toolbar.hidden = hideToolbar;
    // Game, download and room state share the same snapshots. Avoid writing
    // the toolbar and making its notification anchor measure layout again.
    if (hideTitle || hideToolbar) { lastGameControls = null; return; }
    const controls = [game.id, game.name, game.loading, game.closing, leaving, openingMessages, toolbarError,
      state.messageOverlay, state.social?.incomingCall, state.social?.callActive, state.social?.unread, state.fullscreen];
    if (lastGameControls && controls.every((value, i) => value === lastGameControls[i])) return;
    lastGameControls = controls;
    $('#game-title').textContent = toolbarError || game.name + (game.loading ? ' · Opening…' : '');
    $('#game-title').title = toolbarError || game.name;
    $('#game-title').classList.toggle('is-notice', !!toolbarError);
    $('#back-to-game').hidden = !state.messageOverlay;
    $('#exit-game').disabled = leaving || game.closing;
    $('#exit-game').textContent = game.closing ? 'Saving…' : leaving ? 'Leaving…' : 'Exit game';
    $('#game-messages').disabled = openingMessages || game.loading;
    $('#game-messages-label').textContent = state.social?.incomingCall ? 'Incoming call' : state.social?.callActive ? 'Call active' : 'Messages';
    $('#game-messages').classList.toggle('incoming-call', !!state.social?.incomingCall);
    $('#message-count').hidden = !state.social?.unread;
    $('#message-count').textContent = state.social?.unread > 99 ? '99+' : String(state.social?.unread || '');
    $('#game-fullscreen').setAttribute('aria-label', state.fullscreen ? 'Leave fullscreen' : 'Enter fullscreen');
    $('#game-fullscreen').setAttribute('aria-pressed', String(!!state.fullscreen));
  }
  function notice(error) {
    const message = readable(error, 'Please try again.');
    clearTimeout(noticeTimer);
    if (state.activeGame) { toolbarError = message; renderGame(); }
    else { $('#shell-notice span').textContent = $('#shell-notice').title = message; $('#shell-notice').hidden = false; }
    noticeTimer = setTimeout(() => { toolbarError = ''; $('#shell-notice').hidden = true; renderGame(); }, 8000);
  }
  window.addEventListener('repo-launcher-notice', event => notice(event.detail));
  $('#exit-game').addEventListener('click', async () => {
    if (!bridge || leaving) return;
    leaving = true; toolbarError = ''; $('#shell-notice').hidden = true; renderGame();
    try { receive(await bridge.exitGame()); } catch (error) { notice(error); }
    finally { leaving = false; renderGame(); }
  });
  $('#game-messages').addEventListener('click', async () => {
    if (!bridge || openingMessages) return;
    openingMessages = true; toolbarError = ''; $('#shell-notice').hidden = true; renderGame();
    try { receive(await bridge.openMessages()); } catch (error) { notice(error); }
    finally { openingMessages = false; renderGame(); }
  });
  $('#back-to-game').addEventListener('click', async () => {
    if (!bridge) return;
    toolbarError = '';
    $('#shell-notice').hidden = true;
    try { receive(await bridge.resumeGame()); } catch (error) { notice(error); }
  });

  document.querySelectorAll('[data-window]').forEach(button => {
    button.addEventListener('click', () => {
      if (!bridge) return;
      void bridge.windowControl(button.dataset.window).catch(notice);
    });
  });
  $('#reconnect').addEventListener('click', async () => {
    if (!bridge || reconnecting) return;
    reconnecting = true; renderConnection();
    try { await bridge.refresh(); receive(await bridge.getState()); }
    catch { connectionError = 'Repo Company could not connect. Check your connection and try again.'; }
    finally { reconnecting = false; renderConnection(); }
  });
  $('#open-website').addEventListener('click', () => {
    if (bridge) void bridge.openWebsite().catch(() => {});
  });
  $('#update-retry').addEventListener('click', async () => {
    if (!bridge || updateRetrying) return;
    updateRetrying = true; renderUpdate();
    try { await bridge.checkLauncherUpdates(); receive(await bridge.getState()); }
    catch { /* The native update state owns the error and keeps the client locked. */ }
    finally { updateRetrying = false; renderConnection(); }
  });
  $('#sign-in-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!bridge || glide.active() || authenticating || state.signingIn || entry.dataset.phase !== 'sign-in') return;
    authenticating = true; verified = false; authError = '';
    try {
      const pending = bridge.signIn($('#sign-in-username').value.trim(), $('#sign-in-password').value);
      clearPassword();
      renderConnection();
      receive(await pending);
    }
    catch (error) { authError = readable(error, 'Unable to sign in. Please try again.'); }
    finally { authenticating = false; verified = false; clearPassword(); renderConnection(); }
  });
  function clearPassword() {
    const input = $('#sign-in-password');
    input.value = '';
    input.type = 'password';
    $('#password-visibility').setAttribute('aria-label', 'Show password');
    $('#password-visibility').setAttribute('aria-pressed', 'false');
  }
  $('#password-visibility').addEventListener('click', () => {
    const input = $('#sign-in-password'), visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    $('#password-visibility').setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    $('#password-visibility').setAttribute('aria-pressed', String(visible));
  });

  if (bridge) {
    let received = false;
    unsubscribe = bridge.onState(next => { received = true; receive(next); });
    bridge.getState().then(initial => { if (!received) receive(initial); }).catch(() => {
      if (received) return;
      connectionError = 'Repo Company could not open. Please try reconnecting.'; renderConnection();
    });
  } else {
    connectionError = 'Open the Windows launcher to connect to Repo Company.';
    $('#reconnect').hidden = true; $('#open-website').hidden = true;
    renderConnection();
  }
  window.addEventListener('pagehide', () => { glide.reset(); unsubscribe?.(); clearInterval(countdownTimer); window.repoBrandMotion?.setActive(false); }, { once: true });
})();

{const mail=document.querySelector('#game-messages');let last=0;const anchor=()=>{const right=Math.round(mail.getBoundingClientRect().right);if(right&&right!==last){last=right;window.repoLauncher.messageAnchor(right).catch(()=>{});}};new ResizeObserver(anchor).observe(document.querySelector('.titlebar'));new MutationObserver(anchor).observe(document.querySelector('#game-toolbar'),{attributes:true,subtree:true});}
