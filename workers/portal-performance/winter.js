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

  // Paint one seamless repeat per depth. Only the two layer transforms animate.
  function layer(width, height, count, near) {
    const tile = document.createElement('canvas');
    tile.width = width * 1.5;
    tile.height = height * 1.5;
    const ctx = tile.getContext('2d');
    if (!ctx) return null;
    ctx.scale(1.5, 1.5);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#eefaff';
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.translate(10 + Math.random() * (width - 20), 10 + Math.random() * (height - 20));
      ctx.globalAlpha = (near ? .37 : .22) + Math.random() * .38;
      if (near && i < 8) {
        ctx.rotate(Math.random() * Math.PI);
        const r = 4 + Math.random() * 3;
        ctx.beginPath();
        for (let arm = 0; arm < 6; arm++) {
          ctx.moveTo(0, 0);
          ctx.lineTo(0, r);
          ctx.moveTo(-r * .24, r * .8);
          ctx.lineTo(0, r * .56);
          ctx.lineTo(r * .24, r * .8);
          ctx.rotate(Math.PI / 3);
        }
        ctx.stroke();
      } else {
        const r = (near ? 2.1 : 1.05) * (1 + Math.random());
        const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        light.addColorStop(0, '#fff');
        light.addColorStop(.42, '#e2f3ffda');
        light.addColorStop(1, '#d4eaff00');
        ctx.fillStyle = light;
        ctx.fillRect(-r, -r, r * 2, r * 2);
      }
      ctx.restore();
    }
    const sheet = document.createElement('div');
    sheet.style.setProperty('--fall', height + 'px');
    sheet.style.backgroundImage = 'url(' + tile.toDataURL() + ')';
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
      const far = layer(1360, 496, 95, false);
      const near = layer(1496, 648, 46, true);
      if (far && near) snow.append(far, near);
    }
    if (snow.hidden === showSnow) snow.hidden = !showSnow;
    if (showSnow) syncMotion();
    if (theme === 'newyear' && !fireworks) fireworks = createFireworks(dashboard);
    fireworks?.show(visible && theme === 'newyear' && !document.hidden);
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
      observer.observe(document.documentElement, {attributeFilter: ['data-repo-auth']});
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
