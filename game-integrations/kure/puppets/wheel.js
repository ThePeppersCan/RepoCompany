import {CAST,EXPRESSIONS} from "./cast.mjs";
const style=document.createElement("link");
style.rel="stylesheet";style.href=new URL("./wheel.css",import.meta.url);document.head.append(style);
const read=(key,max)=>{try{const n=Number(localStorage.getItem("kure.puppet."+key));return Number.isInteger(n)&&n>=0&&n<max?n:0;}catch{return 0;}};
const save=(key,n)=>{try{localStorage.setItem("kure.puppet."+key,n);}catch{}};
export function puppetWheel(parent,{releasePointer,restorePointer,onChange}){
  const panel=document.createElement("div");panel.className="kp-veil";panel.hidden=true;
  panel.innerHTML='<section class="kp-wheel" role="dialog" aria-modal="true" aria-label="Puppet expressions"><div class="kp-rim"></div><div class="kp-hub"><i aria-hidden="true"></i><strong></strong><span class="kp-picker"><button type="button" aria-label="Previous puppet">‹</button><b></b><button type="button" aria-label="Next puppet">›</button></span></div></section>';
  parent.append(panel);
  const [wheel]=panel.children,hub=wheel.querySelector(".kp-hub"),name=hub.querySelector("b"),label=hub.querySelector("strong"),portrait=hub.querySelector("i");
  let actor=read("actor",5),selected=read("expression",5),hover=selected,active=false,overSector=false,openingPointer=false;
  const choices=EXPRESSIONS.map((e,i)=>{
    const b=document.createElement("button");b.type="button";b.className="kp-choice";b.setAttribute("aria-label",e);
    const a=i*2*Math.PI/5,point=(r,d)=>[50+r*Math.sin(d),50-r*Math.cos(d)];
    const points=[];for(let j=0;j<=14;j++)points.push(point(49,a-.60+1.2*j/14));
    for(let j=14;j>=0;j--)points.push(point(25,a-.60+1.2*j/14));
    b.style.clipPath="polygon("+points.map(([x,y])=>x+"% "+y+"%").join(",")+")";
    const [x,y]=point(36.8,a);b.style.setProperty("--x",x+"%");b.style.setProperty("--y",y+"%");
    const wrap=document.createElement("span"),img=document.createElement("i"),txt=document.createElement("b");
    img.setAttribute("aria-hidden","true");txt.textContent=e;wrap.append(img,txt);b.append(wrap);
    b.onpointermove=()=>{overSector=true;mark(i);};b.onpointerleave=()=>{overSector=false;};
    b.onclick=()=>{mark(i);close(true);};wheel.append(b);return b;
  });
  const face=()=>new URL("./"+CAST[actor].id+"-faces.webp",import.meta.url).href;
  function mark(i){
    hover=(i+5)%5;const url=face();
    for(let k=0;k<5;k++){const b=choices[k];b.setAttribute("aria-pressed",String(k===hover));
      const img=b.querySelector("i");img.style.backgroundImage='url("'+url+'")';img.style.backgroundPosition=(k*25)+"% center";}
    portrait.style.backgroundImage='url("'+url+'")';portrait.style.backgroundPosition=(hover*25)+"% center";
    label.textContent=EXPRESSIONS[hover];name.textContent=CAST[actor].name;
  }
  function cycle(step){actor=(actor+step+5)%5;save("actor",actor);mark(hover);onChange(actor);}
  hub.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>cycle(i?1:-1));
  function close(commit,restore=true){
    if(!active)return;
    if(commit){selected=hover;save("expression",selected);}
    active=false;panel.hidden=true;overSector=openingPointer=false;
    if(restore)restorePointer();
  }
  function open(){
    if(active){close(false);return;}
    active=true;openingPointer=true;overSector=false;mark(selected);panel.hidden=false;
    releasePointer();choices[selected].focus({preventScroll:true});
  }
  panel.oncontextmenu=e=>e.preventDefault();
  panel.onpointerdown=e=>{if(e.target===panel&&e.button===0)close(false);};
  window.addEventListener("pointerup",e=>{if(active&&e.button===2){if(openingPointer&&overSector)close(true);openingPointer=false;}},true);
  document.addEventListener("keydown",e=>{
    if(!active)return;e.preventDefault();e.stopImmediatePropagation();
    if(e.code==="Escape")close(false);
    else if(e.code==="Enter"||e.code==="Space")close(true);
    else if(["ArrowDown","ArrowRight","Tab"].includes(e.code))mark(hover+(e.shiftKey?-1:1));
    else if(["ArrowLeft","ArrowUp"].includes(e.code))mark(hover-1);
    else if(e.code==="KeyQ")cycle(e.shiftKey?-1:1);
    else if(/^Digit[1-5]$/.test(e.code)){mark(+e.code.slice(-1)-1);close(true);}
  },true);
  window.addEventListener("blur",()=>close(false,false));
  return {get active(){return active;},get actor(){return actor;},get selected(){return selected;},cycle,open,close};
}
