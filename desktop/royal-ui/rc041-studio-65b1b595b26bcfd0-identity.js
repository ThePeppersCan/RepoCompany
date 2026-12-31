// One locally rendered 60 fps asset for the desktop shell and the portal.
// Never make opening a game depend on network, autoplay or a decoder callback.
(() => {
  'use strict';
  if (window.repoGlass) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = () => !document.hidden && document.documentElement.dataset.repoPortalVisible !== 'false';
  const duration = 2400;
  function create(host, speed = 1) {
    // The clip is only a frame source. Browsers shrink <video> with a fast
    // filter that leaves small marks jagged, so each frame is resampled here.
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const paint = canvas.getContext('2d', {willReadFrequently: true});
    video.className = 'rc-glass-source';
    canvas.className = 'rc-glass-clip';
    for (const node of [video, canvas]) node.setAttribute('aria-hidden','true');
    video.disablePictureInPicture = video.muted = video.defaultMuted = video.loop = video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('disableRemotePlayback','');
    const events = new AbortController();
    const opts = {signal: events.signal};
    let active = false, running = false, opaque = false, intro, remaining = 0, timer, since;
    function finish() {
      if (!intro || intro.done) return;
      intro.done = true;
      const done = intro.donePlaying;
      done();
    }
    let frame = null;
    function nextFrame() {
      if (frame !== null) return;
      frame = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    }
    function pause() {
      running = false;
      // Pausing a video leaves its frame callback pending for the next play.
      if (frame !== null) {
        if (video.requestVideoFrameCallback) video.cancelVideoFrameCallback(frame);
        else cancelAnimationFrame(frame);
        frame = null;
      }
      video.pause();
    }
    function draw() {
      frame = null;
      if (!running) return;
      nextFrame();
      if (video.readyState < 2) return;
      // Match the pixels on screen, including any scaling of the page around it.
      const box = host.getBoundingClientRect();
      const size = Math.min(704, Math.round(Math.max(box.width, box.height) * devicePixelRatio));
      if (!size) return;
      if (canvas.width !== size) canvas.width = canvas.height = size;
      else paint.clearRect(0, 0, size, size);
      paint.imageSmoothingQuality = 'high';
      paint.drawImage(video, 0, 0, size, size);
      if (host.classList.contains('rc-playing')) return;
      // A decoder without alpha would show a black tile. Keep the still instead.
      if (paint.getImageData(0, 0, 1, 1).data[3] > 8) { opaque = true; rest(); return; }
      host.classList.add('rc-playing');
    }
    function start() {
      if (opaque) return;
      if (!video.src) {
        video.src = '/rc041-studio-ca4f91dae7c5dc58-rc-glass.webm';
        host.append(video, canvas);
      }
      running = true;
      video.playbackRate = speed;
      nextFrame();
      video.play().catch(() => {}); // Static artwork stays visible if unsupported.
    }
    function rest() {
      pause();
      host.classList.remove('rc-playing');
      if (video.readyState && video.currentTime !== 0) video.currentTime = 0;
    }
    function sync() {
      if (timer) {
        clearTimeout(timer);
        timer = 0;
        remaining -= performance.now() - since;
      }
      const enabled = active && visible();
      const play = enabled && !reduced.matches;
      if (play) {
        video.loop = true;
        if (!running) start();
      } else if (active && !reduced.matches) {
        pause();
      } else if (running && visible() && !reduced.matches && host.checkVisibility?.()) {
        video.loop = false; // Finish the turn. Its last frame is the still mark.
      } else if (video.src) rest();
      if (enabled && intro && !intro.done) {
        since = performance.now();
        timer = setTimeout(finish, reduced.matches ? 0 : Math.max(0, remaining));
      }
    }
    video.addEventListener('ended',rest,opts);
    video.addEventListener('error', () => { pause(); host.classList.remove('rc-playing'); },opts);
    reduced.addEventListener('change',sync,opts);
    document.addEventListener('visibilitychange',sync,opts);
    window.addEventListener('repo-launcher-portal-visibility',sync,opts);
    return Object.freeze({
      setActive(on) { active=Boolean(on); sync(); },
      setVariant(name) { host.dataset.game = name; },
      setIntro(key, loops=1, donePlaying=()=>{}) {
        if (!key) { intro = null; sync(); return; }
        if (key===intro?.key) return;
        intro = {key, donePlaying, done:false};
        remaining = duration * Math.min(4, Math.max(1,loops)) / speed;
        if (video.readyState) video.currentTime=0;
        sync();
      },
      destroy() {
        active=false;
        events.abort();
        clearTimeout(timer);
        pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
        canvas.remove();
        host.classList.remove('rc-playing');
      }
    });
  }
  function attachHover(target,host=target) {
    let over=false, focus=false, rig=null;
    const update=()=>{
      if (over || focus) rig ??= create(host);
      rig?.setActive(over || focus);
    };
    target.addEventListener('pointerenter',e=>{over=e.pointerType!=='touch';update();});
    target.addEventListener('pointerleave',()=>{over=false;update();});
    target.addEventListener('pointercancel',()=>{over=false;update();});
    target.addEventListener('focus',()=>{focus=target.matches(':focus-visible');update();});
    target.addEventListener('blur',()=>{focus=false;update();});
  }
  window.repoGlass=Object.freeze({create,attachHover,duration});
  const shell=document.querySelector('.website-fallback .brand-motion');
  if (shell) window.repoBrandMotion=create(shell);
  const home=document.querySelector('#dashboard > .brand[role=img]');
  if(home) {
    home.tabIndex=0;
    home.classList.add('rc-identity');
    attachHover(home);
  }
})();

;
// The TV and Wibs keep their navigation hover poses. Both workspace openings
// now run the same film as the launcher at the existing short entrance cadence.
(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  function opening(kind, label) {
    let introduced=false, stop=()=>{};
    return {
      play(drawer) {
        stop();
        if (introduced || !drawer.open || reduced.matches || !window.repoGlass) return;
        introduced=true;
        const host=document.createElement('div');
        host.className='repo-'+kind+'-opening rc-logo-entry';
        host.tabIndex=-1;
        host.setAttribute('role','status');
        host.setAttribute('aria-label',label);
        const mark=document.createElement('div');
        mark.className='brand-motion';
        mark.setAttribute('aria-hidden','true');
        host.append(mark);
        const previous=document.activeElement;
        const siblings=Array.from(drawer.children,n=>[n,n.inert]);
        const motion=window.repoGlass.create(mark,2);
        for (const [n] of siblings)n.inert=true;
        if(kind==='wibs') drawer.dataset.wibsOpening='true';
        drawer.append(host);
        host.focus({preventScroll:true});
        const close=()=>finish(false);
        function finish(restore=true) {
          if (!host.parentNode) return;
          const focused=document.activeElement===host;
          drawer.removeEventListener('close',close);
          for(const [n,inert] of siblings)n.inert=inert;
          if(kind==='wibs')delete drawer.dataset.wibsOpening;
          motion.destroy();
          host.remove();
          if(restore && focused && drawer.open){
            const target=drawer.contains(previous)&&previous.getClientRects().length?previous:drawer.querySelector('iframe,.rc-channel,button');
            target?.focus?.({preventScroll:true});
          }
        }
        stop=close;
        drawer.addEventListener('close',close);
        motion.setIntro(kind,1,finish);
        motion.setActive(true);
      },
      stop() {stop();}
    };
  }
  window.repoOpening=opening;
})();
