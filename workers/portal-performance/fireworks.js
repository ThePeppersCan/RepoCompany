// Two small transparent canvases live behind the shelf. Each shell has its
// own local clock so resuming the launcher never replays missed explosions.
function createFireworks(dashboard) {
  const sky = document.createElement('div');
  sky.id = 'studio-fireworks';
  sky.setAttribute('aria-hidden', 'true');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');
  const width = 420, height = 520;
  const ratio = Math.min(1.5, Math.max(1, devicePixelRatio));
  const tau = Math.PI * 2;
  // Time of bloom, landscape and portrait positions, radius and palette.
  // Leave the game logo, description, and the header controls in shadow.
  // Space blooms on each alternating canvas at least four seconds apart,
  // including the last and first, so the full ascent and fade always fit.
  const score = [
    [0,    39, 21, 17, 18, 139, 0],
    [.73,  27, 16, 83, 20,  78, 1],
    [4.03, 57, 12, 76, 15, 121, 2],
    [7.22, 43, 36, 15, 41, 108, 1],
    [8.05, 96, 28, 91, 36, 140, 0],
    [11.23,28, 18, 25, 15, 112, 2],
    [13.86,45, 17, 87, 16, 154, 0],
    [15.24,35, 26,  9, 26,  71, 2],
    [17.88,97, 34, 88, 42, 130, 1],
    [20.8, 37, 19, 19, 16, 126, 2],
    [21.9, 54, 14, 80, 19,  90, 0]
  ];
  const period = 25.92;
  const colors = ['#ffc271', '#b5d9ff', '#ffad94', '#fff6d7'];
  // Reuse the same luminous falloff for every spark, at several scales.
  const lights = colors.map(color => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 96;
    const c = sprite.getContext('2d');
    if (!c) return null;
    const glow = c.createRadialGradient(48,48,0,48,48,48);
    glow.addColorStop(0, '#fffce9');
    glow.addColorStop(.105, color + 'ee');
    glow.addColorStop(.23, color + '68');
    glow.addColorStop(.48, color + '23');
    glow.addColorStop(1, color + '00');
    c.fillStyle = glow;
    c.fillRect(0, 0, 96, 96);
    return sprite;
  });
  function shell() {
    const canvas = document.createElement('canvas');
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(ratio, 0, 0, ratio, 210*ratio, 190*ratio);
    ctx.globalCompositeOperation = 'lighter';
    sky.append(canvas);
    let current, stars;
    function light(x,y,size,tint,alpha) {
      if (alpha < .012) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(lights[tint], x-size/2, y-size/2, size, size);
    }
    function prepare(cue) {
      current = cue;
      const [,x,y,mx,my,radius,tint] = cue;
      canvas.style.left = (portrait.matches ? mx : x) + '%';
      canvas.style.top = (portrait.matches ? my : y) + '%';
      // Evenly spaced directions on a sphere, projected into the scene.
      // Velocities, lifetimes and tiny offsets vary between individual stars.
      const count = Math.round(radius * .68);
      stars = Array.from({length:count}, (_,i) => {
        const z = (2*i+1)/count-1;
        const angle = i*2.39996 + cue[0] + Math.random()*.09;
        const speed = radius * Math.sqrt(1-z*z) * (.85+Math.random()*.25);
        return {
          x:Math.cos(angle)*speed, y:Math.sin(angle)*speed,
          gravity:12+Math.random()*9, size:5.2+Math.random()*6.4,
          life:1.32+Math.random()*1.55, phase:Math.random()*tau, trail:.27+Math.random()*.39,
          tint:i%5===0 ? 3 : tint
        };
      });
    }
    function paint(cue, age) {
      if (cue !== current) prepare(cue);
      ctx.clearRect(-210,-190,width,height);
      const tint = cue[6];
      if (age < 0) {
        // A single fine ascending ember slows just before opening.
        for (let i=0; i<24; i++) {
          const t = -age+i*.009;
          const a = Math.max(0,Math.min(1,(.92-t)*2.8));
          light(32*t*t+Math.sin(14*t)*.8, 149*t+134*t*t, i ? 5 : 14, 0, a*(i ? .42*(1-i/24) : .87));
        }
        return;
      }
      const open = 1-Math.exp(-age*2.35);
      const bloom = Math.exp(-age*5.8);
      light(0,0,285+open*125,tint,.18*bloom+.095*Math.exp(-age*1.45));
      light(0,0,32+open*60,3,.48*bloom);
      for (const star of stars) {
        const life = age/star.life;
        if (life >= 1) continue;
        const intensity = Math.min(1,(1-life)*1.7) * (.8+.2*Math.sin(star.phase+age*11));
        const x = star.x*open+age*age*2;
        const y = star.y*open+age*age*star.gravity;
        // Drag shortens the trails as the stars slow down. Light fragments
        // detach and drift downward along the older part of the trajectory.
        const tail = Math.min(age,star.trail);
        ctx.lineWidth = .7;
        ctx.strokeStyle = colors[star.tint];
        ctx.beginPath();
        ctx.moveTo(x,y);
        for (let j=1; j<=8; j++) {
          const t = age-tail*j/8;
          const progress = 1-Math.exp(-t*2.35);
          const tx = star.x*progress+t*t*2;
          const ty = star.y*progress+t*t*star.gravity;
          if (j===3 || j===6) {
            ctx.lineTo(tx,ty);
            ctx.globalAlpha = intensity*(j===3 ? .44 : .18);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(tx,ty);
          }
          light(tx,ty,star.size*.68,star.tint,intensity*(1-j/9)*.61);
        }
        light(x,y,star.size,star.tint,intensity*.94);
      }
    }
    return {canvas, paint, reposition() { current = null; }};
  }
  const layers = [shell(), shell()];
  if (layers.includes(null) || lights.includes(null)) return {show() {}};
  let running = false, start, frame, wake, last;
  function draw(now) {
    if (!running) return;
    if (!reduced.matches && now-last < 31) {
      frame = requestAnimationFrame(draw);
      return;
    }
    last = now;
    const elapsed = reduced.matches ? 1.05 : (now-start)/1000;
    let next = period, active = 0;
    for (const [i,cue] of score.entries()) {
      const age = (elapsed-cue[0]+period+.92)%period-.92;
      if (age < 2.95) {
        active |= 1 << (i%2);
        layers[i%2].paint(cue,age);
        next = 0;
      } else next = Math.min(next,period-age-.92);
    }
    for (const [i,layer] of layers.entries()) {
      const visible = !!(active & (1 << i));
      if (layer.canvas.hidden === visible) layer.canvas.hidden = !visible;
    }
    if (reduced.matches) return;
    if (next > 0) wake = setTimeout(()=>{ frame=requestAnimationFrame(draw); },next*1000);
    else frame = requestAnimationFrame(draw);
  }
  function refresh() {
    clearTimeout(wake);
    cancelAnimationFrame(frame);
    for (const layer of layers) layer.reposition();
    last = -Infinity;
    if (running) draw(performance.now());
  }
  reduced.addEventListener('change',refresh);
  portrait.addEventListener('change',refresh);
  return {
    show(visible) {
      if (visible === running) return;
      running = visible;
      if (visible) {
        start ??= performance.now()-45;
        dashboard.querySelector('#atmosphere').after(sky);
      } else sky.remove();
      refresh();
    }
  };
}
