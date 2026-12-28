(() => {
  'use strict';
  const content = document.getElementById('account-content');
  const winter = window.repoWinter;
  if (!content || !winter) return;

  function setting(name, title, description) {
    const row = document.createElement('label');
    const id = 'repo-' + name;
    row.className = 'account-settings-row account-winter-setting';
    row.innerHTML = `<span>
      <b id="${id}-label">${title}</b>
      <small id="${id}-description">${description}</small>
    </span>
    <button type="button" class="account-switch" id="${id}-theme" role="switch"
      aria-labelledby="${id}-label" aria-describedby="${id}-description"><span></span></button>`;
    const toggle = row.querySelector('button');
    toggle.addEventListener('click', () => winter.setTheme(winter.theme === name ? 'standard' : name));
    return {row, name, toggle};
  }

  const settings = [
    setting('christmas', 'Christmas theme', 'Snowfall and winter menu music'),
    setting('newyear', 'New Year theme', 'Fireworks and New Year menu music')
  ];
  function sync() {
    for (const {name, toggle} of settings) {
      toggle.setAttribute('aria-checked', String(winter.theme === name));
    }
  }
  window.addEventListener('repo-winter-change', sync);

  // The account menu replaces its tab contents on navigation and session refresh.
  function mount() {
    if (settings.every(({row}) => row.isConnected)) return;
    const music = content.querySelector('.account-settings-layout [data-mix="music"]');
    if (!music) return;
    sync();
    music.closest('.account-settings-row').after(...settings.map(({row}) => row));
  }
  new MutationObserver(mount).observe(content, {childList:true});
  mount();
})();
