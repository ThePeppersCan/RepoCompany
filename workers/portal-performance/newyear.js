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
    const ticking = counting && !document.hidden && home.matches('.home-mode:not([inert])') &&
      !document.querySelector('dialog[open]');
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0);
    timeout = setTimeout(update, ticking ? 1000 - now.getMilliseconds() : tomorrow - now);
  }
  const observer = new MutationObserver(update);
  observer.observe(home, {attributeFilter: ['class', 'inert']});
  observer.observe(document.body, {subtree: true, attributeFilter: ['open']});
  document.addEventListener('visibilitychange', update);
  addEventListener('repo-winter-change', update);
  addEventListener('focus', update);
  addEventListener('pageshow', update);
  update();
})();
