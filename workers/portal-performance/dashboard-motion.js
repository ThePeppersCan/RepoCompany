(() => {
  'use strict';
  const dashboard = document.getElementById('dashboard');
  const gallery = document.getElementById('gallery');
  const galleryImage = document.getElementById('gallery-image');
  const shots = [...document.querySelectorAll('[data-shot]')];
  const thumbnails = [...document.querySelectorAll('[data-gallery-shot]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const casePreview = document.getElementById('case-preview');
  const rotor = document.getElementById('disc-spin');
  const sound = window.dashboardAudio;
  const playButton = document.querySelector('[data-note="Play"]');
  const launchCurtain = document.createElement('div');
  launchCurtain.className = 'launch-curtain';
  launchCurtain.id = 'launch-curtain';
  launchCurtain.setAttribute('role', 'status');
  launchCurtain.setAttribute('aria-live', 'polite');
  launchCurtain.tabIndex = -1;
  document.body.append(launchCurtain);
  let launching = false, launchAt = 0, launchSpeed = 0;
  let webIntro = null, webIntroHost = null;
  const launchTimers = [];
  const canvas = document.getElementById('atmosphere');
  const ctx = canvas.getContext('2d');
  const galleryCanvas = document.createElement('canvas');
  galleryCanvas.className = 'gallery-particles';
  galleryCanvas.width = galleryCanvas.height = 1;
  galleryCanvas.setAttribute('aria-hidden', 'true');
  gallery.querySelector('.gallery-atmosphere').after(galleryCanvas);
  const galleryCtx = galleryCanvas.getContext('2d');
  let current = 0, opener = null, imageAnimation;

  const availableShots = () => shots.map((button, i) => button.disabled ? -1 : i).filter(i => i >= 0);
  function syncShotSelection(available = availableShots()) {
    if (!available.includes(current)) current = available[0] ?? -1;
    const count = document.getElementById('gallery-count');
    count.firstChild.textContent = String(available.indexOf(current) + 1).padStart(2, '0') + ' ';
    count.querySelector('span').textContent = '/ ' + String(available.length).padStart(2, '0');
    thumbnails.forEach((button, i) => button.setAttribute('aria-current', String(i === current)));
    shots.forEach((button, i) => button.classList.toggle('selected', i === current));
  }
  dashboard.addEventListener('shots-change', () => syncShotSelection());
  function showShot(index, direction = 1) {
    if (launching || dashboard.dataset.comingSoon === 'true') return;
    const available = availableShots();
    if(!available.length)return;
    const alreadyOpen = gallery.open;
    current = (index + shots.length) % shots.length;
    while(!available.includes(current))current=(current+direction+shots.length)%shots.length;
    const source = shots[current].querySelector('img');
    galleryImage.src = source.src;
    galleryImage.alt = source.alt;
    document.getElementById('gallery-caption').textContent = shots[current].querySelector('.caption').textContent;
    syncShotSelection(available);
    imageAnimation?.cancel();
    if (!reducedMotion.matches && alreadyOpen) {
      imageAnimation = galleryImage.animate([
        {opacity: .25, transform: `translateX(${direction * 9}px)`},
        {opacity: 1, transform: 'translateX(0)'}
      ], {duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)'});
    }
    if (!alreadyOpen) {
      sound?.effect('screenshot');
      sound?.gallery(true);
      opener = document.activeElement;
      setCaseActive(false);
      hovering = keyboardFocus = pinned = false;
      casePreview.setAttribute('aria-pressed', 'false');
      gallery.showModal();
      gallery.querySelector('.gallery-close').focus({preventScroll: true});
      updateLoop();
    }
  }
  shots.forEach((button, i) => button.addEventListener('click', () => {if(!button.disabled)showShot(i);}));
  shots[0].classList.add('selected');
  thumbnails.forEach((button, i) => button.addEventListener('click', () => {if(!button.disabled)showShot(i, i < current ? -1 : 1);}));
  document.getElementById('previous').onclick = () => showShot(current - 1, -1);
  document.getElementById('next').onclick = () => showShot(current + 1);
  gallery.addEventListener('close', () => {
    sound?.gallery(false);
    imageAnimation?.cancel();
    opener?.focus({preventScroll: true});
    updateLoop();
  });
  document.querySelectorAll('[data-close]').forEach(button => button.onclick = () => button.closest('dialog').close());

  addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || launching) return;
    if (event.target instanceof Element && (event.target.isContentEditable || event.target.matches('input,textarea,select'))) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    if (gallery.open) {
      showShot(current + direction, direction);
      event.preventDefault();
    } else if (!dashboard.classList.contains('home-mode') && !document.querySelector('dialog[open]')) {
      const available=shots.filter(button=>!button.disabled);
      if(!available.length)return;
      const i = available.indexOf(document.activeElement);
      const start = i < 0 && direction < 0 ? 0 : i;
      available[(start + direction + available.length) % available.length].focus({preventScroll: true});
      event.preventDefault();
    }
  });
  let touchStart = null;
  galleryImage.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') touchStart = {x: event.clientX, y: event.clientY};
  });
  galleryImage.addEventListener('pointerup', event => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) showShot(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    touchStart = null;
  });
  galleryImage.addEventListener('pointercancel', () => touchStart = null);

  // The printed layer rotates inside a perspective-mapped disc. Its silver ring and hub stay fixed.
  let hovering = false, keyboardFocus = false, pinned = false, active = false;
  let spinTimeout;
  let speed = 0, angle = 0, startedAt = 0, startingSpeed = 0, coast = null;
  function setCaseActive(next) {
    if (launching) return;
    // Hovering over an open case is a preview. Only a deliberate pin keeps
    // the motor running while the pointer rests there.
    clearTimeout(spinTimeout);
    if (next && !pinned) spinTimeout = setTimeout(() => setCaseActive(false), 5500);
    dashboard.classList.toggle('case-active', next);
    if (next === active) return;
    active = next;
    sound?.spin(next);
    if (reducedMotion.matches) return;
    const now = performance.now();
    if (next) {
      startedAt = now;
      startingSpeed = Math.max(0, speed);
      coast = null;
    } else if (Math.abs(speed) > .1) {
      let to, duration;
      if (speed < 80) {
        to = Math.round(angle / 360) * 360;
        duration = 1.4;
      } else {
        to = Math.ceil((angle + speed * .72) / 360) * 360;
        duration = Math.min(4.8, Math.max(1.6, 3 * (to - angle) / speed));
      }
      coast = {from: angle, to, duration, start: now};
    }
    updateLoop();
  }
  function syncCase() { setCaseActive(hovering || keyboardFocus || pinned); }
  casePreview.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') { hovering = true; syncCase(); }
  });
  casePreview.addEventListener('pointerleave', () => { hovering = false; syncCase(); });
  casePreview.addEventListener('focus', () => { keyboardFocus = casePreview.matches(':focus-visible'); syncCase(); });
  casePreview.addEventListener('blur', () => { keyboardFocus = false; pinned = false; casePreview.setAttribute('aria-pressed', 'false'); syncCase(); });
  casePreview.addEventListener('click', event => {
    if (event.pointerType === 'touch' || event.detail === 0) {
      pinned = !pinned;
      casePreview.setAttribute('aria-pressed', String(pinned));
      syncCase();
    }
  });

  // Paint a stable dust layer once per layout. Idle screens need no frame clock.
  let seed = 90129;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const particles = Array.from({length: 52}, () => ({
    x: random() * 1672, y: random() * 941, radius: .65 + random() * 1.5,
    phase: random() * Math.PI * 2,
    opacity: .12 + random() * .26, warm: random() > .37
  }));
  let lastTime = 0, frame = null, paintedLayout = '';
  function paintAtmosphere() {
    const inGallery = gallery.open, home = dashboard.classList.contains('home-mode');
    const drawing = inGallery ? galleryCtx : ctx;
    const surface = inGallery ? galleryCanvas : canvas;
    const mobileHome = home && innerWidth <= 700;
    const w = inGallery ? innerWidth : mobileHome ? 700 : 1672;
    const h = inGallery ? innerHeight : mobileHome ? 1420 : 941;
    const layout = [inGallery, home, w, h].join(':');
    if (!w || !h || layout === paintedLayout) return;
    paintedLayout = layout;
    // The particles are soft, so cap the backing store even on 4K displays.
    const scale = Math.min(.75, 1280 / Math.max(w,h));
    const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
    if (!inGallery && galleryCanvas.width !== 1) galleryCanvas.width = galleryCanvas.height = 1;
    if (surface.width !== width) surface.width = width;
    if (surface.height !== height) surface.height = height;
    const radiusScale = scale * (inGallery ? Math.max(.65, Math.min(w/1672, h/941)) : 1);
    drawing.clearRect(0, 0, width, height);
    for (const p of particles) {
      const y = p.y - 30;
      const x = p.x + Math.sin(p.phase) * 17;
      // Keep the physical case, copy and screenshot rail visually clean.
      const inCase = home ? x > 560 && x < 1600 && y > 235 && y < 850 : x > 636 && x < 1500 && y > 58 && y < 578;
      if (inGallery && x > 280 && x < 1390 && y > 100 && y < 840) continue;
      const fade = (.5 + .5 * Math.pow(Math.sin(p.phase), 2)) * (inGallery ? .8 : inCase ? .15 : y > 615 ? .5 : 1);
      const alpha = p.opacity * fade;
      const color = p.warm ? '237,224,179' : '184,219,204';
      const px=x*width/1672,py=y*height/941;
      const radius = p.radius * radiusScale;
      const glow = drawing.createRadialGradient(px, py, 0, px, py, radius * 4.5);
      glow.addColorStop(0, `rgba(${color},${alpha * .45})`); glow.addColorStop(1, `rgba(${color},0)`);
      drawing.fillStyle = glow; drawing.beginPath(); drawing.arc(px, py, radius * 4.5, 0, Math.PI * 2); drawing.fill();
      drawing.fillStyle = `rgba(${color},${alpha})`; drawing.beginPath(); drawing.arc(px, py, radius, 0, Math.PI * 2); drawing.fill();
    }
  }
  function tick(now) {
    frame = null;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, .05) : 0;
    lastTime = now;
    const spinning = active && !gallery.open && !dashboard.classList.contains('home-mode');
    const moving = launching || spinning || coast;
    if (launching) {
      const t = Math.min((now - launchAt) / 900, 1);
      speed = launchSpeed + (2520 - launchSpeed) * t * t * (3 - 2 * t);
      angle += speed * dt;
    } else if (spinning) {
      const t = Math.min((now - startedAt) / 5200, 1);
      const eased = t * t * (3 - 2 * t);
      speed = startingSpeed + (660 - startingSpeed) * eased + (1 - t) * 10;
      angle += speed * dt;
    } else if (coast) {
      const t = Math.min((now - coast.start) / (coast.duration * 1000), 1);
      angle = coast.from + (coast.to - coast.from) * (1 - Math.pow(1 - t, 3));
      speed = 3 * (coast.to - coast.from) / coast.duration * Math.pow(1 - t, 2);
      if (t === 1) { coast = null; speed = 0; angle %= 360; }
    }
    if (moving) {
      rotor.style.transform = `rotate(${angle % 360}deg)`;
      rotor.style.filter = Math.abs(speed) > 200 ? `blur(${Math.min((Math.abs(speed) - 200) / 1500, launching ? 1.15 : .38)}px)` : '';
      const value = speed.toFixed(1);
      if (rotor.dataset.speed !== value) rotor.dataset.speed = value;
    }
    if (launching ? !launchCurtain.classList.contains('visible') : spinning || coast) frame = requestAnimationFrame(tick);
  }
  function updateLoop() {
    const {repoAuth, repoPortalVisible} = document.documentElement.dataset;
    const visible = !document.hidden && !reducedMotion.matches && repoPortalVisible !== 'false' &&
      (!repoAuth || repoAuth === 'ready') && !document.querySelector('dialog[open]:not(#gallery)');
    if (visible) paintAtmosphere();
    const shouldRun = visible && !gallery.open && !dashboard.classList.contains('home-mode') &&
      (launching ? !launchCurtain.classList.contains('visible') : active || coast);
    if (shouldRun && frame === null) {
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    } else if (!shouldRun && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
  }
  const visibility = new MutationObserver(updateLoop);
  visibility.observe(document.documentElement, {attributes:true, attributeFilter:['data-repo-auth','data-repo-portal-visible']});
  visibility.observe(document.body, {subtree:true, attributes:true, attributeFilter:['open']});
  document.addEventListener('visibilitychange', updateLoop);
  addEventListener('pageshow', updateLoop);
  addEventListener('resize', updateLoop);
  dashboard.addEventListener('scene-change', updateLoop);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      paintedLayout = '';
      speed = angle = 0; coast = null; rotor.style.transform = 'rotate(0deg)'; rotor.style.filter = '';
      rotor.dataset.speed = '0'; ctx.clearRect(0, 0, canvas.width, canvas.height); galleryCtx.clearRect(0, 0, galleryCanvas.width, galleryCanvas.height);
    } else { startedAt = performance.now(); startingSpeed = 0; }
    updateLoop();
  });
  rotor.dataset.speed = '0';
  updateLoop();

  dashboard.addEventListener('scene-change', () => {
    if (dashboard.classList.contains('home-mode')) {
      hovering = keyboardFocus = pinned = false;
      setCaseActive(false);
      casePreview.setAttribute('aria-pressed', 'false');
    }
  });

  dashboard.addEventListener('account-opening', () => {
    hovering = keyboardFocus = pinned = false;
    setCaseActive(false);
    casePreview.setAttribute('aria-pressed', 'false');
  });
  dashboard.addEventListener('game-change', () => {
    hovering = keyboardFocus = pinned = false;
    setCaseActive(false);
    speed = angle = 0; coast = null;
    rotor.style.transform = 'rotate(0deg)'; rotor.style.filter = ''; rotor.dataset.speed = '0';
    casePreview.setAttribute('aria-pressed', 'false');
    current = 0;
    syncShotSelection();
  });

  let launchRevision = 0, restoreCraftydd = null;
  // Craftydd keeps its own top-level origin for sign-in, saves and fullscreen.
  // Keep the standard Repo loader painting until the navigation commits.
  function showCraftyddLoader(){
    launchCurtain.classList.add('craftydd-opening');
    if(!window.mountRepoGameLoader)return;
    try {
      if(!webIntroHost){
        webIntroHost=document.createElement('div');
        webIntroHost.className='game-intro';
        webIntro=window.mountRepoGameLoader(webIntroHost);
      }
      launchCurtain.append(webIntroHost);
      webIntro.setVariant('craftydd');
      webIntro.setIntro(null);
      webIntro.setActive(true);
    } catch {
      webIntroHost?.remove();
      webIntroHost=webIntro=null;
    }
  }

  // On 0.1.40/41 the isolated native click handler owns the whole launch
  // and stops propagation. Only mirror the existing account-gated control.
  // Never dispatch a click, navigate or invoke a second launch.
  let nativePending=null;
  function syncCraftyddOpening(){
    const html=document.documentElement.dataset;
    const button=dashboard.querySelector('.actions #launcher-play-craftydd');
    const pending=html.repoLauncher==='true' && html.repoCraftyddNative!=='true' &&
      html.repoPortalVisible!=='false' && dashboard.dataset.openGame==='craftydd' &&
      !dashboard.classList.contains('home-mode') && button?.disabled;
    if(nativePending && (!pending || button!==nativePending))resetLaunch();
    if(!pending || launching || nativePending)return;
    nativePending=button;
    launchGame(()=>{},true);
    if(!launching)nativePending=null;
  }
  const nativeWatch=new MutationObserver(syncCraftyddOpening);
  nativeWatch.observe(playButton.parentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled']});
  nativeWatch.observe(document.documentElement,{attributes:true,attributeFilter:['data-repo-portal-visible','data-repo-craftydd-native']});
  dashboard.addEventListener('game-change',syncCraftyddOpening);
  dashboard.addEventListener('scene-change',syncCraftyddOpening);

  function launchGame(ready,mirror=false) {
    if (launching || dashboard.classList.contains('home-mode') || dashboard.dataset.comingSoon === 'true' || (!playButton.dataset.gameUrl && !(typeof ready==='function' && dashboard.dataset.openGame==='craftydd'))) return;
    const revision = ++launchRevision;
    if (dashboard.dataset.openGame==='craftydd' && !ready) {
      const markup=playButton.innerHTML;
      restoreCraftydd=()=>{if(dashboard.dataset.openGame==='craftydd')playButton.innerHTML=markup;};
    }
    launching = true;
    launchAt = performance.now();
    launchSpeed = Math.max(80, speed);
    coast = null;
    dashboard.classList.add('case-active');
    dashboard.dataset.launching = 'true';
    dashboard.inert = true;
    dashboard.setAttribute('aria-busy', 'true');
    playButton.disabled = true;
    document.body.classList.add('is-launching');
    launchCurtain.innerHTML = '<span class="launch-announcement"></span>';
    launchCurtain.firstChild.textContent = `Launching ${playButton.dataset.gameName || 'Moratales'}`;
    launchCurtain.focus({preventScroll: true});
    const duration = reducedMotion.matches ? 0 : 420;
    sound?.launch(Math.max(0, duration - 120));

    const craftydd = dashboard.dataset.openGame === 'craftydd';
    if (craftydd) {
      if (!mirror && typeof ready !== 'function') playButton.textContent='Opening…';
      if (!ready || mirror) showCraftyddLoader();
    }
    launchCurtain.classList.add('visible');
    launchTimers.push(setTimeout(() => sound?.finish(), Math.max(0, duration - 300)));
    launchTimers.push(setTimeout(() => {
      // Commit a fully black frame before the native view takes over, including
      // when Windows has throttled the curtain's composited CSS transition.
      launchCurtain.style.transition = 'none'; launchCurtain.classList.add('visible');
      void launchCurtain.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!launching || revision !== launchRevision) return;
        if (typeof ready === 'function') { ready(); return; }
        const id = dashboard.dataset.openGame, url = playButton.dataset.gameUrl;
        if(craftydd) {
          if(id!=='craftydd' || !url || document.documentElement.dataset.repoLauncher==='true'){resetLaunch();return;}
          // If navigation is cancelled before commit, leave the case usable.
          launchTimers.push(setTimeout(()=>{if(launching&&launchRevision===revision)resetLaunch()},30000));
          try {location.assign(url);} catch {resetLaunch();}
          return;
        }
        // COMP-RUN includes its own original startup sequence.
        if(id==='comp-run'){
          if(document.documentElement.dataset.repoLauncher==='true'){resetLaunch();return;}
          if(window.repoWebGame?.open(id))resetLaunch();else location.assign(url);
          return;
        }
        if (!['morogue', 'moratales', 'manager'].includes(id) || !window.mountRepoGameLoader) { location.assign(url); return; }
        // Load the game now. Keep Exit and Full screen available while its
        // document loads, and never wait for a fixed number of logo loops.
        if (!window.repoWebGame?.open(id)) { location.assign(url); return; }
        resetLaunch();
        const panel = document.getElementById('repo-web-game');
        const game = panel?.querySelector('iframe');
        if (!game || !panel.open) return;
        if (!webIntroHost) {
          webIntroHost = document.createElement('div');
          webIntroHost.className = 'game-intro';
          webIntro = window.mountRepoGameLoader(webIntroHost);
        }
        panel.append(webIntroHost);
        webIntro.setVariant(id);
        const finish = () => {
          game.removeEventListener('load', finish);
          panel.removeEventListener('close', finish);
          clearTimeout(timeout);
          if (webIntroHost.parentNode !== panel || (panel.open && game !== panel.querySelector('iframe'))) return;
          webIntro.setActive(false);
          webIntroHost.remove();
        };
        const timeout = setTimeout(finish, 8000);
        game.addEventListener('load', finish);
        panel.addEventListener('close', finish);
        webIntro.setActive(true);
      }));
    }, duration));
    updateLoop();
  }
  // Back from the game must restore the scene, including when the browser keeps it in memory.
  function resetLaunch() {
    clearTimeout(spinTimeout);
    const previousNative=nativePending;nativePending=null;
    restoreCraftydd?.();restoreCraftydd=null;
    launchCurtain.classList.remove('craftydd-opening');
    ++launchRevision;
    webIntro?.setIntro(null);
    webIntro?.setActive(false);
    launchTimers.forEach(clearTimeout);
    launchTimers.length = 0;
    launching = active = hovering = keyboardFocus = pinned = false;
    speed = angle = 0; coast = null;
    delete dashboard.dataset.launching;
    dashboard.inert = false;
    dashboard.removeAttribute('aria-busy');
    dashboard.classList.remove('case-active');
    playButton.disabled = dashboard.dataset.comingSoon === 'true' || dashboard.dataset.launcherUpdateRequired === 'true';
    document.body.classList.remove('is-launching');
    launchCurtain.classList.remove('visible');
    launchCurtain.style.removeProperty('transition');
    launchCurtain.replaceChildren();
    rotor.style.transform = 'rotate(0deg)'; rotor.style.filter = ''; rotor.dataset.speed = '0';
    if (!previousNative || (previousNative.isConnected && !previousNative.disabled && !document.querySelector('dialog[open]')))
      (previousNative || playButton).focus({preventScroll:true});
    sound?.reset();
    updateLoop();
  }
  addEventListener('pageshow', event => { if (event.persisted && launching) resetLaunch(); });
  // Presentation only: the isolated desktop preload retains the trusted click,
  // game selection and native launch. This event cannot launch a native game.
  addEventListener('repo-launch-presentation', event => {
    const { id, ticket } = event.detail || {};
    if (launching || typeof ticket !== 'string' || !window.dashboardScenes?.ids.includes(id)) return;
    if (document.querySelector('dialog[open]') || dashboard.classList.contains('home-mode') || dashboard.dataset.openGame !== id) {
      history.replaceState({ scene: id }, '', window.repoRoutes?.href(id) || '#' + id);
      dispatchEvent(new PopStateEvent('popstate'));
    }
    launchGame(() => dispatchEvent(new CustomEvent('repo-launch-presentation-ready', { detail: { ticket } })));
  });
  addEventListener('repo-launch-presentation-reset', resetLaunch);
  document.documentElement.dataset.repoLaunchPresentation = '1';

  document.querySelectorAll('[data-note]').forEach(button => button.onclick = () => {
    if (launching) return;
    if (button.dataset.note === 'Play') { launchGame(); return; }
    if (button.dataset.note === 'Account' && window.accountMenu) { window.accountMenu.open(); return; }
    if (button.dataset.note === 'Collection') {
      if (document.getElementById('collection-scene')) dashboard.dispatchEvent(new Event('return-to-collection'));
      else location.href = 'repo-homepage-preview.html';
      return;
    }
    document.getElementById('note-title').textContent = button.dataset.note === 'Collection' ? 'Collection transition' : button.dataset.note;
    document.getElementById('note-copy').textContent = {
      Account: 'Account controls will connect to the existing site account.',
      Collection: 'This preview focuses on the approved open-case scene. The finished dashboard returns to your four-case collection here.'
    }[button.dataset.note];
    document.getElementById('note').showModal();
  });
})();
