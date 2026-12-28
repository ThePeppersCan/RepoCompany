// Home belongs in the hosted player even when the launcher supplies navigation.
// Use the portal's existing Collection action so the player remains mounted.
(() => {
  'use strict';
  const shell = window.frameElement?.closest('#repo-reparty');
  const target = shell?.querySelector('.repo-section-nav [data-nav="collection"]');
  const bar = document.querySelector('.ws-room-bar');
  if (!target || !bar) return;

  const home = document.getElementById('studioNav-collection') || document.createElement('button');
  home.id = 'studioNav-collection';
  home.type = 'button';
  home.title = 'Back to collection';
  home.setAttribute('aria-label', 'Home · Collection');
  home.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M3 10.25 12 3l9 7.25V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/></svg><span>Home</span>';
  home.onclick = () => target.click();
  bar.prepend(home);
  document.querySelector('#studioNav:empty')?.remove();
})();
