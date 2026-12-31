(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const menu = one('.menu');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reduce=()=>reduced.matches||root.hasAttribute('data-reduced');
  const nav = all('nav a');
  const sections = nav.map(link => one(link.hash));
  let scheduled = false;
  function track() {
    scheduled = false;
    root.classList.toggle('scrolled', window.scrollY > 12);
    let active = -1;
    sections.forEach((el, i) => {
      const box = el.getBoundingClientRect();
      if (box.top <= innerHeight * .4 && box.bottom > innerHeight * .4) active = i;
    });
    nav.forEach((link, i) => {
      if (link.hasAttribute('aria-current') === (active === i)) return;
      if (active === i) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  function refresh() {
    if (!scheduled) requestAnimationFrame(track);
    scheduled = true;
  }
  window.addEventListener('scroll',refresh,{passive:true});
  window.addEventListener('resize',refresh);
  refresh();

  function closeMenu() { menu.setAttribute('aria-expanded','false'); }
  menu.addEventListener('click',event => {
    const opening = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded',String(opening));
    if (opening && !event.detail) nav[0]?.focus({preventScroll:true});
  });
  matchMedia('(max-width:700px)').addEventListener('change',closeMenu);
  document.addEventListener('click',e => { if (!menu.contains(e.target)) closeMenu(); });
  document.addEventListener('focusin',e => { if (!e.target.closest('.mast')) closeMenu(); });
  document.addEventListener('keydown',e => {
    if (e.key !== 'Escape') return;
    if (menu.getAttribute('aria-expanded') === 'true') {
      e.preventDefault();closeMenu();menu.focus();
    } else if (root.classList.contains('launcher')) {
      e.preventDefault();parent.postMessage('sprout:close','*');
    }
  });

  // Show the actual Sprout New Tab backgrounds. No address field, history,
  // browsing session or user preferences are passed into this demonstration.
  const clock = one('time');
  function setTime() {
    const now=new Date();
    const time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    if (clock.textContent!==time) clock.textContent=time;
    clockTimer=setTimeout(setTime,60000-now.getSeconds()*1000-now.getMilliseconds());
  }
  const launcher = root.classList.contains('launcher');
  const canvas = one('canvas');
  const product = one('.product');
  const motion = one('.motion');
  let paused = false, leaving = false, hidden = false;
  let entered = !launcher, settled = !launcher || reduce();
  let scene, selected = 'aurora', clockTimer;
  // The original thumbnail is already under the canvas. Wait until both
  // reveals settle before preparing the first live frame.
  function startScene() {
    if (!entered || !settled || hidden || document.hidden || leaving || canvas.hidden) return;
    try {
      if (!scene) scene=window.SproutScene.mount(canvas,
        {scene:selected, motion:!reduce() && !paused, preview:true, speed:1, intensity:1, pauseIdle:true});
      else scene.update({scene:selected, motion:!paused && !reduce()});
    } catch {
      canvas.hidden=true;
      motion.hidden=true;
    }
  }
  function settle(e) {
    if (e.target!==product || e.animationName!=='arrive') return;
    settled=true;
    startScene();
  }
  product.addEventListener('animationend',settle);
  product.addEventListener('animationcancel',settle);
  function visibility() {
    const suspended = hidden || document.hidden || leaving;
    root.toggleAttribute('data-suspended',suspended);
    clearTimeout(clockTimer);
    scene?.suspend(suspended);
    if (suspended) return;
    setTime();
    startScene();
  }
  document.addEventListener('visibilitychange',visibility);
  visibility();
  if(launcher)window.addEventListener('message',event=>{
    if(event.source!==parent || leaving)return;
    switch(event.data) {
      case 'sprout:entered':
        entered=true;
        startScene();
        break;
      case 'sprout:hidden':
      case 'sprout:visible':
        hidden=event.data==='sprout:hidden';
        visibility();
        break;
      case 'sprout:reduce':
      case 'sprout:animate':
        root.toggleAttribute('data-reduced',event.data==='sprout:reduce');
        reflectMotion();
        break;
      case 'sprout:leaving':
        leaving=true;
        clearTimeout(clockTimer);
        scene?.destroy();
        for(const animation of document.getAnimations()){
          if(animation.timeline===document.timeline&&animation.playState==='running')animation.pause();
        }
        break;
    }
  });
  function reflectMotion() {
    root.classList.toggle('paused',paused);
    const label = paused ? 'Play animations' : 'Pause animations';
    motion.title = label;
    motion.setAttribute('aria-label',label);
    if (paused || reduce()) {
      settled=true;
      for (const animation of canvas.getAnimations()) animation.cancel();
      all('.waiting').forEach(el=>el.classList.remove('waiting'));
    }
    startScene();
  }
  motion.addEventListener('click',() => { paused = !paused; reflectMotion(); });
  reduced.addEventListener('change',reflectMotion);
  function selectScene(button) {
    if (selected === button.dataset.scene) return;
    selected=button.dataset.scene;
    all('[data-scene]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
    one('.newtab').style.backgroundImage='url("'+button.querySelector('img').src+'")';
    settled=true;
    startScene();
  }
  all('[data-scene]').forEach(button=>button.addEventListener('click',()=>selectScene(button)));

  const flowCopy=one('#explain');
  const flowText=flowCopy.textContent;
  flowCopy.setAttribute('aria-live','polite');
  all('[data-layout]').forEach(button=>button.addEventListener('click',()=>{
    if (button.getAttribute('aria-pressed')==='true') return;
    const standard=button.dataset.layout==='standard';
    one('.compare').classList.toggle('standard',standard);
    all('[data-layout]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
    flowCopy.textContent=standard
      ? 'Standard keeps your tabs in the top row and gives the address bar a separate row underneath, whatever the window size.'
      : flowText;
  }));

  if ('IntersectionObserver' in window) {
    // Long pages often leave the artwork entirely outside the viewport.
    // Keep the full display-rate sway while any of it is in view.
    const leaves = new IntersectionObserver(entries=>{
      for(const entry of entries) entry.target.style.animationPlayState=entry.isIntersecting?'':'paused';
    },{rootMargin:'80px'});
    all('.sprig').forEach(el=>leaves.observe(el));
  }
  if (!reduce() && 'IntersectionObserver' in window) {
    const show = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('waiting');
        show.unobserve(entry.target);
      }
    },{rootMargin:'0px 0px -4% 0px'});
    const belowFold=all('.reveal').filter(section=>section.getBoundingClientRect().top>innerHeight);
    for (const section of belowFold) {
      section.classList.add('waiting');
      show.observe(section);
    }
  }
})();
