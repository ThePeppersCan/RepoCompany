// repo-routes.js
(() => {
  'use strict';
  const paths = {collection: '/', craftydd: '/Craftydd', wibs: '/Wibs', wibsworth: '/Wibsworth', reparty: '/Reparty', account: '/Account', moratales: '/Moratales', manager: '/VelmoraManager', morogue: '/Morogue', kure: '/KURE', 'velmora-tales': '/VelmoraTales', 'comp-run': '/CompRun', 'comp-9': '/Comp9'};
  const tabs = ['profile', 'friends', 'achievements', 'toolshed', 'settings'];
  const overlay = name => name === 'wibs' || name === 'wibsworth' || name === 'reparty';
  const companion = () => document.documentElement.dataset.repoCompanion === 'true';
  const companionRoute = route => /^(wibs|wibsworth|reparty)$/.test(route)||/^account(?:\/|$)/.test(route)?route:'wibs';
  const native = () => document.documentElement.dataset.repoLauncher === 'true';
  const titleCase = value => value.charAt(0).toUpperCase() + value.slice(1);
  function href(route) {
    if (companion()) return '/app/#'+companionRoute(route);
    if (native()) return '#' + route;
    const [name, tab, item] = route.split('/');
    if (name === 'account') {
      const section = tab === 'progress' ? 'achievements' : tabs.includes(tab) ? tab : 'profile';
      return paths.account + (section === 'profile' && !item ? '' : '/' + titleCase(section)) +
        (item ? '/' + (section === 'achievements' && paths[item] ? paths[item].slice(1) : encodeURIComponent(item)) : '');
    }
    return paths[name] || paths.collection;
  }
  function read() {
    const hash = location.hash.slice(1).replace(/^account[/](?:inventory|shop)(?:[/].*)?$/i, 'account/profile');
    if(companion())return companionRoute(hash);
    if (/^(collection|craftydd|moratales|manager|morogue|kure|velmora-tales|comp-run|comp-9|wibs|wibsworth|reparty)$/.test(hash) || /^account(?:\/(?:profile|friends|achievements|progress|toolshed|settings)(?:\/[a-zA-Z0-9_-]+)?)?$/.test(hash)) return hash;
    const parts = location.pathname.replace(/\/$/, '').split('/').slice(1);
    const name = Object.keys(paths).find(key => paths[key] === '/' + parts[0]);
    if (name === 'account') {
      const tab = (parts[1] || 'profile').toLowerCase();
      const item = parts[2] || '';
      if (!tabs.includes(tab)) return 'account/profile';
      return 'account/' + tab + (item ? '/' + (tab === 'achievements' ? Object.keys(paths).find(key => paths[key] === '/' + item) || item.toLowerCase() : item) : '');
    }
    return name || 'collection';
  }
  function normalize() {
    if (native()||companion()) return;
    const route = read(), url = new URL(location.href);
    // Only migrate known app links. Leave unrelated fragments and public pages alone.
    if (!url.hash && route === 'collection') return;
    if (url.hash && route === 'collection' && url.hash !== '#collection') return;
    url.pathname = href(route); url.hash = '';
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  let active = '', background = null, applying = false, started = false, restore;
  let requested = read();

  function entry() {
    const url = new URL(location.href);
    if (overlay(read())) { url.pathname = companion()?'/app/':'/'; url.hash = companion()?'wibs':''; url.searchParams.delete('room'); }
    return {url: url.pathname + url.search + url.hash, state: history.state, title: document.title};
  }
  function enter(name) {
    if (native() || applying || !overlay(name)) return;
    normalize();
    if (!active) background = entry();
    active = name; requested = '';
    // These are the existing overlay views, not a document navigation. Keep
    // history state intact so account/game navigation still owns its entries.
    const url = new URL(location.href); url.pathname = companion()?'/app/':paths[name]; url.hash = companion()?name:'';
    if (name !== 'reparty') url.searchParams.delete('room');
    history.replaceState(history.state, '', url);
    document.title = (name === 'wibs' ? 'Wibs' : name === 'wibsworth' ? 'Wibsworth' : 'Reparty') + ' — Repo Company';
  }
  function leave(name) {
    if (native() || applying || active !== name) return;
    active = ''; requested = '';
    const previous = background; background = null;
    if (previous) {
      history.replaceState(previous.state, '', previous.url);
      document.title = previous.title;
    }
  }
  function openRequested() {
    if (!started || !requested || native() || !window.repoAccount?.state.user || document.documentElement.dataset.repoAuth !== 'ready') return;
    if (overlay(requested) && window.repoCommunityPending) return;
    const name = requested; requested = '';
    if (name === 'wibsworth') window.repoWibsworth?.open();
    else if (name === 'wibs') window.repoMessaging?.open();
    else if (name === 'reparty') window.repoReparty?.open(new URL(location.href).searchParams.get('room') || '');
    else restore?.(name);
  }
  function start() {
    if (started) return; started = true;
    normalize();
    addEventListener('repo-account-state', () => queueMicrotask(() => {
      if (!window.repoAccount?.state.user) requested = read();
      openRequested();
    }));
    new MutationObserver(openRequested).observe(document.documentElement, {attributes: true, attributeFilter: ['data-repo-auth']});
    openRequested();
  }
  // Returning through existing browser history must not leave an unrelated
  // overlay covering the destination, or let game history close a routed view.
  addEventListener('popstate', event => {
    if (native()) return;
    normalize(); requested = read();
    applying = true;
    try { window.repoMessaging?.close(); window.repoReparty?.close(); }
    finally { applying = false; active = ''; background = null; }
    if (overlay(requested) || document.documentElement.dataset.repoAuth !== 'ready') { event.stopImmediatePropagation(); openRequested(); }
    else requested = '';
  }, true);
  // Capture this before changing routes or opening a panel. Section-to-section
  // switches should not replay the homepage's brand introduction.
  const shouldPlayIntro = () => read() === 'collection' && !document.querySelector('dialog[open]') && !window.repoWebGame?.active;
  window.repoRoutes = Object.freeze({href, read, enter, leave, start, shouldPlayIntro, register(callback) { restore = callback; }});
})();

;
// dashboard-audio.js
(() => {
  'use strict';
  // The supplied recordings are copied locally; no third-party audio service is used.
  const files = {
    music: 'audio/ambient-music.mp3',
    hover: 'audio/case-hover-v2.mp3',
    open: 'audio/case-open-v2.mp3',
    screenshot: 'audio/screenshot-open.mp3',
    wibsworthComplete: '/audio/wibsworth-answer-complete.mp3',
    spin: 'audio/disc-spin-balanced.wav'
  };
  const themeMusic = {
    christmas: '/rc041-d711038549016d49-shelf-winter-ambience.mp3',
    newyear: '/rc041-65e051930f723170-shelf-newyear.mp3'
  };
  // The very quiet spin recording has a derived PCM copy with 15.88x gain and a safe .85 peak.
  const levels = {music: .085, hover: .38, open: .30, screenshot: .26, spin: .06, wibsworthComplete: .4};
  const mix={music:1,effects:1,disc:1};
  try{const saved=JSON.parse(localStorage.getItem('repo-dashboard-mix')||'{}');for(const key of Object.keys(mix))if(Number.isFinite(saved[key]))mix[key]=Math.max(0,Math.min(1,saved[key]));}catch(_){}
  const tracks = Object.fromEntries(Object.entries(files).map(([name, path]) => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.src = path;
    audio.loop = name === 'music' || name === 'spin';
    audio.volume = 0;
    audio.dataset.sound = name;
    return [name, audio];
  }));
  const toggle = document.querySelector('[data-audio]');
  const fades = new Map(), lastEffect = new Map();
  let muted = false, unlocked = false, spinning = false, launching = false, ducked = false, suspended = false;
  let messagesOpen = !!window.repoMessaging?.getState().open;
  try { muted = localStorage.getItem('repo-dashboard-muted') === 'true'; } catch (_) {}

  function play(audio) {
    try { audio.play()?.catch(() => {}); } catch (_) { /* A blocked or missing sound must not block navigation. */ }
  }
  function fade(audio, target, duration = 300, pauseAtEnd = false) {
    cancelAnimationFrame(fades.get(audio));
    const from = audio.volume, start = performance.now();
    if (duration === 0 || from === target) {
      audio.volume = target;
      if (pauseAtEnd) audio.pause();
      fades.delete(audio);
      return;
    }
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * t * t * (3 - 2 * t)));
      if (t < 1) fades.set(audio, requestAnimationFrame(step));
      else { fades.delete(audio); if (pauseAtEnd) audio.pause(); }
    };
    fades.set(audio, requestAnimationFrame(step));
  }
  // Native game views cover a still-running portal, so document.hidden alone
  // cannot stop collection audio. The preload publishes actual portal visibility.
  function available() { return unlocked && !muted && !document.hidden && document.documentElement.dataset.repoPortalVisible !== 'false' && !suspended; }
  function completionAvailable() { return unlocked && !muted && mix.effects > 0; }
  function sync() {
    toggle.setAttribute('aria-pressed', String(muted));
    toggle.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    toggle.title = muted ? 'Sound off' : unlocked ? 'Sound on' : 'Sound starts when you interact';
    toggle.querySelector('.sound-waves').style.opacity = muted ? 0 : 1;
    toggle.dataset.audioState = muted ? 'muted' : unlocked ? 'on' : 'waiting';
    // Completion is a notification: backgrounding the app must not silence it.
    fade(tracks.wibsworthComplete, completionAvailable() ? levels.wibsworthComplete * mix.effects : 0, 0, !completionAvailable());
    if (!available()) {
      Object.entries(tracks).forEach(([name,audio]) => { if(name !== 'wibsworthComplete') fade(audio, 0, 0, true); });
      return;
    }
    // Wibs pauses only collection music; call audio and the saved sound preference stay independent.
    if (messagesOpen || window.repoMedia?.getState().reparty.active) fade(tracks.music, 0, 0, true);
    if (launching) return;
    if (!messagesOpen && !window.repoMedia?.getState().reparty.active) {
      play(tracks.music);
      fade(tracks.music, levels.music * mix.music * (ducked ? .42 : 1), 550);
    }
    if (spinning) {
      play(tracks.spin);
      fade(tracks.spin, levels.spin * mix.disc, 350);
    } else fade(tracks.spin, 0, 500, true);
  }
  // Keep one looping element, so the normal volume, mute, game launch and
  // Reparty pause rules also apply to the seasonal recording.
  let musicChange;
  function selectMusic(source) {
    clearTimeout(musicChange);
    const music = tracks.music;
    if (music.getAttribute('src') === source) {
      sync();
      return;
    }
    function swap() {
      fade(music, 0, 0, true);
      music.src = source;
      sync();
    }
    if (music.paused || !music.volume || !available()) return swap();
    fade(music, 0, 120);
    musicChange = setTimeout(swap, 125);
  }
  function syncTheme() {
    selectMusic(themeMusic[window.repoWinter?.theme] || files.music);
  }
  addEventListener('repo-winter-change', syncTheme);
  tracks.music.addEventListener('error', () => {
    if (tracks.music.error && tracks.music.getAttribute('src') !== files.music) selectMusic(files.music);
  });
  function unlock(event) {
    if (!event.isTrusted || unlocked || event.target.closest?.('[data-audio]')) return;
    // Browsers require a click/key before sound. Hover alone deliberately stays silent.
    unlocked = true;
    sync();
  }
  addEventListener('pointerdown', unlock, {capture: true});
  addEventListener('keydown', event => {
    if (!event.metaKey && !event.ctrlKey && !event.altKey && event.key !== 'Escape') unlock(event);
  }, {capture: true});
  toggle.addEventListener('click', () => {
    unlocked = true;
    muted = !muted;
    try { localStorage.setItem('repo-dashboard-muted', String(muted)); } catch (_) {}
    sync();
  });

  window.dashboardAudio = Object.freeze({
    effect(name) {
      if (!['hover', 'open', 'screenshot', 'wibsworthComplete'].includes(name)) return;
      if (name === 'wibsworthComplete' ? !completionAvailable() : !available() || launching) return;
      const now = performance.now();
      if (name !== 'wibsworthComplete' && now - (lastEffect.get(name) ?? -Infinity) < (name === 'hover' ? 150 : 100)) return;
      lastEffect.set(name, now);
      const audio = tracks[name];
      audio.currentTime = 0;
      audio.volume = levels[name] * mix.effects;
      play(audio);
    },
    spin(value) {
      if (launching || spinning === value) return;
      spinning = value;
      if (spinning && tracks.spin.paused) tracks.spin.currentTime = 0;
      sync();
    },
    gallery(value) { ducked = value; sync(); },
    launch(duration) {
      launching = true;
      if (!available()) return;
      play(tracks.spin);
      fade(tracks.spin, .085 * mix.disc, 450);
      fade(tracks.music, 0, duration, true);
      ['hover', 'open', 'screenshot'].forEach(name => fade(tracks[name], 0, 180, true));
    },
    finish() { Object.entries(tracks).forEach(([name,audio]) => { if(name !== 'wibsworthComplete') fade(audio, 0, 280, true); }); },
    reset() { launching = spinning = ducked = false; sync(); },
    suspend(value) { suspended=!!value; sync(); },
    preferences() { return {...mix,muted}; },
    setMix(key,value) {
      if(!Object.hasOwn(mix,key)||!Number.isFinite(value))return;
      mix[key]=Math.max(0,Math.min(1,value));
      try{localStorage.setItem('repo-dashboard-mix',JSON.stringify(mix));}catch(_){}
      sync();
    }
  });
  // Playback clocks and voice updates don't affect the collection mix.
  let roomActive = !!window.repoMedia?.getState().reparty.active;
  addEventListener('repo-media-state', event => {
    const next = !!event.detail?.reparty?.active;
    if (next === roomActive) return;
    roomActive = next;
    sync();
  });
  addEventListener('repo-launcher-portal-visibility',sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('repo-messaging-state', event => {
    if (typeof event.detail?.open !== 'boolean' || event.detail.open === messagesOpen) return;
    messagesOpen = event.detail.open;
    sync();
  });
  addEventListener('pagehide', () => Object.values(tracks).forEach(audio => fade(audio, 0, 0, true)));
  addEventListener('pageshow', event => { if (event.persisted) window.dashboardAudio.reset(); });
  syncTheme();
})();

