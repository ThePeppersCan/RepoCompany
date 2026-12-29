// Keep the portal's controllers, pinned artwork, launcher buttons and route history intact.
(() => {
  'use strict';
  const root = document.getElementById('dashboard');
  const home = document.getElementById('collection-scene');
  const scene = document.getElementById('open-scene');
  if (!root || !home || !scene || root.classList.contains('studio')) return;
  const find = selector => root.querySelector(selector);
  const stack = find('#case-stack');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation:portrait)');
  const node = (tag, name, parent) => {
    const el = document.createElement(tag);
    el.className = name;
    parent?.append(el);
    return el;
  };
  const button = (name, label, parent) => {
    const el = node('button', name, parent);
    el.type = 'button';
    el.setAttribute('aria-label', label);
    return el;
  };
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const backdrop = node('div', 'studio-light');
  backdrop.setAttribute('aria-hidden', 'true');
  root.prepend(backdrop);
  node('div', 'studio-surface', backdrop);
  node('div', 'studio-shade', backdrop);

  // The bottom print, its shadow and reflection share the moving case coordinate system.
  function finishStack() {
    if (!stack.lastElementChild) return;
    const bottom = stack.lastElementChild;
    const shadows = node('div', 'studio-contact');
    shadows.setAttribute('aria-hidden', 'true');
    for (const depth of ['far', 'cast', 'tight']) node('i', depth, shadows);
    const reflection = node('div', 'studio-reflection', shadows);
    reflection.append(bottom.querySelector('.case-spine').cloneNode(true));
    bottom.prepend(shadows);
    for (const layer of stack.children) {
      node('i', 'studio-edge', layer);
      node('i', 'studio-glint', layer.querySelector(':scope > .case-spine'));
    }
    stack.classList.add('studio-mounted');
  }
  if (stack.lastElementChild) finishStack();
  else {
    const mount = new MutationObserver(() => {
      if (!stack.lastElementChild) return;
      mount.disconnect();
      finishStack();
    });
    mount.observe(stack, {childList:true});
  }

  // Use a shared transform for every physical layer, including the original disc hit target.
  const mount = node('div', 'studio-mount');
  scene.querySelector('#booklet').before(mount);
  node('div', 'studio-rest', mount);
  const shell = find('.stage');
  const reflection = shell.cloneNode(false);
  reflection.classList.add('studio-bounce');
  mount.append(reflection, shell, ...scene.querySelectorAll(':scope > :is(.booklet,.clip,.case-aura,.disc-plane,.case-rim,.case-hit)'));
  const inspect = button('studio-inspect','View case art', find('.actions'));
  inspect.innerHTML = icon('M12 7c-3-2-5-2.5-10-2v14c5-.5 7 0 10 2 3-2 5-2.5 10-2V5c-5-.5-7 0-10 2v14')+'Case art';
  const book = button('studio-book','View booklet', mount);
  const cover = button('studio-cover','View cover artwork',find('.screenshots'));
  // Keep the button that the portal focuses after opening the case as its visible back link.
  const back = find('.close-case');
  const oldBack = find('.back');
  back.classList.add('back');
  back.innerHTML = icon('M20 12H4m7-7-7 7 7 7')+'Collection';
  oldBack.replaceWith(back);
  const heading = find('.screenshots h2');
  const caption = heading.textContent;
  function syncGame() {
    const soon = root.dataset.comingSoon === 'true';
    heading.textContent = soon ? 'Cover artwork' : caption;
    cover.hidden = !soon;
    if (soon && !cover.firstChild) {
      const art = node('img', '', cover);
      art.alt = '';
      art.src = find('.velmora-booklet-art image').href.baseVal;
      node('span','caption',cover).textContent = root.dataset.gameName;
    }
  }
  root.addEventListener('game-change',syncGame);
  if (root.dataset.openGame) syncGame();
  else cover.hidden = true;

  // Keep the full-resolution originals and their existing per-game print styling.
  const viewer = node('dialog','studio-viewer',root);
  viewer.setAttribute('aria-label','Case art');
  const bar = node('header','',viewer);
  const title = node('strong','',bar);
  const close = button('','Close case art',bar);
  close.innerHTML = icon('M6 6l12 12M6 18L18 6');
  const panel = node('div','studio-panel',viewer);
  const tools = node('footer','',viewer);
  const prev = button('','Previous artwork',tools);
  prev.innerHTML = icon('M15 5l-7 7 7 7');
  const label = node('span','',tools);
  label.setAttribute('aria-live','polite');
  const next = button('','Next artwork',tools);
  next.innerHTML = icon('M9 5l7 7-7 7');
  let media = 0;
  function fitArt() {
    const art = panel.firstChild;
    if (!viewer.open || !art || art.tagName === 'IMG') return;
    art.style.transform = 'scale('+Math.min(panel.clientWidth/art.offsetWidth, panel.clientHeight/art.offsetHeight)+')';
  }
  function showArt(index) {
    const soon = root.dataset.comingSoon === 'true';
    const total = soon ? 3 : 2;
    media = (index + total) % total;
    const source = media === 2 ? cover.firstChild : find(media ? '#disc-plane' : '#booklet');
    const art = source.cloneNode(true);
    art.removeAttribute('id');
    art.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    art.querySelector('.disc-spin')?.style.removeProperty('transform');
    art.setAttribute('role','img');
    if (media === 2) art.alt = root.dataset.gameName+' cover';
    panel.replaceChildren(art);
    title.textContent = root.dataset.gameName;
    label.textContent = ['Booklet','Disc art','Cover artwork'][media];
    if (!viewer.open) viewer.showModal();
    fitArt();
  }
  inspect.onclick = book.onclick = () => showArt(0);
  cover.onclick = () => showArt(2);
  prev.onclick = () => showArt(media-1);
  next.onclick = () => showArt(media+1);
  close.onclick = () => viewer.close();
  // Chrome can suppress the compatibility click immediately following a swipe.
  close.addEventListener('touchend', event => {
    const point = event.changedTouches[0];
    if (event.touches.length || !close.contains(document.elementFromPoint(point.clientX,point.clientY))) return;
    event.preventDefault();
    viewer.close();
  }, {passive:false});
  viewer.addEventListener('close', () => panel.replaceChildren());
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showArt(media + (event.key === 'ArrowRight' ? 1 : -1));
  });
  root.addEventListener('scene-change', () => { if (viewer.open) viewer.close(); });
  for (const area of [home, panel]) {
    let start;
    area.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
    area.addEventListener('touchend', e => {
      if (!start) return;
      const end = e.changedTouches[0], dx = end.clientX-start.clientX, dy = end.clientY-start.clientY;
      start = null;
      if (Math.abs(dx) < Math.max(45, Math.abs(dy))) return;
      if (area === panel) showArt(media + (dx < 0 ? 1 : -1));
      else find(dx < 0 ? '#next-case' : '#previous-case').click();
    }, {passive:true});
  }
  // On touch, focus otherwise selects the case *before* the controller handles its first tap.
  stack.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && e.target.matches('.case-select')) e.preventDefault();
  });
  function layout() {
    if (!innerWidth || !innerHeight) return;
    if (portrait.matches) {
      const scale = innerWidth / 900;
      root.style.setProperty('--studio-scale', scale);
      root.style.setProperty('--studio-height', Math.max(1720,innerHeight/scale)+'px');
    } else if (innerWidth <= 700) {
      // Keep the two scenes on one landscape canvas even on smaller phones.
      const scale = Math.min(innerWidth/1672,innerHeight/941);
      root.style.setProperty('--studio-scale',scale);
      root.style.setProperty('--studio-width',innerWidth/scale+'px');
      root.style.setProperty('--studio-height',innerHeight/scale+'px');
    }
    fitArt();
  }
  addEventListener('resize',layout);
  layout();
  root.classList.add('studio');
  if (!reduced.matches && root.classList.contains('home-mode') && stack.children.length) {
    home.animate([{opacity:0},{opacity:1}],{duration:280,easing:'ease-out'});
  }
})();
