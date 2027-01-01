// Settings for the account dialog. Account actions still bubble to account-menu,
// and the desktop preload and email service own their authenticated controls.
(() => {
  'use strict';
  const storageKey = 'repo-dashboard-reduced-motion';
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  let local = false;
  try { local = localStorage.getItem(storageKey) === 'true'; } catch {}
  const motion = new EventTarget();
  Object.defineProperty(motion, 'matches', { get: () => local || system.matches });
  function applyMotion() {
    document.documentElement.toggleAttribute('data-royal-reduced', motion.matches);
    motion.dispatchEvent(new Event('change'));
  }
  system.addEventListener('change', applyMotion);
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      local = event.newValue === 'true';
      applyMotion();
    }
  });
  applyMotion();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
  const drawings = {
    edit:'<path d="M15 5l4 4M4 16L16.7 3.3a2.82 2.82 0 0 1 4 4L8 20l-5 1Z"/>',
    camera:'<path d="M4 6h4l2-3h4l2 3h4q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/>',
    next:'<path d="m9 5 7 7-7 7"/>',
    arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
    tick:'<path d="m5 12 5 5 9-10"/>',
    binder:'<path d="M5 4h14v16H5zm4 0v16m3-11h4"/>',
    rsSpeaker:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
    rsNotes:'<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="5.8" cy="17" rx="3.2" ry="2.8"/><ellipse cx="16.8" cy="15" rx="3.2" ry="2.8"/>',
    rsCursor:'<path d="M4 3l6 17 2.4-7.3L20 10 4 3Zm9 10 7 7"/>',
    rsDisc:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.3"/><path d="M5.5 12A6.5 6.5 0 0 1 12 5.5m6.5 6.5a6.5 6.5 0 0 1-6.5 6.5"/>',
    rsTheme:'<rect x="2" y="4" width="20" height="14.5" rx="2.5"/><path d="M8 21h8M2 15l4-4 4 3 5-5 7 6"/><circle cx="8" cy="8" r="1"/>',
    rsUser:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2z"/>',
    rsPrivacy:'<path d="M12 2.5q5.5 3 8.5 3v6q0 6-8.5 10-8.5-4-8.5-10v-6q3 0 8.5-3Z"/><path d="M8.6 12l2.2 2.3 4.8-5"/>',
    rsEmail:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
    rsLogout:'<path d="M10 3H5a2 2 0 0 0-2 2v14q0 2 2 2h5m6-14 5 5-5 5M8 12h13"/>',
    rsHistory:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v5l3 2"/>',
    rsWave:'<path d="M3 10v4m4-9v14m5-17v20m5-15v10m4-8v6"/>',
  };
  const icon = (key,size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${drawings[key]}</svg>`;
  const sections = [['Audio','rsSpeaker'], ['Profile & appearance','rsTheme'], ['Privacy','rsPrivacy'], ['Account','rsUser']];
  const channels = [['music','Background music','rsNotes'], ['effects','Interface sounds','rsCursor'], ['disc','Disc sound','rsDisc']];
  const seasons = [['standard','Standard'], ['christmas','Christmas'], ['newyear','New Year']];
  const ticks = Array.from({length:51}, (_,i) =>
    `<path transform="rotate(${-135+i*5.4} 108 108)" d="M108 7 V${i%5 ? 12 : 17}"/>`
  ).join('');

  function knob([key,label,symbol]) {
    return `<div class="rs-meter" data-chan="${key}">
      <div class="rs-wheel" data-wheel="${key}">
        <svg viewBox="0 0 216 216" aria-hidden="true">
          <g stroke-width="1.4" stroke-linecap="round">${ticks}</g>
          <path d="M47.19 168.81 A86 86 0 1 1 168.81 168.81" class="rs-rail" pathLength="100"/>
          <path d="M47.19 168.81 A86 86 0 1 1 168.81 168.81" class="rs-level" pathLength="100"/>
          <circle class="rs-dot" fill="#fff6d4" cx="108" cy="22" r="6"/>
        </svg>
        <div class="rs-hub">${icon(symbol,25)}</div>
        <input type="range" min="0" max="100" step="5" data-mix="${key}" aria-label="${label}">
        <output data-output="${key}" aria-hidden="true"></output>
      </div>
      <h3>${label}</h3>
    </div>`;
  }
  function toggle(attr,label,on,disabled=false) {
    return `<button type="button" class="rs-switch" ${attr} role="switch" aria-label="${label}" aria-checked="${!!on}" ${disabled?'disabled':''}><i></i></button>`;
  }
  function row(attr,label,hint,on,disabled) {
    return `<div class="rs-item" data-toggle><div class="rs-desc">${label}<p>${hint}</p></div>${toggle(attr,label,on,disabled)}</div>`;
  }
  const action = (attr,label,key) => `<button type="button" class="rs-action" ${attr}>${icon(key)}<span>${label}</span>${icon('next',15)}</button>`;
  const nav = () => `<header class="rs-top"><h2>Settings</h2><nav class="rs-inhead" aria-label="Settings categories">
    ${sections.map(([title,key],index) => `<button type="button" class="rs-navbtn" data-sub="${index}">${icon(key,20)}<span data-label="${title}">${title}</span></button>`).join('')}
  </nav></header>`;

  function markup(state,games,dialog) {
    const profile = state.social?.profile;
    const username = state.character?.username || state.social?.username || '';
    const name = profile?.display_name || username;
    const initials = name.split(/[\s_-]+/).filter(Boolean).slice(0,2).map(s => s[0]).join('').toUpperCase();
    const image = `<span class="rs-portrait profile-initials" aria-hidden="true">${esc(initials)}${window.repoAvatar?.markup(profile?.avatar,name) || ''}${window.repoFrames?.markup(profile?.frame_id) || ''}${window.repoProfilePhotos?.markup(username,profile?.photo_version) || ''}</span>`;
    const offline = !!profile?.invisible;
    const presence = !profile ? '' : `<span class="rs-status ${offline?'rs-off':''}">${offline?'Offline':'Online'}</span>`;
    const person = `${image}<div class="rs-name"><b>${esc(name)}</b>${presence}</div>`;
    const activity = [...(state.social?.activity || [])].sort((a,b) => b.last_played-a.last_played);
    const catalog = [...games,...(window.demoLibrary?.games || [])];
    const game = catalog.find(g => g.id === profile?.current_game) || catalog.find(g => g.id === activity[0]?.game);
    const art = game && (window.repoGameBanners?.artwork(game.id) ||
      (games.includes(game) && game.image ? `<img src="original-case-assets/${esc(game.image)}" alt="" loading="lazy">` : ''));
    const activityLine = game && !offline ? `<div class="rs-activity">${art}<div><b>${esc(game.name)}</b><p>${profile?.current_game === game.id ? 'Playing now' : 'Recently played'}</p></div></div>` : '';
    const binder = dialog.querySelector('[role=tab][data-tab=binder]') ? action('data-binder="binder"','Open Binder','binder')+action('data-binder="slabs"','Slab binder','binder') : '';
    return `${nav()}
      <section class="rs-mix" data-panel="0" aria-label="Audio">
        <div class="rs-title"><h3>Audio mixer</h3><div class="rs-master" data-toggle>Sound ${toggle('data-mute','Dashboard sound',!window.dashboardAudio.preferences().muted)}</div></div>
        <canvas class="rs-signal" aria-hidden="true"></canvas>
        <div class="rs-knobs">${channels.map(knob).join('')}</div>
        <div class="rs-foot">
          <button class="rs-link rs-defaults" data-defaults="audio">${icon('rsHistory',17)} Restore defaults</button>
          <span class="rs-feedback" role="status"></span>
          <button class="rs-test" data-test>${icon('rsWave',18)} Test sound</button>
        </div>
      </section>
      <section class="rs-design" data-panel="1" aria-label="Edit profile &amp; appearance">
        <div class="rs-wide rs-customise">
          <div class="rs-title"><h3>Edit profile &amp; appearance</h3>
            <button type="button" class="rs-link" data-details>${icon('edit',16)} Profile details</button>
          </div>
          <div data-card-editor></div>
        </div>
        <div class="rs-wide rs-details" tabindex="-1">
          <div class="rs-title"><h3>Profile details</h3></div>
          ${profile ? `<form id="account-profile-form" class="rs-profile">
            <div class="rs-fields">
              <label>Display name<input required name="name" autocomplete="nickname" maxlength="24" value="${esc(name)}"></label>
              <label>Profile line<textarea name="bio" maxlength="100" rows="2">${esc(profile.bio)}</textarea></label>
            </div>
            <div class="rs-save-row">
              <span class="rs-hint">Sign-in username <b>@${esc(username)}</b></span>
              <span role="status" id="profile-feedback"></span>
              <button type="submit" class="rs-test">Save profile</button>
            </div>
          </form>` : '<p class="account-live-status" role="status">Your profile is unavailable. <button class="rs-link" data-refresh>Try again</button></p>'}
        </div>
        <div class="rs-wide rs-launcher">
          ${window.repoWinter?.setTheme ? `<div class="rs-title"><h3>Launcher theme</h3></div>
          <div class="rs-themes" role="group" aria-label="Launcher theme">
            ${seasons.map(([key,label]) => `<button class="rs-theme" data-theme="${key}"><span class="rs-sample"><canvas data-scene="${key}" aria-hidden="true"></canvas><span>${icon('tick',15)}</span></span>${label}</button>`).join('')}
          </div>` : ''}
          ${row('data-reduce','Reduced motion','Limit animations and tab transitions.',motion.matches,system.matches)}
        </div>
      </section>
      <section class="rs-wide" data-panel="2" aria-label="Privacy">
        <div class="rs-title"><h3>Privacy</h3></div>
        <div class="rs-demo">
          <div class="rs-person">${person}${profile ? `<span class="rs-audience">${icon('rsPrivacy',16)}${profile.private_profile?'Friends only':'Public'}</span>` : ''}</div>
          ${activityLine}
        </div>
        ${profile ? '' : '<p class="account-live-status" role="status">Your profile is unavailable. <button class="rs-link" data-refresh>Try again</button></p>'}
        ${row('data-private-profile','Private profile','Only accepted friends can see your avatar, RepoScore and game activity.',profile?.private_profile,!profile)}
        ${row('data-invisible','Appear offline','Hide your online status and current game from friends.',offline,!profile)}
      </section>
      <section data-panel="3" aria-label="Account">
        <div class="rs-wide">
        <div class="rs-title"><h3>Account</h3></div>
        <div class="rs-person">${person}<button class="rs-link" data-view-own>View profile ${icon('arrow',16)}</button></div>
        ${action('data-edit-profile','Edit profile &amp; appearance','edit')}
        ${action('data-edit-avatar',profile?.avatar?'Edit avatar':'Create avatar','camera')}
        ${binder}
        <div class="account-settings-layout"><div>
          <button class="rs-link rs-out" data-signout>${icon('rsLogout',18)} Sign out</button>
        </div></div>
        </div>
        <details class="rs-native" hidden><summary data-launcher-link>Windows launcher ${icon('next',16)}</summary></details>
      </section>`;
  }

  // Each swatch also renders full-size. All phases derive from the caller's
  // clock so a paused or reduced-motion preview still has a complete pose.
  const palettes={
      standard:['#17231b','#302b1d','#201f17','#c58a43','#a1774a','#f6c57b','#fff1bc','#c79558'],
      christmas:['#0f1e2e','#17385a','#122336','#5086b4','#739fca','#a0defa','#e8fbff','#518cab'],
      newyear:['#170f23','#3b223a','#211626','#bb6044','#b07675','#f3a67a','#ffe9b1','#c57958']
  };
  const paintSeason=(()=>{
    const {sin,cos,PI,max,min}=Math;
    const wrap=x=>x-Math.floor(x);
    const random=Array.from({length:601},(_,i)=>wrap(sin(i*58.792+0.3199)*12147.12));
    const noise=i=>random[i%601];
    return function paintSeason(c,w,h,theme,t=0,strength=1){
      if(!w||!h)return;
      c.save();
      const snow=theme==='christmas',eve=theme==='newyear';
      const color=palettes[theme]||palettes.standard;
      const s=max(.55,min(2.7,h/144));
      const time=t*max(0,strength),tilt=sin(time*.39)*.042,drift=sin(time*.27);
      function fog(x,y,r,hex,alpha){
        const fill=c.createRadialGradient(x,y,0,x,y,r);
        fill.addColorStop(0,hex);fill.addColorStop(.55,hex+'67');fill.addColorStop(1,hex+'00');
        c.fillStyle=fill;c.globalAlpha=alpha;c.fillRect(x-r,y-r,2*r,2*r);
      }
      function dot(x,y,size,hex,alpha){
        c.fillStyle=hex;c.globalAlpha=alpha;
        if(size<1.1)c.fillRect(x,y,size,size);
        else {c.beginPath();c.arc(x,y,size*.5,0,2*PI);c.fill()}
      }
      const wash=c.createLinearGradient(0,0,w,h*.1);
      wash.addColorStop(0,color[0]);wash.addColorStop(.61,color[1]);wash.addColorStop(1,color[2]);
      c.fillStyle=wash;c.globalAlpha=1;c.fillRect(0,0,w,h);
      fog((.62+.025*drift)*w,.33*h,.38*w,color[3],eve?.16:snow?.31:.34);
      fog(.27*w,.92*h,.26*w,color[4],.12);
      const edgeFade=c.createLinearGradient(0,0,0,h);
      edgeFade.addColorStop(0,'#080b0a0a');edgeFade.addColorStop(.53,'#080b0a00');edgeFade.addColorStop(1,'#080b0a7d');
      c.fillStyle=edgeFade;c.globalAlpha=1;c.fillRect(0,0,w,h);
      // Distant ridges are dark enough for the snowy foreground to read.
      if(snow){
        for(let layer=0;layer<3;layer++){
          const n=63-layer*7;
          c.beginPath();c.moveTo(0,h);
          for(let i=0;i<=n;i++){
            const x=i/n;
            const a=x*10+layer*2.2;
            const y=.78+layer*.08+.08*sin(a)+.046*sin(2*a)-.05*noise(i+layer*90)-.13*(2*x-1)**2;
            c.lineTo(w*x,h*y);
          }
          c.lineTo(w,h);c.closePath();c.fillStyle=['#192e47','#122437','#0d1d2b'][layer];c.globalAlpha=.81;c.fill();
        }
      }
      for(let i=0;i<67;i++){
        const x=wrap(noise(i)+time*.004),y=wrap(noise(i+76)-time*.009);
        dot(x*w,y*h,s*(.65+noise(i+150)),color[6],.13+.29*(.5+.5*sin(i*.14+time*.8)));
      }
      if(eve){
        // A staggered pair of chrysanthemum bursts. Shorter filaments fall
        // behind the outer shell under gravity, and fade before restarting.
        const bloom=(x,y,size,phase,seed,n,ink)=>{
          const u=wrap(phase+time*.127);
          const pr=1-(1-u)**4,fade=min(1,u*12)*max(0,min(1,(1-u)*1.65))**2;
          const radius=size*h*pr,fall=u*u*.31*h;
          x*=w;y*=h;
          fog(x,y+fall*.15,h*.42,ink,.24*fade);
          c.strokeStyle=ink;c.lineWidth=.97*s;
          for(let i=0;i<n;i++){
            const j=i+seed,a=i*PI*2/n+(noise(j)-.5)*.16;
            const vx=cos(a)*radius,vy=sin(a)*radius;
            const d=(.65+.4*noise(j+190))*(i%4===0?.61:1);
            const b=d*(.16+.47*u);
            const g=fall*(.6+noise(j+50));
            const px=x+vx*d,py=y+vy*d+g;
            const power=fade*(.5+.49*noise(j+126));
            c.globalAlpha=power*.67;
            c.beginPath();c.moveTo(x+vx*b,y+vy*b+g*(b/d)**2);
            c.quadraticCurveTo(x+vx*(b+d)/2,y+vy*(b+d)/2+g*b/d,px,py);c.stroke();
            dot(px,py,s*(1.1+noise(j)*.85),color[6],power);
            if(i%3===1)dot(px+vx*.054,py+vy*.054+g*.14,s,ink,power*.73);
          }
        };
        bloom(.29,.26,.225,.69,167,31,'#ffb0af');
        bloom(.85,.37,.26,.214,266,29,'#ffad99');
        bloom(.565,.262,.35,.375,47,52,'#ffda92');
      }
      // Construct a ruled surface from two families of C1 cubic curves.
      // Their repeated crossings give the fabric its folded edges.
      const bands=max(18,min(42,2*Math.round(h*.095)));
      const silk=c.createLinearGradient(0,0,w,0);
      const k=.016*drift;
      [[0,color[4]+'9c'],[.17,color[5]+'d2'],[.33+k,color[6]],[.48+k,color[4]+'e1'],[.58+k,color[5]],[.7+k,color[6]],[.87,color[5]],[1,color[4]]].forEach(([p,tint])=>silk.addColorStop(p,tint));
      const high=(eve?.49:snow?.27:.15)+tilt;
      const vScale=eve?.54:snow?.78:1;
      const draw=(i,back)=>{
        const v=i/bands;
        const x=((back?.68+.04*v:.565+.06*v)+.03*drift)*w;
        const y=high+vScale*(back?.55-.42*v:.61*v);
        const tangent=vScale*(back?-.32+.31*v:.142-.418*v);
        c.beginPath();
        c.moveTo(-.08*w,h*(.61+(back?.54-.29*v:.32*v)));
        c.bezierCurveTo(.20*w,h*((back?.33+.72*v:1.24-v*.73)-tilt),x-.216*w,h*(y-tangent),x,h*y);
        c.bezierCurveTo(x+.216*w,h*(y+tangent),.974*w,h*(back?.32+v*.81:1.23-v*1.11),1.13*w,h*((eve?.51:-.16)+.51*v+tilt));
      };
      for(let layer=1;layer>=0;layer--){
        c.strokeStyle=silk;
        draw(0,layer);
        c.globalAlpha=layer?.024:.054;c.lineWidth=s*8;c.stroke();
        c.globalAlpha=layer?.04:.11;c.lineWidth=s*3;c.stroke();
        // Flat threads under the two gradient specular edges keep larger
        // canvases affordable on the launcher's software rendering path.
        for(let i=bands;i>=0;i-=layer?2:1){
          const v=i/bands;
          draw(i,layer);
          c.strokeStyle=i===0?silk:color[layer?4:i%5===0?6:5];
          c.globalAlpha=(layer?.47:.88)*(i===0?1:.142+.43*(1-v)**2+.048*sin(v*15-.55*time));
          c.lineWidth=s*(i===0?1.45:.82);
          c.stroke();
        }
      }
      if(snow){
        // Two tapered banks of firs, drawn as one compound path.
        c.beginPath();c.globalAlpha=.93;c.fillStyle='#081826';
        for(let i=0;i<38;i++){
          const f=noise(i),x=(i%2?.21*f:1-.21*f)*w;
          const size=(1.16-f)*h*(.16+noise(i+38)*.29);
          const y=h-size;
          c.moveTo(x,y);
          for(let j=1;j<=6;j++){
            c.lineTo(x+size*(.019*j+.02),y+size*(.16*j+.08));
            c.lineTo(x+size*.011*j,y+size*.151*j);
          }
          c.lineTo(x,h);c.lineTo(x-size*.13,h);
          for(let j=6;j>=1;j--){
            c.lineTo(x-size*(.019*j+.02),y+size*(.16*j+.08));
            c.lineTo(x-size*.009*j,y+size*.15*j);
          }
          c.closePath();
        }
        c.fill();
        for(let i=0;i<85;i++){
          const d=noise(81+i);
          const x=wrap(noise(i)+sin(i+.66*time)*.015+time*.014*d);
          const y=wrap(noise(i+216)+time*(.035+d*.052));
          dot(x*w,y*h,s*(1.25+d*d*1.97),'#e4fbff',.31+.45*d);
        }
      }
      c.restore();
    };
  })();

  function level(levels=window.dashboardAudio.preferences()) {
    return levels.muted ? 0 : (levels.music + levels.effects + levels.disc) / 3;
  }
  function waveSignal(c,w,h,t,elapsed,levels) {
    const power = level(levels);
    const gradient = c.createLinearGradient(0,0,w,0);
    ['#cab07855','#ffdea2','#ffedc1','#f2c985','#ffe3a0','#cda46266'].forEach((v,i) => gradient.addColorStop(i/5,v));
    c.fillStyle = gradient;
    const {sin,cos,PI} = Math;
    const n = Math.floor(w / 5.6);
    for (let k=0;k<n;k++) {
      const m=k/n, x=w*m;
      const mod=(1+sin(9*PI*m+cos(18*m+t*.57)+t*.74))*.5;
      const ripple=(.34+.44*mod+.2*sin(39*m+t*1.71))*(.65+.27*sin(k*1.77+t*2)+.14*cos(k*4.41-t*.72));
      const pulse=elapsed<1450 && !motion.matches ? Math.exp(-((m-elapsed/1100)**2)*86) : 0;
      const y=1.1+h*.47*Math.tanh(power*(1.1*ripple+.9*pulse)*sin(PI*m)**.68);
      c.globalAlpha=.61+.36*mod;
      c.beginPath(); c.roundRect(x,h*.5-y,2.3,2*y,1.15); c.fill();
    }
    c.globalAlpha=1;
  }

  let current;
  function mount(content,{state,games,route}) {
    const audio=window.dashboardAudio;
    const dialog = content.closest('dialog');
    const previous = current?.page.parentNode === content && current.user === state.user.id ? current : null;
    if (previous && !route && previous.refreshEditor()) return;
    // A sidebar visit opens Account. A background refresh keeps the current controls.
    const initial = route ? 3 : previous?.section() ?? 3;
    const launcherOpen = !route && !!previous?.page.querySelector('.rs-native[open]');
    const focused = previous?.page.contains(document.activeElement) ? document.activeElement : null;
    const restore = focused?.hasAttribute('data-private-profile') ? '[data-private-profile]' :
      focused?.hasAttribute('data-invisible') ? '[data-invisible]' : null;
    current?.dispose();
    const page = document.createElement('section');
    page.className = 'rs-page rs-v2';
    page.innerHTML = markup(state,games,dialog);
    for (const item of page.querySelectorAll('.rs-top,.rs-mix .rs-title,.rs-signal,.rs-meter,.rs-foot,.rs-wide')) {
      item.setAttribute('data-mix-enter','');
    }
    content.replaceChildren(page);
    const get = selector => page.querySelector(selector);
    const all = selector => page.querySelectorAll(selector);
    const controls = new AbortController();
    const listen = (el,type,handler,options={}) => el.addEventListener(type,handler,{...options,signal:controls.signal});
    let selected = initial, editor, frame=0, timer=0, lastPaint=0, testAt=-Infinity, tone;
    let preview = null, changed = true, dragging, undo;
    const prefs = () => audio.preferences();
    const active = () => dialog.open && !document.hidden && page.isConnected && !page.hidden &&
      dialog.dataset.launcherLibrary !== 'true' && document.documentElement.dataset.repoPortalVisible !== 'false' &&
      !dialog.hasAttribute('data-royal-covered') && !document.querySelector('#sprout-preview[open]:not([data-leaving])');
    const watchers = [];
    function observe(el,options,handler) {
      const observer = new MutationObserver(handler);
      observer.observe(el,options);
      watchers.push(observer);
    }

    function requestPaint() {
      if (frame || timer || !active() || selected > 1) return;
      const wait=changed ? 0 : lastPaint+38-performance.now();
      if (wait>0) timer=setTimeout(()=>{
        timer=0;
        if (active() && selected<2) frame=requestAnimationFrame(paint);
      },wait);
      else frame=requestAnimationFrame(paint);
    }
    function cancelPaint() {
      clearTimeout(timer);cancelAnimationFrame(frame);timer=frame=0;
    }
    function invalidate() {
      changed = true;
      clearTimeout(timer);timer=0;
      requestPaint();
    }
    // The mixer can scroll out of view in short windows. Resume it, or a
    // theme preview, as soon as it comes back into the visible scroll area.
    const offscreen = new WeakSet();
    const visibility = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (entry.isIntersecting) offscreen.delete(entry.target);
        else offscreen.add(entry.target);
      }
      invalidate();
    });
    // Portraits and the live card each own their canvases.
    for (const canvas of all('.rs-signal,canvas[data-scene]')) visibility.observe(canvas);
    watchers.push(visibility);
    function paint(time) {
      frame = 0;
      if (!active() || selected > 1) return;
      if (!changed && time - lastPaint < 44) return requestPaint();
      const levels = prefs();
      const still = motion.matches;
      const t = still ? 0 : time / 1000;
      let more = false;
      for (const c of all('[data-panel]:not([hidden],[inert]) :is(.rs-signal,canvas[data-scene])')) {
        if (offscreen.has(c)) continue;
        const signal = c.classList.contains('rs-signal');
        const single = c.dataset.scene;
        const animate = !still && (signal ? !levels.muted : single === preview);
        if (!changed && !animate) continue;
        const w=c.offsetWidth, h=c.offsetHeight;
        if (!w || !h) continue;
        more ||= animate;
        const d=w<500 ? 1.6 : 1.15;
        if (c.width !== Math.round(w*d)) c.width=Math.round(w*d);
        if (c.height !== Math.round(h*d)) c.height=Math.round(h*d);
        const ctx=c.getContext('2d');
        if (!ctx) continue;
        ctx.setTransform(c.width/w,0,0,c.height/h,0,0);
        ctx.clearRect(0,0,w,h);
        if (signal) waveSignal(ctx,w,h,t,time-testAt,levels);
        else paintSeason(ctx,w,h,single, animate ? (time-c.startTime)/1000 : 0);
      }
      lastPaint=time;
      changed=false;
      if (more) requestPaint();
    }
    function stopTone() {
      if (!tone) return;
      tone.close().catch(()=>{});
      tone = null;
    }
    function dispose() {
      controls.abort();
      stopTone();
      cancelPaint();
      size.disconnect();
      watchers.forEach(observer => observer.disconnect());
      editor?.remove();
      editor = null;
      if (current?.page === page) current = null;
    }
    current = {user:state.user.id, page, section:()=>selected, refreshEditor, editProfile, dispose};
    const size = new ResizeObserver(invalidate);
    size.observe(page);
    observe(content,{childList:true},()=>{if (!page.isConnected) dispose();});
    observe(dialog,{attributes:true,attributeFilter:['open','data-launcher-library']},()=>{
      if (!dialog.open) dispose();
      else if (active()) invalidate();
      else {cancelPaint();stopTone();}
    });
    function resume() {
      if (active()) invalidate();
      else {cancelPaint();stopTone();}
    }
    listen(document,'visibilitychange',resume);
    listen(window,'repo-launcher-portal-visibility',resume);
    listen(window,'repo-sprout-visibility',resume);
    listen(window,'repo-account-cover',resume);

    function toneTest() {
      const levels=prefs();
      if (levels.muted || !active()) return;
      const amount=(levels.music+levels.effects+levels.disc)/3;
      if (!amount) { feedback('All three channels are at 0%.'); return; }
      try {
        stopTone();
        const ac = new AudioContext();
        tone=ac;
        const oscillator=ac.createOscillator(), gain=ac.createGain(), now=ac.currentTime;
        oscillator.frequency.value=480;
        oscillator.frequency.exponentialRampToValueAtTime(680,now+.18);
        gain.gain.setValueAtTime(.0001,now);
        gain.gain.exponentialRampToValueAtTime(.052*amount,now+.028);
        gain.gain.exponentialRampToValueAtTime(.0001,now+.52);
        oscillator.connect(gain).connect(ac.destination);
        oscillator.onended=()=>{if(tone===ac)stopTone()};
        oscillator.start(); oscillator.stop(now+.54);
        testAt=performance.now();
        invalidate();
      } catch {
        stopTone();
        feedback('Audio playback is unavailable.');
      }
    }
    function feedback(text,canUndo=false) {
      const area=get('.rs-feedback');
      area.textContent=text;
      if (canUndo) {
        const b=document.createElement('button');
        b.className='rs-link'; b.dataset.undo=''; b.textContent='Undo';
        area.append(b);
      } else undo=null;
    }
    function drawDial(input) {
      const value=Number(input.value);
      const wheel=input.closest('[data-wheel]');
      input.setAttribute('aria-valuetext',value+'%');
      input.nextElementSibling.textContent=value+'%';
      wheel.querySelector('.rs-level').style.strokeDasharray=value+' 100';
      wheel.querySelector('.rs-dot').setAttribute('transform','rotate('+(2.7*value-135)+' 108 108)');
      wheel.querySelectorAll('g path').forEach((tick,i)=>tick.setAttribute('stroke',value>=2*i?'#ebcb90':'#53564b'));
    }
    function syncMix() {
      const levels=prefs();
      page.classList.toggle('rs-muted',levels.muted);
      get('[data-mute]').setAttribute('aria-checked',String(!levels.muted));
      get('[data-test]').disabled=levels.muted;
      if (levels.muted) stopTone();
      for (const input of all('[data-mix]')) {
        input.disabled=levels.muted;
        input.value=Math.round(levels[input.dataset.mix]*100);
        drawDial(input);
      }
      invalidate();
    }
    function restoreMix(levels) {
      for (const [key] of channels) audio.setMix(key,levels[key]);
      if (levels.muted !== prefs().muted) get('[data-mute]').click();
      syncMix();
    }
    const mute=document.querySelector('[data-audio]');
    if (mute) observe(mute,{attributes:true,attributeFilter:['aria-pressed']},syncMix);

    // A real range keeps native keyboard support. Drag the centre vertically
    // or choose a position on the outer arc. account-menu persists input events.
    function turn(event) {
      if (!dragging || dragging.id !== event.pointerId) return;
      const {rect,center,initial,y,input}=dragging;
      const x0=event.clientX-rect.left-rect.width/2, y0=event.clientY-rect.top-rect.height/2;
      const degrees=Math.atan2(x0,-y0)*180/Math.PI;
      const v=center ? initial+(y-event.clientY)*100/(rect.height*.8) : (degrees+135)/2.7;
      if (!center && Math.abs(degrees)>160 && Math.abs(v-Number(input.value))>70) return;
      const next=Math.min(100,Math.max(0,Math.round(v/5)*5));
      if (Number(input.value)===next) return;
      input.value=next;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    listen(page,'pointerdown',event=>{
      const wheel=event.target.closest('.rs-wheel');
      if (!wheel || event.button!==0 || !event.isPrimary || prefs().muted) return;
      event.preventDefault();
      const input=wheel.querySelector('input'), rect=wheel.getBoundingClientRect();
      const center=Math.hypot(event.clientX-rect.left-rect.width/2,event.clientY-rect.top-rect.height/2)<rect.width*.29;
      input.focus({preventScroll:true});
      wheel.setPointerCapture(event.pointerId);
      dragging={rect,center,initial:Number(input.value),input,id:event.pointerId,y:event.clientY};
      turn(event);
    });
    listen(page,'pointermove',turn);
    for (const type of ['pointerup','pointercancel','lostpointercapture']) listen(page,type,event=>{
      if (dragging?.id===event.pointerId) dragging=null;
    });
    listen(page,'input',event=>{
      if (!event.target.matches('[data-mix]')) return;
      drawDial(event.target);
      feedback('');
      invalidate();
    });

    function syncAppearance() {
      get('[data-reduce]').disabled=system.matches;
      get('[data-reduce]').setAttribute('aria-checked',String(motion.matches));
      get('[data-reduce]').parentElement.querySelector('p').textContent=system.matches ?
        'Enabled by your device.' : 'Limit animations and tab transitions.';
      for (const b of all('[data-theme]')) b.setAttribute('aria-pressed',String(b.dataset.theme===(window.repoWinter?.theme || 'standard')));
      if (motion.matches) page.getAnimations({subtree:true}).forEach(effect=>effect.cancel());
      invalidate();
    }
    listen(window,'repo-winter-change',syncAppearance);
    listen(motion,'change',syncAppearance);
    for (const type of ['pointerover','pointerout','focusin','focusout']) listen(page,type,event=>{
      const b=event.target.closest('[data-theme]');
      if (!b || b.contains(event.relatedTarget)) return;
      const over=type==='pointerover'||type==='focusin';
      preview=over ? b.dataset.theme : null;
      if (over) b.querySelector('canvas').startTime=performance.now();
      invalidate();
    });

    let fadeOut,fadeIn;
    function switchTo(index,animate=true) {
      const old=get('.rs-navbtn[aria-pressed=true]');
      const outgoing=get('[data-panel="'+selected+'"]');
      const incoming=get('[data-panel="'+index+'"]');
      const glide=get('.rs-glider');
      const startRect=(glide||old)?.getBoundingClientRect();
      const opacity=animate ? Number(getComputedStyle(outgoing).opacity) : 1;
      fadeIn?.cancel();
      fadeOut?.cancel();
      glide?.remove();
      selected=index;
      page.dataset.mixTab=index;
      preview=null;
      if (selected!==0) stopTone();
      for (const b of all('[data-sub]')) b.setAttribute('aria-pressed',String(+b.dataset.sub===index));
      for (const panel of all('[data-panel]')) {
        panel.hidden=panel!==incoming;
        panel.inert=panel.hidden;
      }
      if (index===1 && !editor) mountEditor();
      // Repaint on the first frame before the new intersection records arrive.
      for (const canvas of incoming.querySelectorAll('canvas')) offscreen.delete(canvas);
      if (animate) content.scrollTop=0;
      invalidate();
      if (!animate || motion.matches) return;
      const next=get('.rs-navbtn[aria-pressed=true]');
      if (old && old!==next) {
        const nav=get('.rs-inhead');
        const glider=document.createElement('i');
        glider.className='rs-glider';
        glider.style.left=next.offsetLeft+'px'; glider.style.width=next.offsetWidth+'px';
        nav.append(glider);
        const endRect=next.getBoundingClientRect();
        const start=`translateX(${startRect.left-endRect.left}px) scaleX(${startRect.width/endRect.width})`;
        const fx=glider.animate([{transform:start},{transform:'none'}],{duration:460,easing:'cubic-bezier(.25,.8,.2,1)'});
        fx.onfinish=fx.oncancel=()=>glider.remove();
      }
      // Keep the outgoing panel painted briefly, without focusable duplicates.
      // Interruptions use its actual opacity rather than flashing a complete frame.
      outgoing.hidden=false;
      fadeOut=outgoing.animate([{opacity},{opacity:0}],{duration:150,easing:'ease-out'});
      const departure=fadeOut;
      departure.onfinish=departure.oncancel=()=>{
        if (fadeOut===departure && outgoing.inert) outgoing.hidden=true;
      };
      fadeIn=incoming.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],
        {duration:315,easing:'cubic-bezier(.2,.72,.2,1)'});
    }
    function showDetails(picture=false) {
      const section=get('.rs-details');
      const target=section.querySelector(picture ? '.repo-picture-choices [aria-pressed=true]' : '[name=name]');
      (target||section).focus({preventScroll:true});
      section.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
    }
    function editProfile({picture,withinSettings}) {
      if (selected!==1) switchTo(1,withinSettings);
      if (picture) showDetails(true);
      else get('[data-sub="1"]').focus({preventScroll:true});
    }
    // Photo saves and social refreshes both emit account-state. Keep the
    // live form, in-progress uploads and unsaved colour choices in place.
    function refreshEditor() {
      if (!editor || !get('.rs-profile') || !state.social?.profile) return false;
      const updated=document.createElement('template');
      updated.innerHTML=markup(state,games,dialog);
      for (const selector of ['.rs-demo','[data-panel="3"] .rs-person']) {
        const node=get(selector);
        const fresh=updated.content.querySelector(selector);
        // Preserve focus on View profile and the privacy switches.
        if (node.contains(document.activeElement)) continue;
        node.replaceWith(fresh);
        window.repoAvatar?.hydrate(fresh);
      }
      for (const selector of ['[data-private-profile]','[data-invisible]']) {
        const button=get(selector);
        button.disabled=false;
        button.setAttribute('aria-checked',updated.content.querySelector(selector).getAttribute('aria-checked'));
      }
      const status=editor.querySelector('.rf-status');
      const online=!state.social.profile.invisible;
      status.classList.toggle('online',online);
      status.textContent=online?'Online':'Offline';
      const accountAvatar=get('[data-panel="3"] [data-edit-avatar] span');
      accountAvatar.textContent=state.social.profile.avatar?'Edit avatar':'Create avatar';
      return true;
    }
    function mountEditor() {
      if (!window.RoyalFriends?.editor) return;
      editor=window.RoyalFriends.editor();
      get('[data-card-editor]').replaceChildren(editor);
      const form=get('.rs-profile');
      if (!form) return;
      const profile=state.social.profile, user=state.user.id;
      const username=state.character?.username || state.social.username;
      const feedback=get('#profile-feedback'), name=form.elements.namedItem('name'), bio=form.elements.namedItem('bio');
      const picture=window.repoProfilePhotos?.editor(form,{...profile,username,display:name.value||username},feedback);
      const face=editor.querySelector('.rf-photo'), source=form.querySelector('.repo-picture-preview');
      function syncFace() {
        // The picture service owns validation, cropping and pending uploads.
        // Copy its preview without sharing the service's cached photo slot.
        const image=source.querySelector('img');
        if (image) face.replaceChildren(image.cloneNode());
        else if (source.querySelector('canvas')) {
          face.innerHTML=window.repoAvatar.markup(profile.avatar,name.value);
          window.repoAvatar.hydrate(face);
        } else if (!form.querySelector('.repo-picture-choices button:last-child[aria-pressed=true]') || !profile.photo_version) {
          face.textContent=source.textContent;
        }
      }
      if (source) {
        observe(source,{childList:true},syncFace);
        syncFace();
      }
      const title=editor.querySelector('.rf-person strong');
      listen(name,'input',()=>{title.textContent=name.value.trim()||username;});
      listen(form,'input',event=>{if(event.target===name || event.target===bio)feedback.textContent='';});
      listen(form,'submit',async event=>{
        event.preventDefault();
        const submit=form.querySelector('[type=submit]');
        if (submit.disabled || state.user?.id!==user) return;
        const displayName=name.value.trim();
        if (!displayName) { feedback.textContent='Enter a display name.'; name.focus(); return; }
        const values={displayName,bio:bio.value};
        submit.disabled=name.disabled=bio.disabled=true;
        feedback.textContent='Saving…';
        try {
          await picture?.save();
          if (state.user?.id!==user) return;
          await window.repoAccount.setProfile({...values,invisible:!!state.social.profile.invisible});
          name.value=title.textContent=displayName;
          feedback.textContent='Profile saved.';
        } catch (error) {
          feedback.textContent=error.message||'Couldn’t save. Try again.';
        } finally {
          submit.disabled=name.disabled=bio.disabled=false;
        }
      });
    }

    // Keep service-owned email and native controls, including on older portals.
    const native=get('.account-settings-layout>div');
    function decorate() {
      const launcher=native.querySelector('#launcher-update-settings');
      if (launcher) {
        const host=get('.rs-native');
        host.hidden=false;host.open=launcherOpen;
        host.append(launcher);
      }
      for (const b of native.querySelectorAll('.account-email-tools > :is([data-requests],a[href="/app/"])')) b.remove();
      for (const b of native.querySelectorAll('.account-email-tools > [data-email]:not(.rs-action)')) {
        const title=b.textContent.replace(/\s*→$/,'');
        b.classList.add('rs-action');
        b.innerHTML=icon('rsEmail')+'<span>'+esc(title)+'</span>'+icon('next',15);
      }
    }
    observe(native,{childList:true,subtree:true},decorate);
    listen(page,'click',event=>{
      const b=event.target.closest('button');
      if (!b) {
        event.target.closest('[data-toggle]')?.querySelector('[role=switch]')?.click();
        return;
      }
      const d=b.dataset;
      if ('sub' in d && +d.sub!==selected) switchTo(+d.sub);
      if ('reduce' in d && !system.matches) {
        local=!local;
        try {localStorage.setItem(storageKey,String(local))} catch {}
        applyMotion();
      }
      if ('theme' in d) {
        window.repoWinter.setTheme(d.theme);
        preview=null;
        syncAppearance();
      }
      if ('viewOwn' in d) dialog.querySelector('[role=tab][data-tab=profile]')?.click();
      if ('details' in d) showDetails();
      if ('test' in d) toneTest();
      if ('defaults' in d) {
        if (!undo) undo=prefs();
        restoreMix({music:1,effects:1,disc:1,muted:false});
        feedback('Audio defaults restored.',true);
      }
      if ('undo' in d && undo) {
        restoreMix(undo);
        feedback('Audio settings restored.');
        get('[data-defaults]').focus({preventScroll:true});
      }
    });
    listen(get('.rs-native'),'toggle',event=>{
      if (event.target.open && !launcherOpen && selected===3) {
        event.target.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
      }
    });
    listen(get('.rs-inhead'),'keydown',event=>{
      const keys={ArrowRight:(selected+1)%4,ArrowLeft:(selected+3)%4,Home:0,End:3};
      if (!Object.hasOwn(keys,event.key) || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault(); event.stopPropagation();
      const next=get('[data-sub="'+keys[event.key]+'"]');
      next.focus(); next.click();
    });
    switchTo(initial,false);
    syncMix(); syncAppearance();
    if (restore) get(restore)?.focus({preventScroll:true});
  }
  window.RoyalMixer=Object.freeze({mount,motion,palettes,editProfile:options=>current?.editProfile(options),tab:()=>current?.section() ?? 3,level:()=>level()});
})();
