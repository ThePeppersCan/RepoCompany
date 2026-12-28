(() => {
  'use strict';
  const dashboard = document.getElementById('dashboard');
  const mute = dashboard?.querySelector('.repo-header-controls > button[data-audio]');
  if (!mute || window.repoWinter) return;

  const preference = 'repo-dashboard-snow';
  const extra = 'repo-dashboard-snow-offseason';
  let winterOn = true, extraYear = null, seasonal, enabled;
  try {
    winterOn = localStorage.getItem(preference) !== 'false';
    extraYear = localStorage.getItem(extra);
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
  const toggle = document.createElement('button');
  toggle.id = 'studio-snow-toggle';
  toggle.type = 'button';
  toggle.setAttribute('aria-label', 'Snowfall');
  const branch = 'M12 2v20M9 4.5l3 3 3-3M9 19.5l3-3 3 3';
  toggle.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24">
    <path d="${branch}"/><path d="${branch}" transform="rotate(60 12 12)"/>
    <path d="${branch}" transform="rotate(120 12 12)"/><path class="snow-off" d="M3 3l18 18"/>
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
    const visible = enabled && (!repoAuth || repoAuth === 'ready') &&
      dashboard.matches('.home-mode:not(.opening):not([inert]):not([hidden]):not([data-launching])') &&
      !document.fullscreenElement && !document.querySelector('dialog[open]');
    if (visible && !snow.childElementCount) {
      const far = layer(1360, 496, 95, false);
      const near = layer(1496, 648, 46, true);
      if (far && near) snow.append(far, near);
    }
    if (snow.hidden === visible) snow.hidden = !visible;
    if (visible) syncMotion();
  }

  const observer = new MutationObserver(updateView);
  const inSeason = now => now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() === 1);
  function syncState(now) {
    const winter = inSeason(now);
    const on = winter ? winterOn : extraYear === String(now.getFullYear());
    if (winter === seasonal && enabled === on) return;
    seasonal = winter;
    enabled = on;
    if (seasonal) {
      if (!toggle.isConnected) mute.before(toggle);
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.title = enabled ? 'Hide snow' : 'Show snow';
    } else toggle.remove();
    if (!enabled && !seasonal) snow.remove();
    else if (!snow.isConnected) dashboard.querySelector('#atmosphere').after(snow);
    if (enabled) {
      observer.observe(document.documentElement, {attributeFilter: ['data-repo-auth']});
      observer.observe(document.body, {subtree: true, attributeFilter: ['open']});
      observer.observe(dashboard, {attributeFilter: ['class', 'inert', 'hidden', 'data-launching']});
    } else observer.disconnect();
    updateView();
    dispatchEvent(new CustomEvent('repo-winter-change', {detail:{enabled, seasonal}}));
  }
  function setEnabled(value) {
    if (typeof value !== 'boolean') return;
    const now = new Date();
    if (inSeason(now)) {
      winterOn = value;
      try { localStorage.setItem(preference, String(value)); } catch {}
    } else {
      // Explicit off-season snow lasts until December. The next January 2
      // starts with snow off, independently of the usual winter preference.
      extraYear = value ? String(now.getFullYear()) : null;
      try {
        if (value) localStorage.setItem(extra, extraYear);
        else localStorage.removeItem(extra);
      } catch {}
    }
    syncState(now);
  }
  window.repoWinter = Object.freeze({
    get enabled() { return enabled; },
    get seasonal() { return seasonal; },
    setEnabled
  });
  toggle.addEventListener('click', () => setEnabled(!enabled));
  addEventListener('storage', event => {
    if (event.key !== preference && event.key !== extra && event.key !== null) return;
    if (event.key !== extra) winterOn = event.newValue !== 'false';
    if (event.key !== preference) extraYear = event.newValue;
    syncState(new Date());
  });

  // A launcher can stay open across both local season boundaries.
  let midnight;
  function checkSeason() {
    const now = new Date();
    syncState(now);
    syncMotion();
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
