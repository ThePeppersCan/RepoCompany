// The iframe API reports the stream's current resolution, but its quality setter
// is a no-op. Keep the native gear and its per-device quality preference.
// Saving resolution events as choices would overwrite HD on an SD clip.
const videoQuality = (() => {
  const root = document.documentElement;
  const button = document.createElement('button');
  button.id = 'studioQuality';
  button.type = 'button';
  button.hidden = true;
  button.setAttribute('aria-controls', 'studioQualityOptions');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-keyshortcuts', 'Q');
  const tip = document.createElement('div');
  tip.id = 'studioQualityOptions';
  tip.hidden = true;
  tip.setAttribute('role', 'region');
  tip.setAttribute('aria-label', 'Video quality');
  tip.innerHTML = '<output aria-live="polite"></output>' +
    '<span><strong>⚙ Settings → Quality</strong><span class="quality-detail"> in the video</span>' +
    '<small>Your choice carries over on this device.</small></span>' +
    '<button type="button" aria-label="Close quality help">Done</button>';
  $('studioCaptions').after(button);
  $('television').append(tip);
  const done = tip.querySelector('button');
  const output = tip.querySelector('output');
  const labels = {tiny:'144p', small:'240p', medium:'360p', large:'480p', hd720:'720p',
    hd1080:'1080p', hd1440:'1440p', hd2160:'2160p', hd2880:'2880p', hd4320:'4320p', highres:'HD'};
  let videoId = null;
  function report(value) {
    const label = Object.hasOwn(labels, value) ? labels[value] : '';
    button.textContent = label || 'Quality';
    button.title = (label ? 'Playing at ' + label + ' · ' : '') + 'Choose preferred quality in the video settings (Q)';
    button.setAttribute('aria-label', button.title);
    output.textContent = label || 'Quality';
  }
  function show(open, interactive = true) {
    if (open === !tip.hidden) return;
    if (open && (button.hidden || viewing.active())) return;
    tip.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    // controls is an initialization option. Only an explicit mode change
    // remounts the local embed. Source changes already run applyPlayback.
    if (interactive) {
      run(() => applyPlayback());
      (open ? done : button).focus({preventScroll:true});
    }
  }
  function source(id) {
    if (id === videoId) return;
    videoId = id;
    retryVideo.hidden = true;
    show(false, false);
    button.hidden = !id;
    root.classList.toggle('studio-youtube', !!id);
    report();
  }
  button.onclick = () => show(true);
  done.onclick = () => show(false);
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey ||
        event.target.closest?.('input,textarea,select,[contenteditable=true]') || document.querySelector('dialog[open]')) return;
    if ((!tip.hidden && event.key === 'Escape') ||
        (!button.hidden && !viewing.active() && event.key.toLowerCase() === 'q')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) show(tip.hidden);
    }
  }, true);
  new MutationObserver(() => {
    if (!tip.hidden && viewing.active()) show(false);
  }).observe(root, {attributes:true, attributeFilter:['class']});
  return {source, report, native: () => !tip.hidden};
})();