;
// repo-game-loader.js
window.mountRepoGameLoader=function(host){const root=host.attachShadow({mode:"open"});root.innerHTML="<style>.brand-motion,.rc-identity{position:relative;isolation:isolate}\n:is(.brand-motion,.rc-identity)::before,.rc-glass-clip{\n  content:\"\";position:absolute;inset:0;display:block;width:100%;height:100%;\n  pointer-events:none;object-fit:contain\n}\n.rc-glass-source{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}\n:is(.brand-motion,.rc-identity)::before{background:transparent url(\"/rc041-studio-c607f5fb2d867cca-rc-glass.webp\") center/contain no-repeat}\n.rc-glass-clip{opacity:0;background:transparent;border:0}\n.rc-playing::before{opacity:0}\n.rc-playing>.rc-glass-clip{opacity:1}\n@media(prefers-reduced-motion:reduce){\n  :is(.brand-motion,.rc-identity)::before{opacity:1}\n  .rc-glass-clip{display:none}\n}\n:host{position:absolute;inset:0;display:grid;place-items:center;background:#020309}.brand-loader{width:clamp(152px,21vmin,260px);aspect-ratio:1}.brand-motion{width:100%;height:100%}</style><div class=\"brand-loader\" aria-hidden=\"true\">\n        <div class=\"brand-motion\"></div>\n      </div>";return host.repoBrandMotion=window.repoGlass.create(root.querySelector(".brand-motion"));};

