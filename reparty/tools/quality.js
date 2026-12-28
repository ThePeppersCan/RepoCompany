// YouTube selects the stream adaptively. Size the iframe's rendering viewport
// and scale it back to the same on-screen rectangle without remounting it.
const videoQuality = (() => {
  const screen = $('screen');
  const button = document.createElement('button');
  button.id = 'studioQuality';
  button.type = 'button';
  button.className = 'icon-button dark';
  button.hidden = true;
  button.setAttribute('aria-label', 'Video quality for me');
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', 'studioQualityOptions');
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>';
  const menu = document.createElement('dialog');
  menu.id = 'studioQualityOptions';
  menu.setAttribute('aria-label', 'Video quality for me');
  menu.innerHTML = '<header>Video quality <output></output></header>' +
    '<button type="button" data-mode="auto" aria-pressed="true">Auto</button>' +
    '<button type="button" data-mode="higher" aria-pressed="false">Higher quality</button>' +
    '<button type="button" data-mode="saver" aria-pressed="false">Data saver</button>' +
    '<p>YouTube adapts to your screen and connection.</p>';
  $('studioCaptions').after(button, menu);
  let videoId = null, mode = 'auto';

  function resize() {
    const {clientWidth:w, clientHeight:h} = screen;
    if (!w || !h) return;
    const pixels = Math.min(h, w * 9 / 16) * window.devicePixelRatio;
    // Bound the rendering cost and respect YouTube's minimum 200px viewport.
    // Supersample even when the starting viewport is already 1080p.
    const scale = mode === 'higher' ? Math.max(1, Math.min(2, Math.max(4 / 3, 1080 / pixels), 3840 / w, 2160 / h))
      : Math.min(1, Math.max(200 / w, 200 / h, 360 / pixels));
    screen.style.setProperty('--studio-render', String(scale));
  }
  const size = new ResizeObserver(resize);
  function apply() {
    size.disconnect();
    if (videoId && mode !== 'auto') {
      screen.dataset.quality = mode;
      resize();
      size.observe(screen);
    } else {
      delete screen.dataset.quality;
      screen.style.removeProperty('--studio-render');
    }
    for (const option of menu.querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option.dataset.mode === mode));
    }
  }
  function close(restoreFocus = false) {
    if (!menu.open) return;
    menu.close();
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus({preventScroll:true});
  }
  button.onclick = () => {
    if (menu.open) return close();
    button.setAttribute('aria-expanded', 'true');
    menu.show();
    menu.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  menu.onclick = event => {
    const option = event.target.closest('button[data-mode]');
    if (!option) return;
    mode = option.dataset.mode;
    apply();
    close(true);
  };
  for (const event of ['pointerdown', 'focusin']) {
    document.addEventListener(event, e => {
      if (menu.open && !menu.contains(e.target) && !button.contains(e.target)) close();
    });
  }
  window.addEventListener('keydown', e => {
    if (menu.open && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close(true);
    }
  }, true);

  const labels = {tiny:'144p', small:'240p', medium:'360p', large:'480p', hd720:'720p',
    hd1080:'1080p', hd1440:'1440p', hd2160:'2160p', hd2880:'2880p', hd4320:'4320p', highres:'HD'};
  function report(value) {
    // Only announce resolutions actually reported by the provider.
    const current = labels[value] || '';
    menu.querySelector('output').textContent = current;
    button.title = 'Video quality for me' + (current ? ' · ' + current : '');
  }
  function source(id, leftRoom) {
    if (leftRoom) mode = 'auto';
    if (id === videoId) return;
    videoId = id;
    button.hidden = !videoId;
    close();
    report();
    apply();
  }
  return {source, report};
})();
