(() => {
  'use strict';
  const content = document.getElementById('account-content');
  const winter = window.repoWinter;
  if (!content || !winter) return;

  const row = document.createElement('label');
  row.className = 'account-settings-row account-winter-setting';
  row.innerHTML = `<span>
    <b id="repo-christmas-label">Christmas theme</b>
    <small id="repo-christmas-description">Snowfall and winter menu music</small>
  </span>
  <button type="button" class="account-switch" id="repo-christmas-theme" role="switch"
    aria-labelledby="repo-christmas-label" aria-describedby="repo-christmas-description"><span></span></button>`;
  const toggle = row.querySelector('button');
  const sync = () => toggle.setAttribute('aria-checked', String(winter.enabled));
  toggle.addEventListener('click', () => winter.setEnabled(!winter.enabled));
  window.addEventListener('repo-winter-change', sync);

  // The account menu replaces its tab contents on navigation and session refresh.
  function mount() {
    if (row.isConnected) return;
    const music = content.querySelector('.account-settings-layout [data-mix="music"]');
    if (!music) return;
    sync();
    music.closest('.account-settings-row').after(row);
  }
  new MutationObserver(mount).observe(content, {childList:true});
  mount();
})();