;
// dashboard-motion.js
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
    (function showCapture(source, galleryImage) {
  const preview = source.src;
  galleryImage.src = preview;
  if (!source.dataset.capture) return;
  const capture = new Image();
  capture.src = source.dataset.capture;
  capture.decode().then(() => {
    if (galleryImage.src === preview) galleryImage.src = capture.src;
  }).catch(() => {}); // The preview remains usable offline.
})(source, galleryImage);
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

;
// game-scenes.js
(() => {
  'use strict';
  const root=document.getElementById('dashboard');
  const assets='original-case-assets/';
  const booklet=document.getElementById('booklet');
  const rotor=document.getElementById('disc-spin');
  const details=document.querySelector('.game-details');
  const play=document.querySelector('[data-note="Play"]');
  const shots=[...document.querySelectorAll('[data-shot]')];
  const thumbs=[...document.querySelectorAll('[data-gallery-shot]')];
  const publisher='<div class="disc-brand" role="img" aria-label="Repo Company"></div>';
  const kureArtwork=`<img class="kure-cover-art" src="${assets}kure/knuckleroot-print.webp" alt="">`;
  function coverPrint(id,artwork='') {
    const strip='<div class="cover-publisher"><i class="publisher-mark"></i><span class="publisher-wordmark" aria-label="Repo Company"></span></div>';
    if(id==='kure') artwork=kureArtwork;
    return `<div class="case-cover cover-${id}">${strip}${artwork}</div>`;
  }
  const playMarkup=play.innerHTML;
  const kureLink=document.createElement('a');
  kureLink.className='play kure-play-link';
  kureLink.setAttribute('aria-label','Play KURE');
  kureLink.innerHTML='<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M3 2Q1 1 1 4v20q0 3 2 2l19-11q2-1 0-2Z"/></svg>Play';
  kureLink.hidden=true;
  play.after(kureLink);
  kureLink.href='https://kure.repocompany.uk/';
  // The website is also loaded by existing Windows clients. Give versions
  // without the public native entry a normal external link to the web game.
  const craftyddBrowser=document.createElement('a');
  craftyddBrowser.className='play craftydd-browser';
  craftyddBrowser.href='/play/craftydd';
  craftyddBrowser.target='_blank';
  craftyddBrowser.rel='noopener noreferrer';
  craftyddBrowser.textContent='Play in browser';
  craftyddBrowser.setAttribute('aria-label','Play Craftydd in browser');
  craftyddBrowser.hidden=true;
  play.after(craftyddBrowser);
  const downloadNotice=document.createElement('p');
  downloadNotice.className='coming-soon-download';
  downloadNotice.textContent='Download · Coming soon';
  downloadNotice.hidden=true;
  details.append(downloadNotice);
  const managerLogo=className=>`<svg class="${className} manager-wordmark" viewBox="57 178 2073 432" role="img" aria-label="Velmora Manager"><image href="${assets}manager-logo-clean.png" width="2167" height="725"/></svg>`;
  const managerCast=className=>`<svg class="${className}" viewBox="800 95 960 755" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><image href="${assets}manager-menu.png" width="1770" height="888"/></svg>`;
  // The hidden case is only a shell. Load artwork when its game is opened.
  const scenes={
    craftydd:{
      name:'Craftydd',meta:'Sandbox survival · Solo / Co-op',achievements:false,
      description:'Explore, craft and find new friends in Craftydd.',
      url:'https://craftydd.repocompany.uk/',glow:'226,112,48',
      title:`<img class="game-logo craftydd-wordmark" src="${assets}craftydd/wordmark.png" alt="Craftydd">`,
      booklet:`<img class="craftydd-field-guide" src="/rc041-ba3733775788a334-craftydd-field-guide.webp" alt="">`,
      bookletLabel:'Craftydd Field Guide. A red Tyddwick curls inside a glass specimen jar.',
      disc:`<img class="craftydd-disc-art" src="/rc041-06ab7080eed4648e-craftydd-disc.webp" alt="">`,
      discLabel:'Craftydd disc with an amber drake eye surrounding the hub',
      shots:[
        {"preview":"/rc041-621cef873324773b-shelf-craftydd-abovelands-preview.webp","capture":"/rc041-764a39b47cd0f458-shelf-craftydd-abovelands.webp","caption":"The Abovelands","alt":"Waterfalls tumbling from floating islands above a sea of clouds"},
        {"preview":"/rc041-b62947c3e94a39bf-shelf-craftydd-woodland-preview.webp","capture":"/rc041-5bd4fbdc3d4310c8-shelf-craftydd-woodland.webp","caption":"Among the pines","alt":"Sunlight through the pines along a clear woodland stream"},
        {"preview":"/rc041-3fa847dbf39cca56-shelf-craftydd-oasis-preview.webp","capture":"/rc041-0b80024b69eca314-shelf-craftydd-oasis.webp","caption":"Oasis at sunset","alt":"An arch of red sandstone above a palm-lined oasis at sunset"}
      ]
    },
    kure:{
      name:'KURE',meta:'Survival horror · Solo / Online co-op',achievements:false,
      description:'Wally keeps you alive for three days at a time. Take the van to Rivia Coast, gather what he asks for, and get your crew back to the mill.',
      url:'https://kure.repocompany.uk/',glow:'175,139,93',
      title:`<img class="game-logo kure-wordmark" src="${assets}kure/wordmark.png" alt="KURE">`,
      booklet:kureArtwork,
      bookletLabel:'KURE booklet with the engraved Knuckleroot and its red shoots',
      disc:`<img class="kure-disc-art" src="${assets}kure/disc.webp" alt="">`,
      discLabel:'Wally behind the oval dispensary window, with Knuckleroot shoots around the rim',
      shots:[
        {file:'kure/mill.webp',caption:'Wally’s mill',alt:'The courier van outside Wally’s raised timber mill'},
        {file:'kure/coast.webp',caption:'Rivia Coast',alt:'Fog drifts across the beach and cliffs of Rivia Coast'},
        {file:'kure/caves.webp',caption:'Inside the caves',alt:'The limestone passages beneath Rivia Coast'}
      ]
    },
    'comp-9':{
      name:'COMP-9',meta:'Full cinema playtest · Solo / Co-op',comingSoon:false,achievements:false,
      description:'Choose your cat, board at COMP-9 Station, and survive all 24 areas of Comp Cinema together.',glow:'160,67,59',
      title:'<img class="game-logo comp9-wordmark" src="original-case-assets/comp9/logo-light.svg" alt="COMP-9">',
      booklet:'<img class="comp9-booklet-art" src="original-case-assets/comp9/booklet.webp" alt=""><img class="title" src="original-case-assets/comp9/logo-dark.svg" alt="">',
      bookletLabel:'COMP-9 booklet: the four survivors surrounded by infected dogs',
      disc:'<img class="comp9-disc-art" src="original-case-assets/comp9/disc.webp" alt=""><div class="disc-print-shade"></div><img class="disc-title" src="original-case-assets/comp9/logo-light.svg" alt="COMP-9">'+publisher,
      discLabel:'COMP-9 illustrated character disc',shots:[{file:'../comp9-playtest/shots/foyer.png',caption:'Comp Cinema',alt:'The cinema foyer'},{file:'../comp9-playtest/shots/breakfast.png',caption:'The Bellwether',alt:'The breakfast room'},{file:'../comp9-playtest/shots/arch.png',caption:'Freight Arch',alt:'The railway undercroft'}]
    },
    'comp-run':{
      name:'COMP-RUN',meta:'First-person horror parkour · Solo',
      description:'Chain jumps, chase faster times and race through a first-person horror parkour campaign. Keep moving when the nightmare catches up.',
      url:'https://comp-run.fluffy-star-4855.chatgpt.site/',glow:'194,37,35',
      title:`<img class="game-logo comp-run-wordmark" src="${assets}comp-run/comp-run-logo.png" alt="COMP-RUN">`,
      booklet:`<img class="comp-run-booklet-art" src="${assets}comp-run/booklet-art.webp" alt=""><div class="comp-run-paper-shade"></div><img class="title" src="${assets}comp-run/comp-run-logo.png" alt="">`,
      bookletLabel:'COMP-RUN illustrated booklet with the original game logo',
      disc:`<img class="comp-run-disc-art" src="${assets}comp-run/disc-art.webp" alt=""><div class="disc-print-shade"></div><div class="disc-foil-lines" aria-hidden="true"></div><img class="disc-title" src="${assets}comp-run/comp-run-logo.png" alt="COMP-RUN">${publisher}`,
      discLabel:'COMP-RUN red and black printed disc',
      shots:[
        {file:'comp-run/screenshots/playdate.png',caption:'The Last Playdate',alt:'COMP-RUN in-engine opening of The Last Playdate'},
        {file:'comp-run/screenshots/small-hours.png',caption:'Small Hours',alt:'COMP-RUN in-engine opening of Small Hours'},
        {file:'comp-run/screenshots/final-curtain.png',caption:'Final Curtain',alt:'COMP-RUN in-engine opening of Final Curtain'}
      ]
    },
    'velmora-tales':{
      name:'Velmora Tales',meta:'Coming soon',comingSoon:true,
      description:'A new adventure in Velmora is on the horizon. More details coming soon.',
      glow:'116,155,122',
      title:`<img class="game-logo velmora-wordmark" src="${assets}velmora-tales-logo.png" alt="Velmora Tales">`,
      booklet:`<svg class="velmora-booklet-art" viewBox="100 0 986 1448" preserveAspectRatio="none" aria-hidden="true"><image href="${assets}velmora-tales-artwork.png" width="1086" height="1448"/></svg><img class="title" src="${assets}velmora-tales-logo.png" alt=""><div class="velmora-booklet-publisher" aria-label="Repo Company"></div>`,
      bookletLabel:'Velmora Tales illustrated front cover',
      disc:`<img class="velmora-disc-art" src="${assets}velmora-tales-artwork.png" alt=""><div class="disc-print-shade"></div><div class="disc-foil-lines" aria-hidden="true"></div><img class="disc-title" src="${assets}velmora-tales-logo.png" alt="Velmora Tales">${publisher}`,
      discLabel:'Velmora Tales illustrated disc — coming soon',
      shots:[]
    },
    moratales:{
      name:'Moratales', meta:details.querySelector('.meta').textContent,
      description:details.querySelector('.description').textContent,
      url:'https://moratales.repocompany.uk/', glow:'125,155,113',
      title:`<img class="game-logo" src="${assets}moratales-logo.png" alt="Moratales">`,
      booklet:`<img class="art" src="${assets}moratales-cover-source.png" alt=""><div class="shade"></div><img class="title" src="${assets}moratales-logo.png" alt="">`,
      bookletLabel:'Original Copper Kettle Square artwork on the printed booklet',
      disc:`<img class="disc-wreath" src="${assets}moratales-disc-wreath.png" alt=""><img class="disc-title" src="${assets}moratales-logo.png" alt="Moratales">${publisher}`,
      discLabel:'Moratales botanical disc',
      shots:[
        {file:'moratales-town.png', caption:'Copper Kettle Square', alt:'Copper Kettle Square gameplay'},
        {file:'moratales-explore.png', caption:'Explore Velmora', alt:'Exploring the forest with a companion'},
        {file:'moratales-cafe.png', caption:'Café life', alt:'Friends visiting the café'}
      ]
    },
    manager:{
      name:'Velmora Manager',meta:'Fantasy sports management · Career mode',
      description:'Build your club in Velmora. Sign players, train your squad and set the tactics as you chase glory through the season.',
      url:'https://manager.repocompany.uk/',glow:'91,137,190',
      title:managerLogo('game-logo'),
      booklet:`<div class="manager-paper"></div>${managerCast('manager-booklet-art')}${managerLogo('title')}<div class="booklet-footer">BUILD YOUR CLUB. SHAPE ITS FUTURE.</div>`,
      bookletLabel:'Velmora Manager booklet with its original logo and character artwork',
      disc:`<div class="manager-disc-art" aria-hidden="true">${managerCast('disc-cast')}</div><div class="disc-print-shade"></div><div class="disc-foil-lines" aria-hidden="true"></div>${managerLogo('disc-title')}${publisher}`,
      discLabel:'Velmora Manager cobalt disc with the original character artwork',
      shots:[
        {file:'manager-central.png',caption:'Your club, your career',alt:'Velmora Manager career hub, calendar and club finances'},
        {file:'manager-squad.png',caption:'Build your squad',alt:'Velmora Manager squad selection and player profile'},
        {file:'manager-matchday.png',caption:'Prepare for matchday',alt:'Velmora Manager matchday briefing and team lineups'}
      ]
    },
    morogue:{
      name:'Morogue',meta:'Action roguelite · Solo',
      description:'Survive the night in the Moratales universe. Forge your build, master your weapons and face twelve bosses before challenging the Uncrowned.',
      url:'https://morogue.repocompany.uk/',glow:'181,91,77',
      title:`<img class="game-logo morogue-wordmark" src="${assets}morogue-logo.png" alt="Morogue">`,
      booklet:`<img class="morogue-booklet-art" src="${assets}morogue-cover-art.png" alt=""><div class="morogue-paper-shade"></div><img class="title" src="${assets}morogue-logo.png" alt="">`,
      bookletLabel:'Morogue Uncrowned cover artwork with the original Morogue wordmark',
      disc:`<img class="morogue-disc-art" src="${assets}morogue-disc-vortex.png" alt=""><div class="disc-print-shade"></div><div class="disc-foil-lines" aria-hidden="true"></div><img class="disc-title" src="${assets}morogue-logo.png" alt="Morogue">${publisher}`,
      discLabel:'Morogue crimson disc with swirling engraved vortex artwork',
      shots:[
        {file:'morogue-uncrowned.png',caption:'Face the Uncrowned',alt:'Morogue Uncrowned boss battle across collapsing platforms'},
        {file:'morogue-kiln.png',caption:'The Furnace Court',alt:'Morogue battle against the Kiln Sovereign with marked attacks'},
        {file:'morogue-upgrades.png',caption:'Forge your build',alt:'Morogue weapon and perk upgrade choices during a run'}
      ]
    }
  };
  // Change print and game data on the same physical shell. Do not replace interactive nodes:
  // the existing disc, gallery, keyboard and audio handlers remain shared across all games.
  let sceneRevision=0;
  function activate(id) {
    const scene=scenes[id];
    if(!scene)throw new Error(`Unknown scene: ${id}`);
    const revision=++sceneRevision;
    root.dataset.openGame=id;
    root.dataset.comingSoon=String(Boolean(scene.comingSoon));
    root.dataset.gameName=scene.name;
    const achievements=details.querySelector('[data-open-achievements]');
    if(achievements){achievements.hidden=Boolean(scene.comingSoon)||scene.achievements===false;achievements.dataset.openAchievements=id;achievements.setAttribute('aria-label','View '+scene.name+' achievements');}
    root.style.setProperty('--game-glow',scene.glow);
    root.setAttribute('aria-label',`${scene.name} open case`);
    document.getElementById('open-scene').setAttribute('aria-label',scene.name);
    details.setAttribute('aria-label',`About ${scene.name}`);
    details.querySelector('.game-logo').outerHTML=scene.title;
    details.querySelector('.meta').textContent=scene.meta;
    details.querySelector('.description').textContent=scene.description;
    booklet.innerHTML=scene.booklet;booklet.setAttribute('aria-label',scene.bookletLabel);
    rotor.innerHTML=scene.disc;
    document.getElementById('disc-plane').setAttribute('aria-label',scene.discLabel);
    document.getElementById('case-preview').setAttribute('aria-label',`Animate ${scene.name} disc`);
    kureLink.hidden=id!=='kure';
    play.hidden=id==='kure';
    play.disabled=Boolean(scene.comingSoon);
    play.setAttribute('aria-disabled',String(Boolean(scene.comingSoon)));
    play.setAttribute('aria-label',scene.comingSoon?`${scene.name}: Coming soon`:`Play ${scene.name}`);
    play.innerHTML=scene.comingSoon?'Coming soon':playMarkup;
    delete play.dataset.launcherCta;
    delete play.dataset.launcherLong;
    if(scene.url)play.dataset.gameUrl=scene.url;
    else delete play.dataset.gameUrl;
    delete root.dataset.launcherUpdateRequired;
    downloadNotice.textContent='Download · Coming soon';
    downloadNotice.hidden=!scene.comingSoon;
    play.dataset.gameName=scene.name;
    document.querySelector('.gallery-game').replaceChildren(document.createTextNode(scene.name+' '));
    const suffix=document.createElement('span');suffix.textContent='/ Screenshots';
    document.querySelector('.gallery-game').append(suffix);
    document.getElementById('gallery').style.setProperty('--gallery-glow',scene.glow);
    shots.forEach((button,i)=>{
      const shot = scene.shots[i];
      const image = button.querySelector('img'), thumb = thumbs[i], thumbnail = thumb.querySelector('img');
      let placeholder = button.querySelector('.shot-coming-soon');
      if (!placeholder) {
        placeholder = document.createElement('span');
        placeholder.className = 'shot-coming-soon';
        button.querySelector('.frame').append(placeholder);
      }
      const caption = button.querySelector('.caption');
      const pending = scene.comingSoon ? 'Screenshots coming soon' : 'Screenshot pending';
      const ready = value => {
        if (revision !== sceneRevision) return;
        button.disabled = thumb.disabled = image.hidden = thumbnail.hidden = !value;
        button.dataset.shotReady = String(value);
        placeholder.hidden = value;
        placeholder.textContent = scene.comingSoon ? 'Coming soon' : pending;
        const label = value ? shot.caption : pending;
        button.setAttribute('aria-label', label);
        thumb.setAttribute('aria-label', label);
        caption.textContent = label;
        if (value) thumbnail.src = image.src;
        else thumbnail.removeAttribute('src');
        if (value) root.dispatchEvent(new Event('shots-change'));
      };
      image.onload = image.onerror = null;
      image.alt = shot?.alt || '';
      ready(false);
      if (!shot || scene.comingSoon) {
        image.removeAttribute('src');
        return;
      }
      image.onload = () => { if (button.disabled) ready(image.naturalWidth > 0); };
      image.onerror = () => ready(false);
      if (shot.capture) image.dataset.capture = shot.capture;
      else delete image.dataset.capture;
      image.src = shot.preview || assets + shot.file;
      if (image.complete && image.naturalWidth > 0) ready(true);
    });
    // The full-size viewer shares the rail asset. Do not retain the previous game.
    const full = document.getElementById('gallery-image');
    full.removeAttribute('src');
    full.alt = '';
    document.getElementById('gallery-caption').textContent = '';
    root.dispatchEvent(new Event('game-change'));
    document.title=`Repo Company — ${scene.name}`;
    syncLauncherAvailability();
  }
  // Older installed launchers share this website but do not yet know this game.
  // Keep their button local and explicit until a catalogue-capable client loads.
  function syncLauncherAvailability(){
    const id=root.dataset.openGame;
    const inClient=document.documentElement.dataset.repoLauncher==='true';
    const useBrowser=inClient&&document.documentElement.dataset.repoCraftyddNative!=='true';
    craftyddBrowser.hidden=id!=='craftydd'||!useBrowser;
    if(id==='craftydd'){
      play.hidden=useBrowser;
      if(useBrowser)delete play.dataset.gameUrl;
      else play.dataset.gameUrl=scenes.craftydd.url;
      return;
    }
    if(id!=='comp-run' && id!=='kure')return;
    const desktop=inClient;
    if(id==='kure'){
      kureLink.hidden=desktop;
      play.hidden=!desktop;
    }
    const capability=id==='kure'?'repoKureNative':'repoCompRunNative';
    const missing=desktop&&document.documentElement.dataset[capability]!=='true';
    if(missing){
      root.dataset.launcherUpdateRequired='true';
      play.disabled=true;play.setAttribute('aria-disabled','true');
      play.setAttribute('aria-label','Update Repo Company to play '+scenes[id].name);
      play.textContent='Update launcher';delete play.dataset.gameUrl;
      downloadNotice.textContent='Update Repo Company from Account → Settings, then reopen '+scenes[id].name+'.';downloadNotice.hidden=false;
    }else if(root.dataset.launcherUpdateRequired==='true'){
      delete root.dataset.launcherUpdateRequired;
      play.disabled=false;play.setAttribute('aria-disabled','false');play.setAttribute('aria-label','Play '+scenes[id].name);
      play.innerHTML=playMarkup;play.dataset.gameUrl=scenes[id].url;
      downloadNotice.hidden=true;
    }
  }
  new MutationObserver(syncLauncherAvailability).observe(document.documentElement,{attributes:true,attributeFilter:['data-repo-launcher','data-repo-comp-run-native','data-repo-kure-native','data-repo-craftydd-native']});
  window.dashboardScenes=Object.freeze({activate,coverPrint,ids:Object.freeze(Object.keys(scenes))});
})();

