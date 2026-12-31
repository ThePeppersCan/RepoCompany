// Keep the portal's controllers, pinned artwork, launcher buttons and route history intact.
(() => {
  'use strict';
  const root = document.getElementById('dashboard');
  const home = document.getElementById('collection-scene');
  const scene = document.getElementById('open-scene');
  if (!root || !home || !scene || root.classList.contains('studio')) return;
  const find = selector => root.querySelector(selector);
  const stack = find('#case-stack');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation:portrait)');
  const node = (tag, name, parent) => {
    const el = document.createElement(tag);
    el.className = name;
    parent?.append(el);
    return el;
  };
  const button = (name, label, parent) => {
    const el = node('button', name, parent);
    el.type = 'button';
    el.setAttribute('aria-label', label);
    return el;
  };
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const backdrop = node('div', 'studio-light');
  backdrop.setAttribute('aria-hidden', 'true');
  root.prepend(backdrop);
  node('div', 'studio-surface', backdrop);
  node('div', 'studio-shade', backdrop);

  // The bottom print, its shadow and reflection share the moving case coordinate system.
  function finishStack() {
    if (!stack.lastElementChild) return;
    const bottom = stack.lastElementChild;
    const shadows = node('div', 'studio-contact');
    shadows.setAttribute('aria-hidden', 'true');
    for (const depth of ['far', 'cast', 'tight']) node('i', depth, shadows);
    const reflection = node('div', 'studio-reflection', shadows);
    reflection.append(bottom.querySelector('.case-spine').cloneNode(true));
    bottom.prepend(shadows);
    for (const layer of stack.children) {
      node('i', 'studio-edge', layer);
      node('i', 'studio-glint', layer.querySelector(':scope > .case-spine'));
    }
    stack.classList.add('studio-mounted');
  }
  if (stack.lastElementChild) finishStack();
  else {
    const mount = new MutationObserver(() => {
      if (!stack.lastElementChild) return;
      mount.disconnect();
      finishStack();
    });
    mount.observe(stack, {childList:true});
  }

  // Use a shared transform for every physical layer, including the original disc hit target.
  const mount = node('div', 'studio-mount');
  scene.querySelector('#booklet').before(mount);
  node('div', 'studio-rest', mount);
  const shell = find('.stage');
  const reflection = shell.cloneNode(false);
  reflection.classList.add('studio-bounce');
  mount.append(reflection, shell, ...scene.querySelectorAll(':scope > :is(.booklet,.clip,.case-aura,.disc-plane,.case-rim,.case-hit)'));
  const inspect = button('studio-inspect','View case art', find('.actions'));
  inspect.innerHTML = icon('M12 7c-3-2-5-2.5-10-2v14c5-.5 7 0 10 2 3-2 5-2.5 10-2V5c-5-.5-7 0-10 2v14')+'Case art';
  const book = button('studio-book','View booklet', mount);
  const cover = button('studio-cover','View cover artwork',find('.screenshots'));
  // Keep the button that the portal focuses after opening the case as its visible back link.
  const back = find('.close-case');
  const oldBack = find('.back');
  back.classList.add('back');
  back.innerHTML = icon('M20 12H4m7-7-7 7 7 7')+'Collection';
  oldBack.replaceWith(back);
  const heading = find('.screenshots h2');
  const caption = heading.textContent;
  function syncGame() {
    const soon = root.dataset.comingSoon === 'true';
    heading.textContent = soon ? 'Cover artwork' : caption;
    cover.hidden = !soon;
    if (soon && !cover.firstChild) {
      const art = node('img', '', cover);
      art.alt = '';
      art.src = find('.velmora-booklet-art image').href.baseVal;
      node('span','caption',cover).textContent = root.dataset.gameName;
    }
  }
  root.addEventListener('game-change',syncGame);
  if (root.dataset.openGame) syncGame();
  else cover.hidden = true;

  // Keep the full-resolution originals and their existing per-game print styling.
  const viewer = node('dialog','studio-viewer',root);
  viewer.setAttribute('aria-label','Case art');
  const bar = node('header','',viewer);
  const title = node('strong','',bar);
  const close = button('','Close case art',bar);
  close.innerHTML = icon('M6 6l12 12M6 18L18 6');
  const panel = node('div','studio-panel',viewer);
  const tools = node('footer','',viewer);
  const prev = button('','Previous artwork',tools);
  prev.innerHTML = icon('M15 5l-7 7 7 7');
  const label = node('span','',tools);
  label.setAttribute('aria-live','polite');
  const next = button('','Next artwork',tools);
  next.innerHTML = icon('M9 5l7 7-7 7');
  let media = 0;
  function fitArt() {
    const art = panel.firstChild;
    if (!viewer.open || !art || art.tagName === 'IMG') return;
    art.style.transform = 'scale('+Math.min(panel.clientWidth/art.offsetWidth, panel.clientHeight/art.offsetHeight)+')';
  }
  function showArt(index) {
    const soon = root.dataset.comingSoon === 'true';
    const total = soon ? 3 : 2;
    media = (index + total) % total;
    const source = media === 2 ? cover.firstChild : find(media ? '#disc-plane' : '#booklet');
    const art = source.cloneNode(true);
    art.removeAttribute('id');
    art.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    art.querySelector('.disc-spin')?.style.removeProperty('transform');
    art.setAttribute('role','img');
    if (media === 2) art.alt = root.dataset.gameName+' cover';
    panel.replaceChildren(art);
    title.textContent = root.dataset.gameName;
    label.textContent = ['Booklet','Disc art','Cover artwork'][media];
    if (!viewer.open) viewer.showModal();
    fitArt();
  }
  inspect.onclick = book.onclick = () => showArt(0);
  cover.onclick = () => showArt(2);
  prev.onclick = () => showArt(media-1);
  next.onclick = () => showArt(media+1);
  close.onclick = () => viewer.close();
  // Chrome can suppress the compatibility click immediately following a swipe.
  close.addEventListener('touchend', event => {
    const point = event.changedTouches[0];
    if (event.touches.length || !close.contains(document.elementFromPoint(point.clientX,point.clientY))) return;
    event.preventDefault();
    viewer.close();
  }, {passive:false});
  viewer.addEventListener('close', () => panel.replaceChildren());
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showArt(media + (event.key === 'ArrowRight' ? 1 : -1));
  });
  root.addEventListener('scene-change', () => { if (viewer.open) viewer.close(); });
  for (const area of [home, panel]) {
    let start;
    area.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
    area.addEventListener('touchend', e => {
      if (!start) return;
      const end = e.changedTouches[0], dx = end.clientX-start.clientX, dy = end.clientY-start.clientY;
      start = null;
      if (Math.abs(dx) < Math.max(45, Math.abs(dy))) return;
      if (area === panel) showArt(media + (dx < 0 ? 1 : -1));
      else find(dx < 0 ? '#next-case' : '#previous-case').click();
    }, {passive:true});
  }
  // On touch, focus otherwise selects the case *before* the controller handles its first tap.
  stack.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && e.target.matches('.case-select')) e.preventDefault();
  });
  function layout() {
    if (!innerWidth || !innerHeight) return;
    if (portrait.matches) {
      const scale = innerWidth / 900;
      root.style.setProperty('--studio-scale', scale);
      root.style.setProperty('--studio-height', Math.max(1720,innerHeight/scale)+'px');
    } else if (innerWidth <= 700) {
      // Keep the two scenes on one landscape canvas even on smaller phones.
      const scale = Math.min(innerWidth/1672,innerHeight/941);
      root.style.setProperty('--studio-scale',scale);
      root.style.setProperty('--studio-width',innerWidth/scale+'px');
      root.style.setProperty('--studio-height',innerHeight/scale+'px');
    }
    fitArt();
  }
  addEventListener('resize',layout);
  layout();
  root.classList.add('studio');
  if (!reduced.matches && root.classList.contains('home-mode') && stack.children.length) {
    home.animate([{opacity:0},{opacity:1}],{duration:280,easing:'ease-out'});
  }
})();

