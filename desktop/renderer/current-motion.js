// Current sign-in. The canvas and the Silk artwork share one coordinate space.
(() => {
  'use strict';
  const shell = document.querySelector('.website-fallback');
  const canvas = shell?.querySelector('.current-art .current-wave canvas');
  if (!canvas) return;

  const { sin, cos, PI, min, max } = Math;
  const W = 1586, H = 992;
  // Keep the plate's coordinates. Only the lower band contains moving silk.
  const top = H * .44, band = H - top;
  Object.assign(canvas.style, {position:'absolute', left:'0', top:'44%', width:'100%', height:'56%'});
  const idleMs = 1000/15, travelMs = 1000/30;
  const ridge = [540,603,642,677,738,780,763,769,795,845,892,918,922,939,955,962,963,950,935,918,901,888,891,900,898];
  function curve(u) {
    const a = max(0, min(23.99999, u * 24)), k = Math.floor(a), v = a - k;
    const l = ridge[max(k-1, 0)], m = ridge[k], n = ridge[k+1], r = ridge[min(k+2, 24)];
    return m + .5*v*(n-l + v*(2*l-5*m+4*n-r + v*(3*(m-n)+r-l)));
  }

  let ctx, mask, pendingImage, edge;
  let clock = 1.45, last = null, frame = null, timer = null, travel = null;
  let screen = shell.dataset.glide || 'login', state = shell.dataset.currentState;
  let running = false, intersecting = false, suspended = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Only the bright fibres in the underlying plate catch the broad reflections.
  // Read the pixels once, off the animation canvas, when sign-in is on screen.
  function loadMask() {
    if (mask || pendingImage) return;
    const image = pendingImage = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (image !== pendingImage) return;
      pendingImage = null;
      if (!running || !enabled()) return;
      const layer = document.createElement('canvas');
      layer.width = 1000;
      layer.height = Math.round(layer.width * band / W);
      const paint = layer.getContext('2d');
      if (!paint) return;
      paint.drawImage(image, 0, image.naturalHeight*.44, image.naturalWidth, image.naturalHeight*.56,
        0, 0, layer.width, layer.height);
      const pixels = paint.getImageData(0, 0, layer.width, layer.height);
      const b = pixels.data;
      for (let j = 0; j < b.length; j += 4) {
        b[j+3] = (.17*b[j] + .65*b[j+1] + .18*b[j+2] - 17) * 1.6;
        b[j] = 154;
        b[j+1] = 255;
        b[j+2] = 217;
      }
      paint.putImageData(pixels, 0, 0);
      mask = layer;
    };
    image.onerror = () => { if (pendingImage === image) pendingImage = null; };
    image.src = 'assets/current-silk.webp';
  }

  function bloom(x, y, rx, ry, strength, color, angle = 0) {
    if (strength <= .006) return;
    ctx.save();
    ctx.globalAlpha = min(1, strength);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, '#fbfff3');
    g.addColorStop(.09, color);
    g.addColorStop(.38, color + '63');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function reflections(t) {
    if (!mask) return;
    for (let k = 0; k < 3; k++) {
      const u = (((t+6)/10.1 + k/3) % 1)*1.45 - .225;
      const x = u*W, y = curve(u);
      const slope = Math.atan2(curve(u+.014)-curve(u-.014), .028*W);
      bloom(x, y, 330, 158, .79+.16*cos(t*.91+4*k), k === 0 ? '#f1ffcc' : '#71ff9f', slope);
      bloom(x-60, y, 118, 160, .55, '#d1ffda', .25);
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, top, W, band);
    ctx.globalCompositeOperation = 'source-over';
  }

  function sweep(now) {
    const p = max(0, (now-travel.start)/1050);
    if (p >= 1) { travel = null; return; }
    const u = travel.reverse ? 1-p : p;
    const x = u*W, y = curve(u), alpha = sin(PI*p);
    const tilt = Math.atan2(curve(u+.014)-curve(u-.014), .028*W);
    bloom(x, y, 210, 63, .49*alpha, '#85ffbe', tilt);
    bloom(x, y, 112, 5, .87*alpha, '#cfffdc', tilt);
    bloom(x, y, 25, 13, alpha, '#ffffe9', tilt);
  }

  // Project the two edges of a twisting second sheet, then shade its facets.
  // The same cross sections are reused for all the threads in a frame.
  const layers = [[0,1,.095],[0,.52,.073],[.77,1,.073],[0,.18,.094],[.9,1,.085],
    [0,.054,.13],[.958,1,.113],[.984,1,.17],[0,.018,.145]];
  const left = new Float64Array(196), right = new Float64Array(196), bend = new Float64Array(196);
  function glass(t) {
    const speed = t*.94, count = min(154, max(90, Math.ceil(canvas.width/7)));
    for (let k = 0; k <= count; k++) {
      const u = k/count, theta = u*11.4 - speed + .23*sin(7*u+speed*.86);
      const h = (.72+.21*sin(18*u-speed*.56))*54;
      const y = curve(u) + h*.72*sin(theta) - h*.28;
      const twist = theta*.57 + cos(8*u+speed*.35);
      const dz = h*sin(twist), dy = h*cos(twist);
      left[k] = (y-500-dy)*(2280/(2280+dz)) + 500;
      right[k] = (y-500+dy)*(2280/(2280-dz)) + 500;
      bend[k] = (right[k]-left[k])*.13*cos(u*14-speed);
    }
    function strip(p, q) {
      ctx.beginPath();
      const twist = sin(PI*p);
      for (let k = 0; k <= count; k++) {
        const y = left[k]*p + right[k]*(1-p) + bend[k]*twist;
        if (!k) ctx.moveTo(0, y);
        else ctx.lineTo(W*k/count, y);
      }
      if (q === undefined) return;
      for (let k = count; k >= 0; k--) ctx.lineTo(W*k/count, left[k]*q + right[k]*(1-q));
      ctx.closePath();
    }
    const phase = (t/8.8+.6) % 1;
    const light = ctx.createLinearGradient(0, 0, W, 0);
    for (let j = 0; j <= 24; j++) {
      const u = j/24;
      const alpha = .18+.66*(.5+.5*cos((u-phase)*4*PI))**4+.12*(.5+.5*sin(16*u+speed));
      light.addColorStop(u, 'rgba(96,253,155,' + alpha + ')');
    }
    ctx.fillStyle = ctx.strokeStyle = light;
    ctx.lineJoin = 'round';
    for (const [p, q, opacity] of layers) {
      strip(p, q);
      ctx.globalAlpha = opacity;
      ctx.fill();
    }
    for (let k = 0; k < 2; k++) {
      strip(k);
      ctx.lineWidth = 1.45; ctx.globalAlpha = .73; ctx.stroke();
      ctx.lineWidth = 4.7; ctx.globalAlpha = .15; ctx.stroke();
      ctx.lineWidth = 11.5; ctx.globalAlpha = .053; ctx.stroke();
    }
    ctx.lineWidth = .64;
    ctx.globalAlpha = .2;
    for (let k = 1; k < 15; k++) {
      strip(.5+.48*sin(.7*k+.38*speed));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function glints(t) {
    for (let j = 0; j < 2; j++) {
      const u = ((t/9.7+.49*j+.44) % 1)*1.12-.06;
      const x = u*W, y = curve(u);
      const tilt = Math.atan2(curve(u+.008)-curve(u-.008), 25.38);
      const power = .7+.28*sin(t*1.66+u*13);
      bloom(x, y, 95, 66, .36*power, '#89ffb5', tilt);
      bloom(x, y, 70, 4, .82*power, '#ddffbb', tilt);
      bloom(x, y, 18, 9, power, '#ffffdf', tilt);
    }
    ctx.fillStyle = '#d0ffd4';
    for (let k = 0; k < 102; k++) {
      const j = k*47.881;
      const f = (k*.731+t*(.037+.012*cos(j))) % 1;
      const u = (k*.178321+t*(.014+.004*sin(j))) % 1;
      const x = u*W, y = curve(u)-f*(90+68*cos(j*13))+35*sin(j+f*3);
      const alpha = (.56+.44*sin(t*2.08+j))*sin(f*PI)**2;
      const size = 1.18+1.22*(.53+.46*sin(7*j));
      ctx.globalAlpha = .75*alpha;
      ctx.fillRect(x, y, size*.83, size*.83);
      if (k % 4 === 0) bloom(x, y, size*4, size*4, .44*alpha, '#81ffb4');
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    if (!running) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = min(devicePixelRatio || 1, 2, 1120/w, Math.sqrt(420000/(w*h)));
    const width = max(1,Math.floor(w*ratio)), height = max(1,Math.floor(h*ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(width/W, 0, 0, height/band, 0, -top*height/band);
    // Feather the crop inside the canvas so no extra compositing layer is needed.
    edge = ctx.createLinearGradient(0, top, 0, top+80);
    edge.addColorStop(0, '#000');
    edge.addColorStop(1, '#0000');
  }
  function requestFrame() {
    timer = null;
    if (running && frame === null) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = null;
    if (!running) return;
    if (edge) {
      if (last !== null) clock += min(90, now-last)/1000;
      last = now;
      ctx.clearRect(0, 0, W, H);
      reflections(clock);
      glass(clock);
      glints(clock);
      if (travel) sweep(now);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = edge;
      ctx.fillRect(0, top, W, 80);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Sleep between paints, then align the next paint with a display refresh.
    const wait = (travel ? travelMs : idleMs) - (performance.now()-now) - 8;
    if (wait > 0) timer = setTimeout(requestFrame, wait);
    else requestFrame();
  }

  function enabled() {
    return !suspended && !document.hidden && !reduced.matches && intersecting &&
      !shell.hidden && shell.dataset.current === 'true' && shell.dataset.phase !== 'updating' &&
      shell.dataset.gameLoading !== 'true' && document.documentElement.dataset.repoPortalVisible !== 'false';
  }
  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    if (timer !== null) clearTimeout(timer);
    running = false;
    timer = frame = last = travel = edge = null;
    if (pendingImage) {
      pendingImage.onload = pendingImage.onerror = null;
      pendingImage.removeAttribute('src');
      pendingImage = null;
    }
    mask = null;
    if (ctx && canvas.width) canvas.width = canvas.height = 0;
  }
  function sync() {
    const nextScreen = shell.dataset.glide || 'login', nextState = shell.dataset.currentState;
    const changed = nextScreen !== screen || (nextState === 'success' && state !== nextState);
    screen = nextScreen;
    state = nextState;
    if (!enabled()) { stop(); return; }
    if (running) {
      if (changed) {
        travel = {start:performance.now(), reverse:screen === 'login' && state !== 'success'};
        if (timer !== null) clearTimeout(timer);
        requestFrame();
      }
      return;
    }
    ctx ??= canvas.getContext('2d');
    if (!ctx) return;
    running = true;
    resize();
    loadMask();
    requestFrame();
  }
  const visibility = new IntersectionObserver(entries => {
    intersecting = entries[entries.length-1].isIntersecting;
    sync();
  });
  const sizes = new ResizeObserver(resize);
  const states = new MutationObserver(sync);
  visibility.observe(canvas);
  sizes.observe(canvas);
  states.observe(shell, { attributeFilter: ['hidden', 'data-current', 'data-current-state', 'data-glide', 'data-phase', 'data-game-loading'] });
  const events = new AbortController();
  const opts = { signal: events.signal };
  reduced.addEventListener('change', sync, opts);
  document.addEventListener('visibilitychange', sync, opts);
  window.addEventListener('repo-launcher-portal-visibility', sync, opts);
  window.addEventListener('resize', resize, opts);
  window.addEventListener('pageshow', () => { suspended = false; sync(); }, opts);
  window.addEventListener('pagehide', event => {
    suspended = true;
    stop();
    if (event.persisted) return;
    events.abort();
    visibility.disconnect();
    sizes.disconnect();
    states.disconnect();
  }, opts);
})();
