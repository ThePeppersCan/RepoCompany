// Ten minutes to level 2. Squaring completed levels keeps early nights rewarding
// and makes level 100 a long-term milestone without introducing a final level.
export function watchLevel(milliseconds) {
  const time = Math.max(0, Number(milliseconds) || 0);
  const steps = Math.floor(Math.sqrt(time / 600000));
  const floor = steps * steps * 600000;
  const span = (2 * steps + 1) * 600000;
  return { level: steps + 1, fraction: (time - floor) / span };
}

const hues = [[1, 159], [10, 180], [25, 210], [45, 252], [65, 291], [85, 341], [100, 403]];
export function levelHue(level) {
  if (level >= 100) return (403 + 1.6 * (level - 100)) % 360;
  const index = hues.findIndex(([at]) => at > level);
  const [start, from] = hues[index - 1], [end, to] = hues[index];
  return from + (to - from) * (level - start) / (end - start);
}

export function createWatchClock(read, send, receive) {
  let viewer = crypto.randomUUID(), sequence = 0, previous, pendingMs = 0;
  let lastSent = -Infinity, epoch = 0, chain = Promise.resolve();
  function dispatch(state, elapsed) {
    const ticket = epoch, session = viewer, order = ++sequence;
    const job = async () => {
      try {
        const rows = await send(state, session, Math.floor(elapsed), order);
        if (ticket === epoch && read()?.room === state.room) receive(rows);
      } catch { /* A lost acknowledgement must never replay earned time. */ }
    };
    chain = chain.then(job);
  }
  function finish() {
    if (previous?.active) dispatch({...previous,active:false},pendingMs);
    epoch++; previous = null; pendingMs = 0; lastSent = -Infinity;
    viewer = crypto.randomUUID(); sequence = 0;
  }
  function sample() {
    const now = performance.now(), current = read();
    if (!current) { if (previous) finish(); return; }
    const same = previous && previous.room === current.room && previous.item === current.item;
    const elapsed = previous ? now - previous.at : 0;
    if (previous && !same) {
      if (previous.active) dispatch({...previous,active:false},pendingMs);
      pendingMs = 0;
    }
    if (same && previous.active && elapsed <= 4000) pendingMs += elapsed;
    const changed = !same || previous.active !== current.active;
    previous = {...current,at:now};
    if (!changed && now-lastSent < 15000) return;
    dispatch(current,pendingMs);
    pendingMs = 0; lastSent = now;
  }
  return {sample,finish};
}

// The same portrait moves between the toolbar and the people dialog. Keep its
// decoration outside the avatar, whose contents change when a photo arrives.
const portraits = new WeakMap();
export function levelMeter(portrait) {
  const meter = document.createElement('div');
  meter.className = 'watch-level';
  meter.innerHTML = '<div class="level-caption"><span>Level <b></b></span><small></small></div>' +
    '<div class="level-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div>';
  if (portrait) {
    const ring = document.createElement('span');
    ring.className = 'watch-ring';
    ring.setAttribute('aria-hidden', 'true');
    // Leave sixty degrees for the level. Both ends of this arc stay clear of
    // the number even at 99%. The tip starts at the same point as the path.
    const arc = 'd="M35 4.947 A22 22 0 1 1 13 4.947" pathLength="100"';
    ring.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round">' +
      '<path class="orbit-track" ' + arc + '/>' +
      '<path class="orbit-progress" ' + arc + '/>' +
      '<g class="orbit-tip"><circle cx="35" cy="4.947" r="3.3" fill="currentColor" opacity=".24"/>' +
      '<circle cx="35" cy="4.947" r="1.4" fill="#fffdf3"/></g>' +
      '<g class="orbit-dust" fill="currentColor"><path d="M45.2 18.1 A22 22 0 0 1 46 24" stroke="currentColor" stroke-width=".8" fill="none" opacity=".52"/>' +
      '<circle cx="46" cy="24" r="1.1"/><circle cx="45.2" cy="19" r=".77" opacity=".8"/>' +
      '<circle cx="45" cy="16.3" r=".62" opacity=".6"/><circle cx="42.8" cy="14" r=".52" opacity=".4"/>' +
      '<circle cx="2.3" cy="25" r=".6" opacity=".55"/></g></svg>' +
      '<b></b>';
    ring.hidden = meter.hidden = true;
    portrait.append(ring);
    portraits.set(meter, ring);
  }
  return meter;
}

export function paintLevel(meter, milliseconds, name) {
  const {level, fraction} = watchLevel(milliseconds);
  const percent = Math.floor(fraction * 100);
  const hue = levelHue(level).toFixed(1);
  meter.style.setProperty('--level-hue', hue);
  meter.style.setProperty('--level-fill', (fraction * 100).toFixed(3) + '%');
  meter.querySelector('b').textContent = level.toLocaleString();
  meter.querySelector('small').textContent = percent + '%';
  const rail = meter.querySelector('[role=progressbar]');
  rail.setAttribute('aria-label', name + ' watch level ' + level);
  rail.setAttribute('aria-valuenow', String(percent));
  rail.setAttribute('aria-valuetext', percent + '% towards level ' + (level + 1));
  meter.title = 'Level ' + level + ' · ' + percent + '% towards level ' + (level + 1);
  const ring = portraits.get(meter);
  if (ring) {
    // A new level starts at zero. Do not animate a full gauge backwards.
    const number = ring.querySelector('b');
    const reset = !ring.hidden && Number(number.textContent) !== level;
    ring.classList.toggle('level-reset', reset);
    meter.classList.toggle('level-reset', reset);
    ring.style.setProperty('--level-hue', hue);
    ring.style.setProperty('--earned', fraction.toFixed(6));
    number.textContent = String(level);
    ring.parentElement.title = name + ' · ' + meter.title;
    ring.hidden = meter.hidden = false;
  }
  return level;
}

export function celebrate(person, level) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const origin = person.querySelector('.portrait-level-effect');
  if (!origin || !origin.getClientRects().length || document.hidden) return;
  const burst = document.createElement('span');
  burst.className = 'level-burst';
  burst.setAttribute('aria-hidden', 'true');
  burst.style.setProperty('--level-hue', levelHue(level));
  for (let i = 0; i < 9; i++) {
    const piece = document.createElement('i');
    const angle = (i + .5) * Math.PI / 9;
    piece.style.setProperty('--dx', Math.round(Math.cos(angle) * (24 + i % 3 * 5)) + 'px');
    piece.style.setProperty('--dy', -Math.round(Math.sin(angle) * (27 + i % 4 * 4)) + 'px');
    piece.style.setProperty('--spin', (i % 2 ? -1 : 1) * (55 + i * 13) + 'deg');
    piece.style.animationDelay = (i % 3 * 28) + 'ms';
    burst.append(piece);
  }
  origin.append(burst);
  setTimeout(() => burst.remove(), 1250);
}
