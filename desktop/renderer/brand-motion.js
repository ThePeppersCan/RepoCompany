// One locally rendered 60 fps asset for the desktop shell and the portal.
// Never make opening a game depend on network, autoplay or a decoder callback.
(() => {
  'use strict';
  if (window.repoGlass) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = () => !document.hidden && document.documentElement.dataset.repoPortalVisible !== 'false';
  const duration = 2400;
  function create(host, speed = 1) {
    const video = document.createElement('video');
    video.className = 'rc-glass-clip';
    video.setAttribute('aria-hidden','true');
    video.disablePictureInPicture = video.muted = video.defaultMuted = video.loop = video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('disableRemotePlayback','');
    const events = new AbortController();
    const opts = {signal: events.signal};
    let active = false, running = false, intro, remaining = 0, timer, since, rewind;
    function finish() {
      if (!intro || intro.done) return;
      intro.done = true;
      const done = intro.donePlaying;
      done();
    }
    function start() {
      clearTimeout(rewind);
      if (!video.src) {
        video.src = 'assets/rc-glass.webm';
        host.append(video);
      }
      video.playbackRate = speed;
      video.play().catch(() => {}); // Static artwork stays visible if unsupported.
    }
    function pause() {
      video.pause();
      if (!active || reduced.matches) {
        host.classList.remove('rc-playing');
        clearTimeout(rewind);
        rewind = setTimeout(() => {
          if (!running && video.readyState) video.currentTime = 0;
        }, reduced.matches ? 0 : 170);
      }
    }
    function sync() {
      if (timer) {
        clearTimeout(timer);
        timer = 0;
        remaining -= performance.now() - since;
      }
      const enabled = active && visible();
      const play = enabled && !reduced.matches;
      if (running !== play) {
        running = play;
        if (play) start(); else pause();
      } else if (!play && (!active || reduced.matches) && host.classList.contains('rc-playing')) pause();
      if (enabled && intro && !intro.done) {
        since = performance.now();
        timer = setTimeout(finish, reduced.matches ? 0 : Math.max(0, remaining));
      }
    }
    video.addEventListener('playing', () => {
      if (running) host.classList.add('rc-playing');
    },opts);
    video.addEventListener('error', () => host.classList.remove('rc-playing'),opts);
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
        clearTimeout(rewind);
        clearTimeout(timer);
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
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