;
// comp9-portal.js
;(()=>{
 const dashboard=document.getElementById('dashboard');let host=null,frame=null,opener=null,ticket=null,authSubscription=null;
 // This playtest is delivered by the portal. A stale native catalogue label
 // from the preceding game must not suggest that another install is needed.
 const labelGameAction=()=>{
  if(dashboard?.dataset.openGame!=='comp-9')return;
  const button=dashboard.querySelector('[data-note="Play"]');if(!button)return;
  let label=button.querySelector('[data-launcher-label]');
  if(!label){label=document.createElement('span');label.dataset.launcherLabel='true';for(const child of [...button.childNodes])if(child.nodeType===Node.TEXT_NODE)child.remove();button.append(label);}
  if(label.textContent!=='Play')label.textContent='Play';
  if(button.getAttribute('aria-label')!=='COMP-9: Play')button.setAttribute('aria-label','COMP-9: Play');
  if(button.getAttribute('aria-disabled')!=='false')button.setAttribute('aria-disabled','false');
  if(button.disabled)button.disabled=false;
 };
 if(dashboard){new MutationObserver(labelGameAction).observe(dashboard,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-open-game','aria-disabled']});labelGameAction();}
 const close=()=>{if(!host)return;authSubscription?.unsubscribe();authSubscription=null;frame.src='about:blank';host.remove();host=frame=null;window.dashboardAudio?.suspend(false);window.repoAccount?.setGame('');opener?.focus();};
 const open=()=>{
  if(host)return;opener=document.activeElement;
  if(!window.repoAccount?.state?.user){window.accountMenu?.open({tab:'profile'});window.accountMenu?.login(open);return;}
  host=document.createElement('div');host.id='comp9-playtest-host';host.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#11131b';
  frame=document.createElement('iframe');frame.title='COMP-9';frame.allow='autoplay; fullscreen';frame.style.cssText='display:block;width:100%;height:100%;border:0';frame.src='/comp9-playtest/?build=22';host.append(frame);document.body.append(host);window.dashboardAudio?.suspend(true);window.repoAccount?.setGame('comp-9');frame.focus();
  const accountId=window.repoAccount.state.user.id;
  authSubscription=window.repoAccount.db?.auth.onAuthStateChange((_event,session)=>{if(host&&session?.user?.id!==accountId)queueMicrotask(close);})?.data?.subscription||null;
 };
 // Capture before the existing native catalogue handler. This temporary build
 // runs within the signed-in portal in both the website and desktop launcher.
 window.addEventListener('click',e=>{
  if(!e.target.closest?.('[data-note="Play"]')||dashboard?.dataset.openGame!=='comp-9')return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!window.repoAccount?.state?.user){open();return;}
  ticket=crypto.randomUUID();const play=e.target.closest('[data-note="Play"]');
  // Supply the presentation's required URL only for this synchronous call.
  // Native catalogue interception must not mistake this same-origin preview
  // for another installed game that shares the portal's origin.
  play.dataset.gameUrl='/comp9-playtest/';
  try{dispatchEvent(new CustomEvent('repo-launch-presentation',{detail:{id:'comp-9',ticket}}));}finally{delete play.dataset.gameUrl;}
 },true);
 window.addEventListener('repo-launch-presentation-ready',e=>{if(!ticket||e.detail?.ticket!==ticket)return;ticket=null;open();dispatchEvent(new Event('repo-launch-presentation-reset'));});
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame?.contentWindow&&e.data?.type==='comp9-close')close();});
})();

