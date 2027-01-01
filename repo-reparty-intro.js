'use strict';
// Reparty Afterglow. The launcher also ships the icon and hover part of this file.
(()=>{
 const clamp=v=>Math.min(1,Math.max(0,v)),fraction=(t,a,b)=>clamp((t-a)/(b-a)),ease=(t,a,b)=>{const x=fraction(t,a,b);return x*x*x*(x*(x*6-15)+10)},fade=(t,a,b,c)=>ease(t,a,b)*(1-ease(t,b,c)),out=(t,a,b)=>1-(1-fraction(t,a,b))**4;
 const find=(target,key)=>target.querySelector('.'+key);
 const stroke=(d,c,w,o)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round"/>`;
 let count=0;
 function logo(size=36,animated=true,token='ag'+(++count)){
  const small=size<=26,full=size>42;
  const shade=(name,x,y,w,h,stops)=>`<linearGradient id="@${name}" x1="${x}" y1="${y}" x2="${w}" y2="${h}">`+stops.map(([loc,c,a=1])=>`<stop offset="${loc}" stop-color="#${c}" stop-opacity="${a}"/>`).join('')+'</linearGradient>';
  const violet=shade('v',.08,0,.78,1,[[0,'e2d9ff'],[.26,'c5adff'],[.56,'a58aff'],[.82,'8565f4'],[1,'7057d2']]);
  const blue=shade('b',.88,0,.23,1,[[0,'b6fcff'],[.23,'74e8fa'],[.52,'4ecbf9'],[.8,'419ef1'],[1,'4469d3']]);
  const pearl=shade('p',.16,0,.8,.9,[[0,'ffffff',.56],[.36,'f1f2ff',.21],[.66,'b9edff',.12],[1,'ecfbff',.46]]);
  const light=shade('shine',0,0,1,0,[[0,'ffffff',0],[.32,'fff8ff',.13],[.55,'ffffff',.73],[.6,'fcfeff',.52],[.72,'defaff',.25],[1,'ffffff',0]]);
  const fold=shade('fold',0,0,1,.04,[[0,'f8faff',.25],[.08,'f0f7ff',.05],[.24,'dac6ff',0],[1,'fdfaff',0]]);
  const left='M64 36.3C46 36.3 30.3 32 16.1 27.1C11.9 25.6 9 27.5 9 32.3V82C9 95 13.6 100.8 24.2 103L64 110Z';
  const right='M64 36.3C82 36.3 97.7 32 111.9 27.1C116.1 25.6 119 27.5 119 32.3V82C119 95 114.4 100.8 103.8 103L64 110C53.6 90 51.9 61.2 64 36.3Z';
  const observer=(x,n)=>{
   const r=small?16.25:15.35,cy=small?79.8:79.6;
   const start=cy+r-.75;
   return `<g class="ag-person${n}" fill="black"><circle cx="${x}" cy="${cy}" r="${r}"/><path d="M${x-24} 141V114C${x-24} 102 ${x-13} ${start} ${x} ${start}C${x+13} ${start} ${x+24} 102 ${x+24} 114V141Z"/></g>`;
  };
  const figures=observer(small?41:41.55,0)+observer(small?87:86.45,1);
  const clip=`<clipPath id="@l"><path d="${left}"/></clipPath><clipPath id="@r"><path d="${right}"/></clipPath>`;
  const mask=`<mask id="@view" x="-30" y="-30" width="200" height="200" maskUnits="userSpaceOnUse"><rect x="-30" y="-30" width="200" height="200" fill="white"/>${figures}</mask>`;
  const ref=i=>`url(#@${i})`;
  const polish=`<path d="M5 24Q19 53 56.7 57.5Q99 61.5 123 26V10H5Z" fill="${ref('p')}" opacity="${small?.62:.95}"/>`;
  const edges=stroke("M10.25 30C12 25.6 15 27.4 19 28.7C46 38.2 79 41.3 110.5 28.1Q117 25.8 118 30","#fff",1.25,.63)+stroke('M9.5 33V81Q9.5 95 16.3 99M118.5 33V81Q118.5 95 112.2 99','#ffffff',.82,.44);
  const wing=(ix,d,id,col)=>{
   const trim=full?`<path d="M0 5H128V133H0Z" fill="${ix?ref('fold'):'none'}" opacity=".92"/>`+edges:'';
   const hair=full&&ix?stroke('M64 36.8C52 61.2 54 90 64.4 109','#ebf7ff',.87,.56):'';
   return `<g class="ag-wing${ix}"><path d="${d}" fill="${ref(col)}"/><g clip-path="${ref(id)}">${polish}${trim}${hair}</g></g>`;
  };
  const shine=animated?`<g clip-path="${ref("h")}"><g class="ag-sheen" opacity="0" transform="translate(-141 0)"><rect x="0" y="10" width="52" height="126" fill="${ref('shine')}" transform="skewX(-21)"/></g></g>`:'';
  const beam=animated?`<clipPath id="@h"><path d="${left}"/><path d="${right}"/></clipPath>`+light:'';
  const mark=`<g mask="${ref('view')}">${wing(0,left,'l','v')}${wing(1,right,'r','b')}${shine}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128" class="ag-logo" aria-label="Reparty" role="img"><defs>${violet}${blue}${pearl}${full?fold:''}${clip}${mask}${beam}</defs><g transform="${small?'translate(-2.4 -2.4) scale(1.0375)':'translate(0 0)'}"><g class="ag-core">${mark}</g></g></svg>`.replaceAll('@',token+'-');
 }
 const setMatrix=(move,el,sx,sy,skew,x=64,y=65,dx=0,dy=0)=>{
  move(el,`translate(${(x*(1-sx)+dx)*100/128}%,${(y*(1-sy)-skew*x+dy)*100/128}%) matrix(${sx},${skew},0,${sy},0,0)`);
 };
 function rig(node){
  const core=find(node,'ag-core'),wings=[find(node,'ag-wing0'),find(node,'ag-wing1')],people=[find(node,'ag-person0'),find(node,'ag-person1')],sheen=find(node,'ag-sheen'),halo=find(node,'ag-halo');
  return function draw(ms,opening,move,show){
   const t=ms;
   const breathe=opening?0:fade(t,0,142,450);
   const lift=opening?out(t,215,805):1;
   const scale=opening?.77+.23*lift:1+.067*breathe;
   setMatrix(move,core,scale,scale,0,64,64,0,opening?(1-lift)*5:-1.35*breathe);
   show(core,opening?ease(t,176,331):1);
   if(halo){show(halo,.88*fade(t,0,133,434));move(halo,`scale(${1+.16*breathe})`)}
   for(let k=0;k<2;k++){
    const local=t-k*(opening?22:18),sign=k?1:-1;
    const open=opening?1-(1-fraction(local,222,684))**1.93:1;
    const angle=1.52*(1-open);
    const w=Math.cos(angle),turn=Math.sin(angle);
    const v=opening?0:fade(local,0,145,430);
    setMatrix(move,wings[k],.036+.964*w+.035*v,1-.245*turn+.018*v,sign*(.181*turn-.049*v),64,66,0,0);
    const reveal=opening?out(t-43*k,592,924):1;
    const stretch=opening?0:fade(t-17*k,37,184,410);
    move(people[k],`translate(${-.6*sign*stretch*100/128}%,${(42*(1-reveal)-.86*stretch)*100/128}%)`);
   }
   const scan=fraction(t,opening?662:38,opening?1110:416);
   move(sheen,`translateX(${(207*scan-35)*100/128}%)`);
   show(sheen,(opening?.79:.94)*Math.sin(Math.PI*scan)**1.12);
  };
 }
 // Sample a short, bounded set of keyframes only when the user requests motion.
 // SVG units are normalized against the 128x128 viewBox, including the mask.
 function tracks(draw,ms,rate=40){
  const frames=new Map(),total=Math.ceil(ms*rate/1000);
  function write(el,property,value){
   let item=frames.get(el);
   if(!item){item={};frames.set(el,item)}
   (item[property]??=[]).push(value);
  }
  const move=(node,value)=>write(node,'transform',value);
  const show=(node,value)=>write(node,'opacity',clamp(value).toFixed(4));
  const animations=[];
  for(let i=0;i<=total;i++)draw(ms*i/total,move,show);
  try{
   for(const [el,props] of frames){
    for(const [property,values] of Object.entries(props)){
     if(values.length!==total+1)throw Error('Afterglow track length');
     if(values.every(v=>v===values[0])){
      el.style[property]=values[0];
      delete props[property];
     }
    }
    if(Object.keys(props).length)animations.push(el.animate(props,{duration:ms,fill:'both'}));
   }
   return animations;
  }catch(error){
   animations.forEach(a=>a.cancel());throw error;
  }
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const activeHover=new Set();
 const hidden=()=>document.hidden||document.documentElement.dataset.repoPortalVisible==='false';
 function cancelHovers(){for(const stop of activeHover)stop()}
 document.addEventListener('visibilitychange',()=>{if(hidden())cancelHovers()});
 document.addEventListener('repo-workspace-view',cancelHovers);
 window.addEventListener('repo-launcher-portal-visibility',()=>{if(hidden())cancelHovers()});
 reduced.addEventListener('change',()=>{if(reduced.matches)cancelHovers()});
 const iconSheet=new CSSStyleSheet();
 iconSheet.replaceSync(`
  :host{display:block;position:relative;isolation:isolate;overflow:visible;pointer-events:none;line-height:0}
  .ag-logo{width:100%;height:100%;overflow:visible;display:block}
  .ag-halo{position:absolute;inset:-32%;z-index:-1;opacity:0;background:radial-gradient(ellipse closest-side at 39% 51%,#896aff6b,transparent),radial-gradient(ellipse closest-side at 65% 48%,#67dfff4f,transparent)}
  svg g{transform-origin:0 0;transform-box:view-box}
 `);
 function mount(host,size=host.classList.contains('ws-rp-mascot')?66:34){
  if(host.shadowRoot)return;
  const trigger=host.closest('button,a')||host;
  const root=host.attachShadow({mode:'open'});
  root.adoptedStyleSheets=[iconSheet];
  root.innerHTML='<span class="ag-halo"></span>'+logo(size);
  root.querySelector('svg').setAttribute('aria-hidden','true');
  host.style.translate='none';
  if(trigger===host)host.style.pointerEvents='auto';
  const draw=rig(root);
  let pending=null;
  function stop(){
   if(!pending)return;
   const current=pending;pending=null;
   current.forEach(a=>a.cancel());
   activeHover.delete(stop);host.dataset.animating='false';
  }
  function wake(){
   if(pending||reduced.matches||hidden()||!host.isConnected||host.closest('dialog:not([open])'))return;
   pending=tracks((t,m,s)=>draw(t,false,m,s),450);
   activeHover.add(stop);host.dataset.animating='true';
   pending[0].onfinish=stop;
   pending[0].oncancel=stop;
  }
  host.dataset.animating='false';
  trigger.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')wake()});
  trigger.addEventListener('focus',()=>{if(trigger.matches(':focus-visible'))wake()});
  trigger.addEventListener('click',stop);
 }
 window.repoRepartyHover={mount};
 // Room entrance only.
 function title(){
  return '<div class="ag-name name" aria-label="Reparty"><span aria-hidden="true">'+[...'Reparty'].map(c=>`<i>${c}</i>`).join('')+'</span></div>';
 }
 function curtain(){
  return `<div class="ag-curtain stage" aria-hidden="true"><div class="ag-aurora"></div><div class="ag-drape"><div class="ag-beam"></div></div><div class="ag-slit"></div><div class="ag-flare"></div><div class="ag-lock"><div class="ag-glyph">${logo(512)}</div>${title()}</div></div>`;
 }
 function sequence(host){
  const stage=find(host,'ag-curtain'),mark=find(stage,'ag-glyph'),name=find(stage,'ag-name'),aurora=find(stage,'ag-aurora'),lock=find(stage,'ag-lock');
  const line=find(stage,'ag-slit'),flare=find(stage,'ag-flare'),ribbon=find(stage,'ag-drape'),beam=find(stage,'ag-beam'),letters=[...name.querySelectorAll('i')],draw=rig(mark);
  return (ms,move,show)=>{
   const t=ms,slide=out(t,230,1500);
   show(stage,1-ease(t,1290,1550));
   const flash=fade(t,83,244,526),burn=fade(t,183,594,1540);
   show(aurora,.24+.74*burn);move(aurora,`scale(${.58+.52*slide}) translateY(${2*burn}%)`);
   show(line,flash*.9);move(line,`scaleX(${.035+out(t,84,648)})`);
   show(flare,flash*.91);move(flare,`scale(${.3+1.37*out(t,88,632)},${.55+2.1*flash})`);
   const pulse=fade(t,235,988,1510);
   show(ribbon, ease(t,215,957)*(.72+.26*pulse));
   move(ribbon,`translate3d(${(-2.5+4*fraction(t,140,1550)).toFixed(3)}%,${24*(1-slide)}%,0)`);
   const glide=fraction(t,265,1540);
   move(beam,`translate3d(${(glide*181-65).toFixed(3)}%,0,0)`);show(beam,pulse*.83);
   const travel=1-ease(t,587,1000),exit=ease(t,1222,1422);
   show(lock,1-exit);
   move(lock,`translateY(${travel*13-3*exit}%) scale(${1+.04*exit})`);
   draw(t,true,move,show);
   for(let i=0;i<letters.length;i++){
    const u=t-i*13,first=out(u,839,1163);
    show(letters[i],ease(u,834,1012));
    move(letters[i],`translateY(${.31*(1-first)}em)`);
   }
  };
 }

 // Keep the one-time introduction outside the room iframe. Its media session,
 // queue and shortcuts remain mounted throughout the transition.
 const stageSheet=new CSSStyleSheet();
 stageSheet.replaceSync(`:host{position:absolute;inset:0;outline:0;z-index:1000;display:block;isolation:isolate;overflow:hidden;--silk:url("/assets/reparty/afterglow.webp");--silk-wide:url("/assets/reparty/afterglow-wide.webp")}
svg g{transform-box:view-box;transform-origin:0 0}
.ag-logo{display:block;width:100%;height:100%;overflow:visible;pointer-events:none}
.ag-name{margin-top:-1.1cqh;font:730 min(12.8cqw,9cqh,78px)/1.24 'Reparty Manrope',Manrope,'Segoe UI',sans-serif;letter-spacing:-.055em;color:#f5f6ff;white-space:nowrap;position:relative}
.ag-name span{display:inline-flex;align-items:baseline}
.ag-name i{display:inline-block;font-style:normal}
.ag-curtain{position:absolute;inset:0;isolation:isolate;overflow:hidden;container-type:size;background:radial-gradient(ellipse 82% 73% at 50% 53%,#0f1c36 0%,#090e22 29%,#040915 62%,#02040a 100%);display:grid;place-items:center;pointer-events:none}
.ag-lock{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;margin-top:-7cqh}
.ag-glyph{position:relative;width:min(42.5cqw,32.5cqh,275px);aspect-ratio:1}
.ag-aurora,.ag-drape,.ag-slit,.ag-flare{position:absolute;pointer-events:none}
.ag-aurora{inset:-7%;background:radial-gradient(ellipse 25% 37% at 40% 43%,#7057e637,transparent),radial-gradient(ellipse 21% 31% at 62% 44%,#05b5ef2d,transparent)}
.ag-slit{top:46%;width:min(82%,720px);height:1px;opacity:0;background:linear-gradient(90deg,transparent,#9f84ff 26%,#f7fcff 50%,#74ddff 71%,transparent);box-shadow:0 0 12px #9e9aff75}
.ag-flare{top:46%;width:55%;height:12%;translate:0 -50%;background:radial-gradient(ellipse closest-side,#f3fcff 0%,#88cbffa1 4%,#9977ff3b 20%,transparent 76%);opacity:0}
.ag-drape{inset:auto -6% -1%;height:min(37cqh,62cqw);background-image:var(--silk);background-size:100% 100%;mix-blend-mode:screen;mask-image:linear-gradient(transparent,#000 15%);overflow:hidden}
.ag-beam{position:absolute;height:100%;width:66%;left:0;top:0;background:linear-gradient(110deg,#000 10%,#292639 37%,#8d8695 54%,#28283a 67%,#000 87%);mix-blend-mode:color-dodge}
@container (aspect-ratio > 1/1){
 .ag-drape{background-image:var(--silk-wide);height:39cqh}
 .ag-lock{margin-top:-8cqh}
}
`);
 let introduced=false,active=null;
 function play(drawer){
  if(!drawer.open||introduced||active||reduced.matches||hidden())return;
  introduced=true;cancelHovers();
  if('FontFace' in window){
   const font=new FontFace('Reparty Manrope','url("/assets/reparty/afterglow.woff2")',{weight:'200 800',display:'swap'});
   document.fonts.add(font);font.load().catch(()=>document.fonts.delete(font));
  }
  const host=document.createElement('div');
  host.className='repo-reparty-opening';host.tabIndex=-1;
  host.setAttribute('role','status');host.setAttribute('aria-label','Opening Reparty');
  const shadow=host.attachShadow({mode:'open'});
  shadow.adoptedStyleSheets=[stageSheet];
  shadow.innerHTML=curtain();
  const previous=document.activeElement,siblings=[...drawer.children].map(n=>[n,n.inert]);
  const animations=[];
  let done=false;
  function finish(restore=true){
   if(done)return;
   done=true;
   const focused=document.activeElement===host;
   for(const a of animations){a.onfinish=a.oncancel=null;a.cancel()}
   for(const [node,inert] of siblings)node.inert=inert;
   host.remove();
   drawer.removeEventListener('close',close);
   window.removeEventListener('repo-launcher-portal-visibility',visibility);
   document.removeEventListener('visibilitychange',visibility);
   reduced.removeEventListener('change',preference);
   active=null;
   if(restore&&drawer.open&&focused){
    const target=drawer.contains(previous)&&previous.getClientRects().length?previous:drawer.querySelector('iframe,button');
    target?.focus?.({preventScroll:true});
   }
  }
  function close(){finish(false)}
  function visibility(){
   const pause=hidden();
   for(const a of animations){
    if(pause&&a.playState==='running')a.pause();
    else if(!pause&&a.playState==='paused')a.play();
   }
  }
  function preference(){if(reduced.matches)finish()}
  try{
   const scene=sequence(shadow);
   drawer.append(host);
   animations.push(...tracks(scene,1550));
   animations.push(drawer.animate([{opacity:0},{opacity:1}],{duration:235,easing:'cubic-bezier(.32,0,.33,1)'}));
   for(const [node] of siblings){
    node.inert=true;
    animations.push(node.animate([{opacity:0},{opacity:0}],{duration:247}));
   }
   const leader=animations[0];
   leader.onfinish=leader.oncancel=()=>finish();
   active=finish;
   drawer.addEventListener('close',close);
   document.addEventListener('visibilitychange',visibility);
   window.addEventListener('repo-launcher-portal-visibility',visibility);
   reduced.addEventListener('change',preference);
   host.focus({preventScroll:true});
  }catch{finish()}
 }
 window.repoRepartyIntro=Object.freeze({play,stop(){active?.(false)},duration:1550});
})();
