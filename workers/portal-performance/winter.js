(() => {
  'use strict';
  const dashboard = document.getElementById('dashboard');
  const mute = dashboard?.querySelector('.repo-header-controls > button[data-audio]');
  if (!mute || document.getElementById('studio-snow-toggle')) return;

  const preference = 'repo-dashboard-snow';
  let enabled = true;
  try { enabled = localStorage.getItem(preference) !== 'false'; } catch {}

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

  function update() {
    const {repoPortalVisible, repoAuth} = document.documentElement.dataset;
    const visible = enabled && !document.hidden && repoPortalVisible !== 'false' &&
      (!repoAuth || repoAuth === 'ready') && dashboard.matches('.home-mode:not(.opening):not([inert]):not([data-launching])') &&
      !document.fullscreenElement && !document.querySelector('dialog[open]');
    if (visible && !snow.childElementCount) {
      const far = layer(1360, 496, 95, false);
      const near = layer(1496, 648, 46, true);
      if (far && near) snow.append(far, near);
    }
    snow.hidden = !visible;
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? 'Hide snow' : 'Show snow';
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(preference, String(enabled)); } catch {}
    update();
  });
  addEventListener('storage', event => {
    if (event.key === preference || event.key === null) {
      enabled = event.newValue !== 'false';
      if (toggle.isConnected) update();
    }
  });

  // A launcher can stay open across both local season boundaries.
  const observer = new MutationObserver(update);
  let midnight;
  function checkSeason() {
    const now = new Date();
    const winter = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() === 1);
    if (winter && !toggle.isConnected) {
      mute.before(toggle);
      dashboard.querySelector('#atmosphere').after(snow);
      observer.observe(document.documentElement, {attributeFilter: ['data-repo-portal-visible', 'data-repo-auth']});
      observer.observe(document.body, {subtree: true, attributeFilter: ['open']});
      observer.observe(dashboard, {attributeFilter: ['class', 'inert', 'data-launching']});
      document.addEventListener('fullscreenchange', update);
    } else if (!winter && toggle.isConnected) {
      observer.disconnect();
      document.removeEventListener('fullscreenchange', update);
      toggle.remove();
      snow.remove();
      snow.replaceChildren();
    }
    if (winter) update();
    clearTimeout(midnight);
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    midnight = setTimeout(checkSeason, tomorrow - now);
  }
  document.addEventListener('visibilitychange', checkSeason);
  addEventListener('pageshow', checkSeason);
  checkSeason();
})();