;
// dashboard-layout.js
(() => {
  'use strict';
  const root=document.getElementById('dashboard'),viewport=document.getElementById('viewport');
  let pending = 0;
  function fit(){
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    const viewportWidth = innerWidth, viewportHeight = innerHeight;
    if (!viewportWidth || !viewportHeight) return;
    const mobile = root.classList.contains('home-mode') && viewportWidth <= 700;
    const baseWidth = mobile ? 700 : 1672, baseHeight = mobile ? 1420 : 941;
    const scale = mobile ? viewportWidth / baseWidth : Math.min(viewportWidth / baseWidth, viewportHeight / baseHeight);
    const width = viewportWidth / scale, height = Math.max(baseHeight, viewportHeight / scale);
    root.style.width=width+'px';root.style.height=height+'px';
    root.style.transform=`scale(${scale})`;
    root.style.setProperty('--scene-extra',Math.max(0,width-baseWidth)+'px');
    root.style.setProperty('--scene-top',mobile?'0px':Math.max(0,(height-baseHeight)/2)+'px');
    root.style.setProperty('--scene-height',baseHeight+'px');
    viewport.style.width = viewportWidth+'px';
    viewport.style.height = Math.max(viewportHeight, baseHeight * scale)+'px';
  }
  window.fitDashboard = fit;
  addEventListener('resize', () => {
    if (!pending) pending = requestAnimationFrame(fit);
  });
  root.addEventListener('scene-change', fit);
  fit();
})();
