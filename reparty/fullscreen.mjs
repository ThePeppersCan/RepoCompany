// The portal owns its iframe, so it can enter native fullscreen even in the
// desktop shell where fullscreen requests from child frames are restricted.
export function createFullscreen(tv, button) {
  const embedded = window.frameElement;
  const target = embedded || tv;
  const owner = target.ownerDocument;
  const supported = !!(target.requestFullscreen || target.webkitRequestFullscreen) &&
    (owner.fullscreenEnabled ?? owner.webkitFullscreenEnabled ?? true);
  document.documentElement.classList.toggle('provider-fullscreen', !supported);
  const root = document.documentElement;
  const controls = tv.querySelector('.playback-controls');
  const icon = button.querySelector('path');
  const enterIcon = icon.getAttribute('d');
  let timer, holding = false, keyboard = false, pending = false, expanded = false;
  const native = () => (owner.fullscreenElement || owner.webkitFullscreenElement) === target;
  const active = () => expanded || native();
  function reveal() {
    if (!active()) return;
    tv.classList.remove('controls-asleep');
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!holding && !keyboard && !controls.matches(':hover')) tv.classList.add('controls-asleep');
    }, 1800);
  }
  function sync() {
    const on = active();
    if (on === root.classList.contains('video-fullscreen')) return;
    root.classList.remove('studio-idle');
    root.classList.toggle('video-fullscreen', on);
    root.classList.toggle('studio-expanded', expanded);
    const label = expanded ? 'Exit expanded player' : on ? 'Exit fullscreen' : 'Full screen';
    button.setAttribute('aria-label', label);
    button.title = label + ' (F)';
    icon.setAttribute('d', on ? 'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5' : enterIcon);
    clearTimeout(timer);
    holding = keyboard = false;
    tv.classList.remove('controls-asleep');
    if (on) {
      if (embedded) embedded.focus({preventScroll:true});
      button.focus({preventScroll:true});
      reveal();
    }
    else button.focus({preventScroll:true});
  }
  owner.addEventListener('fullscreenchange', sync);
  owner.addEventListener('webkitfullscreenchange', sync);
  tv.addEventListener('pointermove', () => { keyboard = false; reveal(); });
  let wakingTouch = false;
  tv.addEventListener('pointerdown', event => {
    wakingTouch = event.pointerType === 'touch' && tv.classList.contains('controls-asleep') && event.target.id === 'screenShield';
    holding = true; keyboard = false; reveal();
  });
  tv.addEventListener('click', event => {
    if (!wakingTouch) return;
    wakingTouch = false; event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  for (const event of ['pointerup','pointercancel','blur']) {
    window.addEventListener(event, () => { holding = false; reveal(); });
  }
  document.addEventListener('keydown', event => {
    keyboard = event.key === 'Tab' || (keyboard && controls.contains(document.activeElement));
    reveal();
  }, true);
  tv.addEventListener('focusin', reveal);
  // Keep Escape inside the video. When a shell passes Escape through, neither
  // the player settings nor the enclosing modal should consume the same key.
  function escape(event) {
    if (event.key !== 'Escape' || !active() || document.querySelector('dialog[open]')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!event.repeat) button.click();
  }
  window.addEventListener('keydown', escape, true);
  if (embedded) {
    owner.addEventListener('keydown', escape, true);
    const panel = embedded.closest('#repo-reparty');
    const reset = () => { if (active()) void toggle().catch(sync); };
    panel?.addEventListener('close', reset);
    window.addEventListener('pagehide', event => {
      if (event.persisted) return;
      panel?.removeEventListener('close', reset);
      owner.removeEventListener('keydown', escape, true);
      owner.removeEventListener('fullscreenchange', sync);
      owner.removeEventListener('webkitfullscreenchange', sync);
    });
  }
  async function toggle() {
    if (pending) return;
    pending = true;
    try {
      if (expanded) {
        expanded = false;
      } else if (native()) {
        await (owner.exitFullscreen || owner.webkitExitFullscreen).call(owner);
      } else {
        const enter = target.requestFullscreen || target.webkitRequestFullscreen;
        try {
          await enter.call(target);
        } catch (error) {
          // Some embedded browsers advertise fullscreen but reject the request.
          // Keep the stream mounted and offer a reversible full-window view.
          if (!target.isConnected || !supported || !target.getClientRects().length) throw error;
          expanded = !native();
        }
      }
    } finally {
      pending = false;
      sync();
    }
  }
  return {active, supported, toggle};
}