;(() => {
// Two small transparent canvases live behind the shelf. Each shell has its
// own local clock so resuming the launcher never replays missed explosions.
function createFireworks(dashboard) {
  const sky = document.createElement('div');
  sky.id = 'studio-fireworks';
  sky.setAttribute('aria-hidden', 'true');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');
  const width = 420, height = 520;
  const ratio = Math.min(1.5, Math.max(1, devicePixelRatio));
  const tau = Math.PI * 2;
  // Time of bloom, landscape and portrait positions, radius and palette.
  // Leave the game logo, description, and the header controls in shadow.
  // Space blooms on each alternating canvas at least four seconds apart,
  // including the last and first, so the full ascent and fade always fit.
  const score = [
    [0,    39, 21, 17, 18, 139, 0],
    [.73,  27, 16, 83, 20,  78, 1],
    [4.03, 57, 12, 76, 15, 121, 2],
    [7.22, 43, 36, 15, 41, 108, 1],
    [8.05, 96, 28, 91, 36, 140, 0],
    [11.23,28, 18, 25, 15, 112, 2],
    [13.86,45, 17, 87, 16, 154, 0],
    [15.24,35, 26,  9, 26,  71, 2],
    [17.88,97, 34, 88, 42, 130, 1],
    [20.8, 37, 19, 19, 16, 126, 2],
    [21.9, 54, 14, 80, 19,  90, 0]
  ];
  const period = 25.92;
  const colors = ['#ffc271', '#b5d9ff', '#ffad94', '#fff6d7'];
  // Reuse the same luminous falloff for every spark, at several scales.
  const lights = colors.map(color => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 96;
    const c = sprite.getContext('2d');
    if (!c) return null;
    const glow = c.createRadialGradient(48,48,0,48,48,48);
    glow.addColorStop(0, '#fffce9');
    glow.addColorStop(.105, color + 'ee');
    glow.addColorStop(.23, color + '68');
    glow.addColorStop(.48, color + '23');
    glow.addColorStop(1, color + '00');
    c.fillStyle = glow;
    c.fillRect(0, 0, 96, 96);
    return sprite;
  });
  function shell() {
    const canvas = document.createElement('canvas');
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(ratio, 0, 0, ratio, 210*ratio, 190*ratio);
    ctx.globalCompositeOperation = 'lighter';
    sky.append(canvas);
    let current, stars;
    function light(x,y,size,tint,alpha) {
      if (alpha < .012) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(lights[tint], x-size/2, y-size/2, size, size);
    }
    function prepare(cue) {
      current = cue;
      const [,x,y,mx,my,radius,tint] = cue;
      canvas.style.left = (portrait.matches ? mx : x) + '%';
      canvas.style.top = (portrait.matches ? my : y) + '%';
      // Evenly spaced directions on a sphere, projected into the scene.
      // Velocities, lifetimes and tiny offsets vary between individual stars.
      const count = Math.round(radius * .68);
      stars = Array.from({length:count}, (_,i) => {
        const z = (2*i+1)/count-1;
        const angle = i*2.39996 + cue[0] + Math.random()*.09;
        const speed = radius * Math.sqrt(1-z*z) * (.85+Math.random()*.25);
        return {
          x:Math.cos(angle)*speed, y:Math.sin(angle)*speed,
          gravity:12+Math.random()*9, size:5.2+Math.random()*6.4,
          life:1.32+Math.random()*1.55, phase:Math.random()*tau, trail:.27+Math.random()*.39,
          tint:i%5===0 ? 3 : tint
        };
      });
    }
    function paint(cue, age) {
      if (cue !== current) prepare(cue);
      ctx.clearRect(-210,-190,width,height);
      const tint = cue[6];
      if (age < 0) {
        // A single fine ascending ember slows just before opening.
        for (let i=0; i<24; i++) {
          const t = -age+i*.009;
          const a = Math.max(0,Math.min(1,(.92-t)*2.8));
          light(32*t*t+Math.sin(14*t)*.8, 149*t+134*t*t, i ? 5 : 14, 0, a*(i ? .42*(1-i/24) : .87));
        }
        return;
      }
      const open = 1-Math.exp(-age*2.35);
      const bloom = Math.exp(-age*5.8);
      light(0,0,285+open*125,tint,.18*bloom+.095*Math.exp(-age*1.45));
      light(0,0,32+open*60,3,.48*bloom);
      for (const star of stars) {
        const life = age/star.life;
        if (life >= 1) continue;
        const intensity = Math.min(1,(1-life)*1.7) * (.8+.2*Math.sin(star.phase+age*11));
        const x = star.x*open+age*age*2;
        const y = star.y*open+age*age*star.gravity;
        // Drag shortens the trails as the stars slow down. Light fragments
        // detach and drift downward along the older part of the trajectory.
        const tail = Math.min(age,star.trail);
        ctx.lineWidth = .7;
        ctx.strokeStyle = colors[star.tint];
        ctx.beginPath();
        ctx.moveTo(x,y);
        for (let j=1; j<=8; j++) {
          const t = age-tail*j/8;
          const progress = 1-Math.exp(-t*2.35);
          const tx = star.x*progress+t*t*2;
          const ty = star.y*progress+t*t*star.gravity;
          if (j===3 || j===6) {
            ctx.lineTo(tx,ty);
            ctx.globalAlpha = intensity*(j===3 ? .44 : .18);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(tx,ty);
          }
          light(tx,ty,star.size*.68,star.tint,intensity*(1-j/9)*.61);
        }
        light(x,y,star.size,star.tint,intensity*.94);
      }
    }
    return {canvas, paint, reposition() { current = null; }};
  }
  const layers = [shell(), shell()];
  if (layers.includes(null) || lights.includes(null)) return {show() {}};
  let running = false, start, frame, wake, last;
  function draw(now) {
    if (!running) return;
    if (!reduced.matches && now-last < 31) {
      frame = requestAnimationFrame(draw);
      return;
    }
    last = now;
    const elapsed = reduced.matches ? 1.05 : (now-start)/1000;
    let next = period, active = 0;
    for (const [i,cue] of score.entries()) {
      const age = (elapsed-cue[0]+period+.92)%period-.92;
      if (age < 2.95) {
        active |= 1 << (i%2);
        layers[i%2].paint(cue,age);
        next = 0;
      } else next = Math.min(next,period-age-.92);
    }
    for (const [i,layer] of layers.entries()) {
      const visible = !!(active & (1 << i));
      if (layer.canvas.hidden === visible) layer.canvas.hidden = !visible;
    }
    if (reduced.matches) return;
    if (next > 0) wake = setTimeout(()=>{ frame=requestAnimationFrame(draw); },next*1000);
    else frame = requestAnimationFrame(draw);
  }
  function refresh() {
    clearTimeout(wake);
    cancelAnimationFrame(frame);
    for (const layer of layers) layer.reposition();
    last = -Infinity;
    if (running) draw(performance.now());
  }
  reduced.addEventListener('change',refresh);
  portrait.addEventListener('change',refresh);
  return {
    show(visible) {
      if (visible === running) return;
      running = visible;
      if (visible) {
        start ??= performance.now()-45;
        dashboard.querySelector('#atmosphere').after(sky);
      } else sky.remove();
      refresh();
    }
  };
}

;
(() => {
  'use strict';
  const dashboard = document.getElementById('dashboard');
  const mute = dashboard?.querySelector('.repo-header-controls > button[data-audio]');
  if (!mute || window.repoWinter) return;

  const preference = 'repo-dashboard-snow';
  const extra = 'repo-dashboard-snow-offseason';
  const selection = 'repo-dashboard-theme';
  let winterOn = true, extraYear = null, choice = null, season, theme;
  try {
    winterOn = localStorage.getItem(preference) !== 'false';
    extraYear = localStorage.getItem(extra);
    choice = localStorage.getItem(selection);
  } catch {}

  // studio-build supplies the two immutable tile URLs. Only request them
  // when the Christmas collection is visible for the first time.
  const snowTiles = [{"url":"/rc041-a6d383b457652043-shelf-snow-far.svg","width":1360,"height":496},{"url":"/rc041-c9e1118612bcde5b-shelf-snow-near.svg","width":1496,"height":648}];
  function layer({width, height, url}) {
    const sheet = document.createElement('div');
    sheet.style.setProperty('--fall', height + 'px');
    sheet.style.backgroundImage = 'url(' + url + ')';
    sheet.style.backgroundSize = width + 'px ' + height + 'px';
    return sheet;
  }

  const snow = document.createElement('div');
  snow.id = 'studio-snow';
  snow.setAttribute('aria-hidden', 'true');
  let fireworks;
  const toggle = document.createElement('button');
  toggle.id = 'studio-snow-toggle';
  toggle.type = 'button';
  const branch = 'M12 2v20M9 4.5l3 3 3-3M9 19.5l3-3 3 3';
  const snowflake = `<svg aria-hidden="true" viewBox="0 0 24 24">
    <path d="${branch}"/><path d="${branch}" transform="rotate(60 12 12)"/>
    <path d="${branch}" transform="rotate(120 12 12)"/><path class="snow-off" d="M3 3l18 18"/>
  </svg>`;
  const burst = `<svg aria-hidden="true" viewBox="0 0 24 24">
    <path d="M11 2v4m0 6v2m-8-4h4m8 0h4M5.4 4.4l2.8 2.8m5.6 5.6 2.8 2.8M5.4 15.6l2.8-2.8m5.6-5.6 2.8-2.8"/>
    <path d="M10 16q-.4 3-3 5M20 16v5m-2.5-2.5h5" />
    <path class="snow-off" d="M3 3l18 18"/>
  </svg>`;

  // Blur makes the desktop launcher report the portal as hidden even while
  // it's on screen. Keep the same tiles and anchor their CSS animations to
  // the document clock, including after a suspended tab or a closed dialog.
  function syncMotion() {
    if (!snow.isConnected || snow.hidden) return;
    for (const animation of snow.getAnimations({subtree:true})) {
      if (animation.animationName === 'studio-snow-fall' && animation.startTime !== 0) {
        animation.startTime = 0;
      }
    }
  }
  function updateView() {
    const {repoAuth} = document.documentElement.dataset;
    const visible = (!repoAuth || repoAuth === 'ready') &&
      dashboard.matches('.home-mode:not(.opening):not([inert]):not([hidden]):not([data-launching])') &&
      !document.fullscreenElement && !document.querySelector('dialog[open]');
    const showSnow = visible && theme === 'christmas';
    if (showSnow && !snow.childElementCount) {
      snow.append(...snowTiles.map(layer));
    }
    if (snow.hidden === showSnow) snow.hidden = !showSnow;
    if (showSnow) syncMotion();
    if (theme === 'newyear' && !fireworks) fireworks = createFireworks(dashboard);
    fireworks?.show(visible && theme === 'newyear' && !document.hidden && document.documentElement.dataset.repoSurfaceHidden !== 'true');
  }

  const observer = new MutationObserver(updateView);
  function seasonAt(now) {
    if (now.getMonth() === 11) return 'christmas';
    if (now.getMonth() === 0 && now.getDate() === 1) return 'newyear';
    return 'standard';
  }
  const themes = ['standard', 'christmas', 'newyear'];
  // A manual choice survives reloads in this calendar period only. In
  // particular, a December preview cannot suppress either midnight handoff.
  const period = now => now.getFullYear() + ':' + seasonAt(now) + ':';
  function syncState(now) {
    const next = seasonAt(now);
    const saved = themes.find(name => choice === period(now) + name);
    let current = next;
    if (next === 'christmas' && !winterOn) current = 'standard';
    if (next === 'standard' && extraYear === String(now.getFullYear())) current = 'christmas';
    if (saved) current = saved;
    if (next === season && current === theme) return;
    season = next;
    theme = current;
    const seasonal = season !== 'standard', enabled = theme !== 'standard';
    if (seasonal) {
      const isNewYear = (enabled ? theme : season) === 'newyear';
      toggle.innerHTML = isNewYear ? burst : snowflake;
      toggle.classList.toggle('newyear', isNewYear);
      toggle.setAttribute('aria-label', isNewYear ? 'New Year fireworks' : 'Snowfall');
      if (!toggle.isConnected) mute.before(toggle);
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.title = (enabled ? 'Turn off ' : 'Turn on ') + (isNewYear ? 'New Year theme' : 'Christmas theme');
    } else toggle.remove();
    if (theme !== 'christmas' && season !== 'christmas') snow.remove();
    else if (!snow.isConnected) dashboard.querySelector('#atmosphere').after(snow);
    if (enabled) {
      observer.observe(document.documentElement, {attributeFilter: ['data-repo-auth','data-repo-surface-hidden']});
      observer.observe(document.body, {subtree: true, attributeFilter: ['open']});
      observer.observe(dashboard, {attributeFilter: ['class', 'inert', 'hidden', 'data-launching']});
    } else observer.disconnect();
    updateView();
    dispatchEvent(new CustomEvent('repo-winter-change', {detail:{theme, enabled, seasonal}}));
  }
  function setTheme(value) {
    if (!themes.includes(value)) return;
    const now = new Date();
    choice = period(now) + value;
    try { localStorage.setItem(selection, choice); } catch {}
    if (seasonAt(now) === 'christmas' && value !== 'newyear' && theme !== 'newyear') {
      winterOn = value === 'christmas';
      try { localStorage.setItem(preference, String(winterOn)); } catch {}
    }
    syncState(now);
  }
  window.repoWinter = Object.freeze({
    get enabled() { return theme !== 'standard'; },
    get seasonal() { return season !== 'standard'; },
    get theme() { return theme; },
    setTheme,
    setEnabled(value) {
      if (typeof value === 'boolean') setTheme(value ? (season === 'newyear' ? season : 'christmas') : 'standard');
    }
  });
  toggle.addEventListener('click', () => setTheme(theme === 'standard' ? season : 'standard'));
  addEventListener('storage', event => {
    if (![selection, preference, extra, null].includes(event.key)) return;
    if (event.key === null || event.key === preference) winterOn = event.newValue !== 'false';
    if (event.key === null || event.key === extra) extraYear = event.newValue;
    if (event.key === null || event.key === selection) choice = event.newValue;
    syncState(new Date());
  });

  // A launcher can stay open across both local season boundaries.
  let midnight;
  function checkSeason() {
    const now = new Date();
    syncState(now);
    updateView();
    clearTimeout(midnight);
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    midnight = setTimeout(checkSeason, tomorrow - now);
  }
  document.addEventListener('visibilitychange', checkSeason);
  document.addEventListener('fullscreenchange', updateView);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', syncMotion);
  addEventListener('repo-launcher-portal-visibility', syncMotion);
  addEventListener('focus', checkSeason);
  addEventListener('pageshow', checkSeason);
  checkSeason();
})();

;
(() => {
  'use strict';
  const content = document.getElementById('account-content');
  const winter = window.repoWinter;
  if (!content || !winter) return;

  function setting(name, title, description) {
    const row = document.createElement('label');
    const id = 'repo-' + name;
    row.className = 'account-settings-row account-winter-setting';
    row.innerHTML = `<span>
      <b id="${id}-label">${title}</b>
      <small id="${id}-description">${description}</small>
    </span>
    <button type="button" class="account-switch" id="${id}-theme" role="switch"
      aria-labelledby="${id}-label" aria-describedby="${id}-description"><span></span></button>`;
    const toggle = row.querySelector('button');
    toggle.addEventListener('click', () => winter.setTheme(winter.theme === name ? 'standard' : name));
    return {row, name, toggle};
  }

  const settings = [
    setting('christmas', 'Christmas theme', 'Snowfall and winter menu music'),
    setting('newyear', 'New Year theme', 'Fireworks and New Year menu music')
  ];
  function sync() {
    for (const {name, toggle} of settings) {
      toggle.setAttribute('aria-checked', String(winter.theme === name));
    }
  }
  window.addEventListener('repo-winter-change', sync);

  // The account menu replaces its tab contents on navigation and session refresh.
  function mount() {
    if (settings.every(({row}) => row.isConnected)) return;
    const music = content.querySelector('.account-settings-layout [data-mix="music"]');
    if (!music) return;
    sync();
    music.closest('.account-settings-row').after(...settings.map(({row}) => row));
  }
  new MutationObserver(mount).observe(content, {childList:true});
  mount();
})();

;
// Local midnight, including launchers left open across the holiday.
(() => {
  'use strict';
  const home = document.getElementById('dashboard');
  const wibsworth = home?.querySelector('#repo-wibsworth-launch');
  if (!wibsworth || document.getElementById('repo-new-year')) return;
  const clock = document.createElement('span');
  clock.id = 'repo-new-year';
  clock.setAttribute('aria-live', 'off');
  clock.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
    <path d="M10 1c.7 7 1.5 8 9 9-7.5 1-8.3 2-9 9-1-7-2-8-9-9 7-1 8-2 9-9Z" fill="currentColor"/>
    <path d="m19 13 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="currentColor"/>
    <circle cx="18.5" cy="3.5" r="1.2" fill="currentColor"/>
  </svg><b></b><span></span>`;
  const label = clock.querySelector('b'), value = document.createTextNode('');
  clock.lastElementChild.append(value);
  const digits = n => String(n).padStart(2, '0');
  let timeout;
  function update() {
    clearTimeout(timeout);
    const now = new Date(), december = now.getMonth() === 11;
    const celebrate = (now.getMonth() === 0 && now.getDate() === 1) || window.repoWinter?.theme === 'newyear';
    const counting = december && !celebrate;
    if (!counting && !celebrate) {
      clock.remove();
    } else {
      const year = now.getFullYear() + 1;
      const title = celebrate ? 'Happy New Year' : 'Until New Year ' + year + ' in your local time';
      if (clock.title !== title) {
        clock.title = title;
        label.textContent = celebrate ? title : String(year);
        clock.classList.toggle('celebrate', celebrate);
        if (celebrate) {
          value.data = '';
          clock.removeAttribute('role');
          clock.removeAttribute('aria-label');
        } else clock.setAttribute('role', 'timer');
      }
      if (counting) {
        const s = Math.ceil((new Date(year, 0, 1) - now) / 1000);
        const days = Math.floor(s / 86400);
        const hms = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(digits).join(':');
        const remaining = (days ? days + 'd ' : '') + hms;
        if (value.data !== remaining) {
          value.data = remaining;
          clock.setAttribute('aria-label', remaining + ' until New Year ' + year);
        }
      }
      if (!clock.isConnected) wibsworth.before(clock);
    }
    // An unfocused desktop launcher can still be visible. Only suspend
    // second-by-second updates when the dashboard is actually covered.
    const ticking = counting && !document.hidden && document.documentElement.dataset.repoSurfaceHidden !== 'true' && home.matches('.home-mode:not([inert])') &&
      !document.querySelector('dialog[open]');
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    timeout = setTimeout(update, ticking ? 1000 - now.getMilliseconds() : tomorrow - now);
  }
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {attributeFilter:['data-repo-surface-hidden']});
  observer.observe(home, {attributeFilter: ['class', 'inert']});
  observer.observe(document.body, {subtree: true, attributeFilter: ['open']});
  document.addEventListener('visibilitychange', update);
  addEventListener('repo-winter-change', update);
  addEventListener('focus', update);
  addEventListener('pageshow', update);
  update();
})();

})();
