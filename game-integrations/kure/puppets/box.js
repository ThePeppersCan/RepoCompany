import * as T from "../vendor/three.module.min.js";
import {CAST} from "./cast.mjs";
import {prewarmPuppet} from "./model.js";
const cx=.81,cz=1.115,hw=.212,hd=.158,base=.016;
const bounds=new T.Box3(new T.Vector3(cx-hd-.035,base,cz-hw-.025),new T.Vector3(cx+hd+.035,.38,cz+hw+.025));
const ray=new T.Ray(),hit=new T.Vector3();
export function boxInReach(eye,dir){ray.set(eye,dir);return !!ray.intersectBox(bounds,hit)&&eye.distanceTo(hit)<1.78;}
export function boxBlocks(x,z,r=.23){return Math.hypot(Math.max(0,Math.abs(x-cx)-hd),Math.max(0,Math.abs(z-cz)-hw))<r;}
function boardMap(){
  const c=document.createElement("canvas");c.width=256;c.height=128;const g=c.getContext("2d");g.fillStyle="#a88760";g.fillRect(0,0,256,128);
  let seed=87;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<5200;i++){g.fillStyle=random()<.5?"rgba(231,209,166,.14)":"rgba(40,22,14,.13)";g.fillRect(random()*256,random()*128,random()*3+.3,1);}
  for(let x=0;x<256;x+=5){g.fillStyle="rgba(76,46,26,.048)";g.fillRect(x,0,1,128);}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function labelMap(){const c=document.createElement("canvas");c.width=512;c.height=128;const g=c.getContext("2d");g.fillStyle="#c7b697";g.fillRect(0,0,512,128);g.strokeStyle="#73634f";g.lineWidth=3;g.strokeRect(10,10,492,108);g.fillStyle="#362e28";g.textAlign="center";g.font="bold 48px Georgia";g.fillText("HAND PUPPETS",256,80);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
export function buildPuppetBox(scene){
 const root=new T.Group();root.name="Cardboard puppet box";root.position.set(cx,base,cz);root.rotation.y=-Math.PI/2;scene.add(root);
 const board=new T.MeshStandardMaterial({map:boardMap(),roughness:1}), cut=new T.MeshStandardMaterial({color:0x9b784f,roughness:1}), dark=new T.MeshStandardMaterial({color:0x473527,roughness:1});
 const backing=new T.MeshStandardMaterial({color:0x6e5948,roughness:1});
 function panel(x,y,z,w,h,d,m=board,parent=root){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
 panel(0,.014,0,hw*2,.020,hd*2,dark);panel(0,.094,hd,hw*2,.181,.009);panel(0,.11,-hd,hw*2,.217,.009);
 for(const s of [-1,1]){panel(s*hw,.10,0,.009,.195,hd*2);panel(s*hw,.200,0,.010,.004,hd*2,cut);}
 panel(0,.186,hd,hw*2,.004,.01,cut);
 const hinges=[];
 function flap(x,y,z,w,d,axis,rest,opened){const pivot=new T.Group();root.add(pivot);pivot.position.set(x,y,z);
  const side=axis==="z";panel(side?Math.sign(x)*d/2:0,0,side?0:Math.sign(z)*d/2,side?d:w,.006,side?w:d,board,pivot);hinges.push({pivot,axis,rest,opened});pivot.rotation[axis]=rest;}
 flap(0,.215,-hd,hw*1.97,.108,"x",1.78,1.24);flap(0,.185,hd,hw*1.97,.072,"x",-.49,.39);
 flap(-hw,.20,0,hd*1.92,.057,"z",-1.26,-.40);flap(hw,.20,0,hd*1.92,.057,"z",1.37,.61);
 panel(-.104,.091,hd+.005,.051,.178,.0015,new T.MeshStandardMaterial({color:0x967546,roughness:.62}));
 const label=new T.Mesh(new T.PlaneGeometry(.225,.056),new T.MeshStandardMaterial({map:labelMap(),roughness:1}));label.position.set(.019,.116,hd+.006);label.rotation.z=.023;root.add(label);
 const slots=[[-.13,.059,-.065],[-.001,.055,-.077],[.14,.058,-.070],[-.080,.032,.057],[.091,.031,.059]];
 for(const x of [-.073,.071])panel(x,.076,-.053,.004,.123,.17,backing);
 const bundles=slots.map(([x,y,z],i)=>{const g=new T.Group();g.position.set(x,y,z);g.rotation.set(-.19-.13*(i%2),[.16,-.07,-.18,.17,-.14][i],[.07,-.11,.08,.14,-.13][i]);g.scale.setScalar([.221,.245,.203,.205,.223][i]);root.add(g);return g;});
 let primed=false,spread=0;
 return {update(rack,open,dt){
   if(!primed){primed=true;bundles.forEach((g,i)=>prewarmPuppet(i).then(({g:geo,materials})=>{const mesh=new T.Mesh(geo,materials);mesh.morphTargetInfluences[0]=-.60;g.add(mesh);}).catch(()=>{}));}
   spread+=((open?1:0)-spread)*(1-Math.exp(-11*dt));
   for(const h of hinges)h.pivot.rotation[h.axis]=h.rest+(h.opened-h.rest)*spread;
   bundles.forEach((g,i)=>{g.visible=!rack[i];});
 }};
}
export function boxMenu(parent,{unlock,lock,choose}){
 const overlay=document.createElement("div");overlay.hidden=true;overlay.className="kp-case";
 overlay.innerHTML='<section role="dialog" aria-label="Hand puppet box" aria-modal="true"><header><h2>Hand puppets</h2><button type="button" aria-label="Close puppet box">×</button></header><div class="kp-tray"></div><footer><span role="status"></span><button type="button">Return puppet</button></footer></section>';
 parent.append(overlay);const tray=overlay.querySelector(".kp-tray"),msg=overlay.querySelector("[role=status]"),put=overlay.querySelector("footer button");
 let generation=0,busy=false,current=-1;
 async function pick(i){if(busy||overlay.hidden)return;const n=generation;busy=true;msg.textContent=i<0?"Returning…":"Taking "+CAST[i].name+"…";
   try{const result=await choose(i);if(generation!==n)return;if(result.ok)close();else msg.textContent=result.message;}catch{if(n===generation)msg.textContent="Couldn’t reach the crew. Try again.";}finally{if(n===generation)busy=false;}}
 const cards=CAST.map((p,i)=>{const b=document.createElement("button");b.type="button";b.innerHTML='<i></i><strong></strong><small></small>';b.querySelector("strong").textContent=p.name;b.querySelector("i").style.backgroundImage='url("'+new URL("./"+p.id+"-faces.webp",import.meta.url).href+'")';b.onclick=()=>pick(i);tray.append(b);return b;});
 function refresh(rack,id){current=rack.indexOf(id);cards.forEach((b,i)=>{const owned=rack[i]===id,other=rack[i]&&!owned;const label=owned?"In your hand":other?"With crew":"Take";b.disabled=!!(owned||other);const s=b.querySelector("small");if(s.textContent!==label)s.textContent=label;});put.hidden=current<0;}
 function close(restore=true){if(overlay.hidden)return;generation++;busy=false;overlay.hidden=true;if(restore)lock();}
 overlay.querySelector("header button").onclick=()=>close();put.onclick=()=>pick(-1);overlay.onpointerdown=e=>{if(e.target===overlay)close();};
 document.addEventListener("keydown",e=>{if(overlay.hidden)return;e.stopImmediatePropagation();if(e.code==="Escape"){e.preventDefault();close();}else if(/^Digit[1-5]$/.test(e.code)){e.preventDefault();const i=+e.code.slice(-1)-1;if(!cards[i].disabled)pick(i);}else if(e.code==="Tab"){const focus=[...overlay.querySelectorAll("button")].filter(b=>!b.disabled&&!b.hidden);e.preventDefault();focus[(focus.indexOf(document.activeElement)+(e.shiftKey?-1:1)+focus.length)%focus.length]?.focus();}},true);
 return {get active(){return !overlay.hidden;},open(rack,id){generation++;busy=false;overlay.hidden=false;msg.textContent="Choose a puppet to take.";refresh(rack,id);unlock();(cards.find(b=>!b.disabled)||put).focus();},refresh,close};
}
