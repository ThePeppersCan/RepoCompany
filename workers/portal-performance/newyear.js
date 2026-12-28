// Local midnight, including launchers left open across the holiday.
(() => {
  'use strict';
  const home = document.getElementById('dashboard');
  const wibsworth = home?.querySelector('#repo-wibsworth-launch');
  if (!wibsworth || document.getElementById('repo-new-year')) return;
  const clock = document.createElement('span');
  clock.id = 'repo-new-year';
  clock.setAttribute('role', 'timer');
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
    if (document.hidden || document.documentElement.dataset.repoPortalVisible === 'false' ||
        !home.matches('.home-mode:not([inert])') || document.querySelector('dialog[open]')) return;
    const now = new Date(), december = now.getMonth() === 11;
    const first = now.getMonth() === 0 && now.getDate() === 1;
    if (!december && !first) {
      clock.remove();
    } else {
      const year = now.getFullYear() + Number(december);
      const title = first ? 'Happy New Year' : 'Until New Year ' + year + ' in your local time';
      if (clock.title !== title) {
        clock.title = title;
        label.textContent = first ? 'Happy' : String(year);
        clock.classList.toggle('celebrate', first);
      }
      if (first) {
        value.data = String(year);
        clock.setAttribute('aria-label', 'Happy New Year ' + year);
      } else {
        const s = Math.ceil((new Date(year, 0, 1) - now) / 1000);
        const days = Math.floor(s / 86400);
        const hms = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(digits).join(':');
        value.data = (days ? days + 'd ' : '') + hms;
        clock.setAttribute('aria-label', value.data + ' until New Year ' + year);
      }
      if (!clock.isConnected) wibsworth.before(clock);
    }
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    timeout = setTimeout(update, december ? 1000 - now.getMilliseconds() : tomorrow - now);
  }
  const observer = new MutationObserver(update);
  observer.observe(home, {attributeFilter: ['class', 'inert']});
  observer.observe(document.documentElement, {attributeFilter: ['data-repo-portal-visible']});
  observer.observe(document.body, {subtree: true, attributeFilter: ['open']});
  document.addEventListener('visibilitychange', update);
  addEventListener('pageshow', update);
  update();
})();
