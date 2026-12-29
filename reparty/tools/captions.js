// Included in the room module by viewer-controls.cjs. Apply the viewer's choice when
// YouTube exposes a track and on playback start, including muted autoplay.
const captions = (() => {
  const button = document.createElement('button');
  button.id = 'studioCaptions';
  button.type = 'button';
  button.className = 'icon-button dark';
  button.hidden = button.disabled = true;
  button.setAttribute('aria-label', 'Subtitles for me');
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-keyshortcuts', 'V');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="M10 10a2.5 2.5 0 1 0 0 4m8-4a2.5 2.5 0 1 0 0 4"/></svg>';
  ($('studioPlaylist') || $('theatreToggle')).before(button);
  $('shortcutsDialog').querySelector('dl').insertAdjacentHTML('beforeend',
    '<dt><kbd>V</kbd></dt><dd>Toggle subtitles for me</dd>');

  let wanted = false, videoId = null;
  function render(reason) {
    const on = wanted && !reason;
    button.disabled = !!reason;
    button.title = reason || (on ? 'Turn off' : 'Turn on') + ' subtitles for me (V)';
    button.setAttribute('aria-pressed', String(on));
  }
  function source(id, leftRoom) {
    if (leftRoom) wanted = false;
    if (id === videoId) return;
    videoId = id;
    button.hidden = !videoId;
    render('Waiting for subtitles');
  }
  function sync() {
    if (!videoId || playerVideo !== videoId || !playerReady) return;
    const unavailable = 'Subtitles unavailable for this video';
    try {
      // cc_load_policy=0 alone still honours the provider's remembered
      // settings. Feature-detect the options the current embed exposes.
      const tracks = player.getOption?.('captions', 'tracklist');
      // Several embeds report an empty track list even while displaying
      // automatic captions. An empty list must never prevent turning them off.
      const canSwitch = player.loadModule && player.unloadModule;
      if (!canSwitch && !player.setOption) return render(unavailable);
      if (wanted) {
        player.loadModule?.('captions');
        const lang = navigator.language.split('-')[0];
        const track = tracks?.find(t => t.languageCode === lang) || tracks?.find(t => t.is_default)
          || tracks?.[0] || player.getOption?.('captions', 'track');
        player.setOption?.('captions', 'track', {languageCode: track?.languageCode || lang});
      } else {
        player.setOption?.('captions', 'track', {});
        player.unloadModule?.('captions');
      }
      render();
    } catch {
      // A provider without caption controls should still play normally.
      render(unavailable);
    }
  }
  button.onclick = () => {
    wanted = !wanted;
    sync();
    if (button.disabled) { wanted = false; notify(button.title); }
  };
  return {source, sync};
})();
