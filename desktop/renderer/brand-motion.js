// One locally rendered 60 fps asset for the desktop shell and the portal.
// Never make opening a game depend on network, autoplay or a decoder callback.
(() => {
  'use strict';
  if (window.repoGlass) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = () => !document.hidden && document.documentElement.dataset.repoPortalVisible !== 'false';
  const duration = 2400;
  function create(host, speed = 1) {
    const entry = host.closest?.('.website-fallback');
    const current = !!entry?.querySelector('.current-art');
    const idle = () => current && entry.dataset.current === 'true' && !intro;
    let nextTurn, alphaOK = false;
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
      clearTimeout(nextTurn);
      nextTurn = null;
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
      // The large login mark can be scaled by the compositor. Verify the
      // decoder's alpha channel once, then stop copying frames through JS.
      if (current) {
        if (video.readyState < 2) { nextFrame(); return; }
        if (!alphaOK) {
          canvas.width = canvas.height = 1;
          paint.drawImage(video,0,0,1,1,0,0,1,1);
          if (paint.getImageData(0,0,1,1).data[3] > 8) {opaque = true;rest();return;}
          alphaOK = true;
        }
        host.classList.add('rc-playing');
        return;
      }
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
        video.src = 'assets/rc-glass.webm';
        if (current) {
          video.classList.add('rc-glass-direct');
          host.append(video);
        } else host.append(video, canvas);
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
        video.loop = !idle();
        if (!running && !(idle() && nextTurn)) {
          clearTimeout(nextTurn);
          nextTurn = null;
          start();
        }
      } else if (active && !reduced.matches) {
        pause();
      } else if (!current && running && visible() && !reduced.matches && host.checkVisibility?.()) {
        video.loop = false; // Finish the turn. Its last frame is the still mark.
      } else if (video.src) rest();
      if (enabled && intro && !intro.done) {
        since = performance.now();
        timer = setTimeout(finish, reduced.matches ? 0 : Math.max(0, remaining));
      }
    }
    video.addEventListener('ended',()=>{
      rest();
      if (active && idle() && visible() && !reduced.matches) {
        nextTurn = setTimeout(()=>{ nextTurn=null; sync(); },8400);
      }
    },opts);
    if (current) entry.addEventListener('glide-change',()=>{
      if (!active || !idle() || running) return;
      clearTimeout(nextTurn);nextTurn=null;sync();
    },opts);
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
