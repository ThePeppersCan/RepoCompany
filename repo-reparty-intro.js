// Reparty hover motion and the one-time room entrance.
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg',duration=2400;
  const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
  const ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10);};
  const shape=p=>'M'+p.map(v=>v.map(n=>n.toFixed(2)).join(' ')).join('L')+'Z';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let active=null, introduced=false;
  function createMotion(svg,outline) {
    function el(tag,attrs,parent=svg){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);parent.append(n);return n;}
    function sample(d,scale=1){const path=el('path',{d,visibility:'hidden'}),length=path.getTotalLength();const points=Array.from({length:200},(_,i)=>{const p=path.getPointAtLength(length*i/200);return[p.x*scale,p.y*scale];});path.remove();return points;}
    function align(a,b){let best=Infinity,result=b;for(const points of[b,[...b].reverse()])for(let offset=0;offset<b.length;offset++){let cost=0;for(let i=0;i<a.length;i+=4){const q=points[(i+offset)%b.length];cost+=(a[i][0]-q[0])**2+(a[i][1]-q[1])**2;}if(cost<best){best=cost;result=a.map((_,i)=>points[(i+offset)%b.length]);}}return result;}
    const rest=svg.querySelector('.motion-rest'),actor=el('g',{'class':'reparty-morph',fill:'#f3eed8'});
    // One continuous ribbon preserves the empty centre of the C and TV frame.
    const source=sample(shape([...outline.outer,...outline.inner.slice().reverse()]));
    const ring='M55.5 46.5V30.5Q55.5 22.5 47.5 22.5H15.5Q7.5 22.5 7.5 30.5V46.5Q7.5 54.5 15.5 54.5H47.5Q55.5 54.5 55.5 46.5L53 46.5Q53 52 47.5 52H15.5Q10 52 10 46.5V30.5Q10 25 15.5 25H47.5Q53 25 53 30.5V46.5Z';
    const core=sample(svg.querySelector('clipPath path').getAttribute('d'));
    const triangle='M24 33.3q0-1.2 1.1-.5l8 5q1.1.7 0 1.4l-8 5q-1.1.7-1.1-.5Z';
    const pieces=[{source,target:align(source,sample(ring,8))},{source:core,target:align(core,sample(triangle,8))}].map(p=>({...p,node:el('path',{},actor)}));
    const details=el('g',{transform:'scale(8)',opacity:0},actor);
    const lines=el('g',{fill:'none',stroke:'#f3eed8','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round'},details);
    el('rect',{x:13,y:28,width:29,height:21,rx:5},lines);
    el('path',{d:'M15 55v3m33-3v3M48 22c0-5-2-9-5-12m4 7 6-6M46 45h4m-4 4h4'},lines);
    el('circle',{cx:48,cy:32.5,r:2.3},details);el('circle',{cx:48,cy:39,r:2},details);
    const leaves=el('path',{d:'M44.4 13C38 13 36.7 7.9 37 4c5.5.5 9 3.3 7.4 9ZM48 16c-.1-5.7 3.6-8.3 9-8-1 5.5-3.7 8.3-9 8Z'},details);
    return {draw(ms){
      const t=clamp(ms/duration),amount=ease((t-.08)/.25)*(1-ease((t-.72)/.23));
      const visible=t>.075&&t<.955;
      rest.setAttribute('opacity',visible?'0':'1');actor.setAttribute('opacity',visible?'1':'0');
      const inhale=-.04*Math.sin(Math.PI*clamp(t/.17)),settle=.025*Math.sin(Math.PI*clamp((t-.33)/.13));
      const transform=`translate(256 256) scale(${1+inhale+settle}) translate(-256 -256)`;
      rest.setAttribute('transform',transform);actor.setAttribute('transform',transform);
      for(const p of pieces)p.node.setAttribute('d',shape(p.source.map((a,i)=>[mix(a[0],p.target[i][0],amount),mix(a[1],p.target[i][1],amount)])));
      details.setAttribute('opacity',ease((amount-.6)/.4).toFixed(3));
      leaves.setAttribute('transform',`rotate(${Math.sin((t-.35)*14)*2*amount} 48 20)`);
    }};
  }
  // Keep the opening on the compositor while the room frame initialises.
  // The button's own hover animation is independent.
  const openingMs = 1220;
  function premiere(shadow) {
    shadow.innerHTML = `<style>
      :host{position:absolute;inset:0;z-index:100;outline:none;overflow:hidden;isolation:isolate}
      .stage{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;
        background:radial-gradient(ellipse at 42% 50%,#1c2325 0,#0b1116 43%,#05070b 85%)}
      .light{position:absolute;inset:0;
        background:radial-gradient(ellipse 36% 43% at 44% 50%,#ffba6045,transparent 80%),
                   radial-gradient(ellipse 38% 56% at 68% 56%,#6ac4ef28,transparent)}
      .rays{position:absolute;inset:-20% 50% -20% auto;width:36%;transform-origin:right;
        mask-image:linear-gradient(transparent,#000 48%,transparent);
        background:linear-gradient(90deg,transparent 5%,#ffc58809 24%,#fda44838 25%,transparent 26%,
          #ee8c3720 36%,#f8853e95 36.2%,transparent 37%,#ff9e4628 50%,#ffda93bf 51%,#ffb45221 52%,
          #ffc56758 57%,#ffdea69c 57.2%,transparent 58%,#d58b3a25 70%,#fff6d2d9 70.4%,#d27e5110 71%,
          #ffb55a46 78%,#ffc66c26 88%,#ffdf8970 89%,transparent 90%,#fff6cb7a)}
      .east{left:50%;right:auto;transform-origin:left;filter:hue-rotate(165deg) saturate(.64)}
      .line{position:absolute;height:1px;width:80%;background:linear-gradient(90deg,transparent,#ffa851,#fff8d7,#a8ddef,transparent)}
      .flare{position:absolute;width:38%;height:6%;background:radial-gradient(ellipse,#ffffef 0,#ffdba780 8%,#f5a4621f 33%,transparent 70%)}
      .title{position:relative;display:flex;align-items:center;gap:.2em;line-height:1;white-space:nowrap;
        font:700 min(11.5vw,14vh,98px)/1 "Segoe UI Variable","Segoe UI",sans-serif;
        letter-spacing:-.065em;color:#fff6e1;text-shadow:0 0 .34em #f7c87f38}
      svg{width:1.32em;height:1.32em;overflow:visible;color:#f6d090;filter:drop-shadow(0 0 .095em #ffb35252)}
      .name{padding:0 .08em .12em 0;background:linear-gradient(113deg,#ffe9b8,#fffef4 42%,#fce7be 82%,#fff8e9);
        background-clip:text;-webkit-text-fill-color:transparent}
    </style>
    <div class="stage" aria-hidden="true">
      <div class="light"></div><div class="rays west"></div><div class="rays east"></div>
      <div class="line"></div><div class="flare"></div>
      <div class="title">
        <svg viewBox="0 0 64 64" fill="none">
          <g stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="7.5" y="22.5" width="48" height="32" rx="8"/>
            <rect x="13" y="28" width="29" height="21" rx="5"/>
            <path d="M15 55v3m33-3v3M48 22c0-5-2-9-5-12m4 7 6-6M46 45h4m-4 4h4"/>
          </g>
          <g fill="currentColor">
            <path d="M24 33.3q0-1.2 1.1-.5l8 5q1.1.7 0 1.4l-8 5q-1.1.7-1.1-.5Z"/>
            <circle cx="48" cy="32.5" r="2.3"/><circle cx="48" cy="39" r="2"/>
            <path d="M44.4 13C38 13 36.7 7.9 37 4c5.5.5 9 3.3 7.4 9ZM48 16c-.1-5.7 3.6-8.3 9-8-1 5.5-3.7 8.3-9 8Z"/>
          </g>
        </svg>
        <span class="name">Reparty</span>
      </div>
    </div>`;
    const tracks = [];
    function track(target, frames, delay, duration, easing='linear') {
      tracks.push(shadow.querySelector(target).animate(frames, {delay, duration, easing, fill:'both'}));
    }
    const taper = 'cubic-bezier(.17,.65,.18,1)';
    track('.stage', [{opacity:1},{opacity:0}], openingMs - 205, 205, 'ease-in-out');
    track('.light', [{opacity:.44},{opacity:1,offset:.32},{opacity:.28}], 0, 990);
    track('.line', [{opacity:.8,transform:'scaleX(.18)'},{opacity:1,offset:.46},{opacity:0,transform:'scaleX(1)'}], 0, 430);
    track('.flare', [{opacity:.8,transform:'scale(.58)'},{opacity:.96,offset:.4},{opacity:0,transform:'scale(1.6)'}], 30, 365);
    for (const [target,sign] of [['.west',1],['.east',-1]]) {
      track(target, [0,1].map(i=>({transform:'translateX('+(-78*i*sign)+'%) scaleX('+((.04+i)*sign)+') skewX(-8deg)'})), 95, 1020, taper);
      track(target, [{opacity:0},{opacity:.68,offset:.24},{opacity:.22,offset:.6},{opacity:0}], 95, 1010);
    }
    track('.title', [{transform:'scale(.84)'},{transform:'scale(.99)',offset:.48},{transform:'scale(1)'},{transform:'scale(1.12)'}], 165, 1040, 'ease-in-out');
    track('svg', [{opacity:0,transform:'translateX(.2em)'},{opacity:1,transform:'none'}], 170, 350, taper);
    track('.name', [{opacity:0,transform:'translateX(-.32em)'},
      {opacity:1,transform:'none'}], 218, 365, 'cubic-bezier(.22,.58,.34,1)');
    track('.title', [{opacity:1},{opacity:0}], 920, 145, 'ease-in');
    return tracks;
  }
  function play(drawer){
    active?.finish(false);
    if(!drawer.open||reduce.matches||introduced)return;
    introduced=true;
    const host=document.createElement('div');host.className='repo-reparty-opening';host.tabIndex=-1;
    host.setAttribute('role','status');host.setAttribute('aria-label','Opening Reparty');
    const shadow=host.attachShadow({mode:'open'});
    const previous=document.activeElement,siblings=[...drawer.children].map(n=>[n,n.inert]);
    siblings.forEach(([n])=>n.inert=true);drawer.append(host);
    let tracks=[],finished=false;
    function finish(restore=true){
      if(finished)return;finished=true;
      for(const track of tracks)track.cancel();
      const focused=document.activeElement===host;siblings.forEach(([n,inert])=>n.inert=inert);host.remove();
      drawer.removeEventListener('close',closed);document.removeEventListener('visibilitychange',sync);window.removeEventListener('repo-launcher-portal-visibility',sync);reduce.removeEventListener('change',preference);
      if(active?.host===host)active=null;
      if(restore&&focused&&drawer.open)(previous?.isConnected&&drawer.contains(previous)?previous:drawer.querySelector('iframe,button'))?.focus({preventScroll:true});
    }
    function sync(){
      const visible=!document.hidden&&document.documentElement.dataset.repoPortalVisible!=='false';
      for(const track of tracks){
        if(!visible && track.playState==='running')track.pause();
        if(visible && track.playState==='paused')track.play();
      }
    }
    function closed(){if(!drawer.open)finish(false);}
    function preference(){if(reduce.matches)finish();}
    try{tracks=premiere(shadow);}catch{finish(false);return;}
    tracks[0].onfinish=()=>finish();
    tracks[0].oncancel=()=>finish();
    drawer.addEventListener('close',closed);document.addEventListener('visibilitychange',sync);window.addEventListener('repo-launcher-portal-visibility',sync);reduce.addEventListener('change',preference);
    active={host,finish};host.focus({preventScroll:true});sync();
  }
  window.repoRepartyIntro=Object.freeze({play,createMotion,duration,stop(){active?.finish(false);}});
})();
