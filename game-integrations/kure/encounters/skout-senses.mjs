import {rescaleFieldTime} from "./field-day.mjs";
import {coastElevation,fitsCoast} from "./coast-layout.mjs";
import {COAST_HIDEOUTS,hideoutLocal,hideoutAt,hideoutFits,hideoutSheltered} from "./coast-hideout-layout.mjs";
import {coastProps} from "./skout-shore-props.mjs";

const grid=new Map(),cell=8;
const key=(x,z)=>((x+256)*512+z+256);
for(const [x,z,rx,rz,angle,top] of coastProps){
  const radius=Math.max(rx,rz)+.45,base=coastElevation(x,z);
  const height=top??(base+(rx>3&&rz>3?Math.min(8,Math.min(rx,rz)*.78):Math.min(rx,rz)<.34?2.9:rx>rz*1.55?Math.min(rx,rz)*.85:1.65));
  const prop={x,z,rx,rz,c:Math.cos(angle),s:Math.sin(angle),height,top:top??Infinity};
  for(let i=Math.floor((x-radius)/cell);i<=Math.floor((x+radius)/cell);i++)for(let j=Math.floor((z-radius)/cell);j<=Math.floor((z+radius)/cell);j++){
    const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(prop);
  }
}
function solid(x,z,r,h,eyes){
  const rows=grid.get(key(Math.floor(x/cell),Math.floor(z/cell)));if(!rows)return false;
  for(const p of rows){
    if(h>=(eyes?p.height:p.top))continue;
    const dx=x-p.x,dz=z-p.z;
    if(((dx*p.c-dz*p.s)/(p.rx+r))**2+((dx*p.s+dz*p.c)/(p.rz+r))**2<1)return true;
  }
  return false;
}
// Leave space for the forward-hanging skull and the outside sweep of a planted hand.
export function shelterGap(x,z){
  let nearest=Infinity;
  for(const p of COAST_HIDEOUTS){
    if(Math.abs(x-p.x)>7||Math.abs(z-p.z)>7)continue;
    const q=hideoutLocal(p,x,z),a=Math.abs(q.x)-p.width*.48,b=Math.abs(q.z)-p.depth*.48;
    nearest=Math.min(nearest,Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b)));
  }
  return nearest;
}
export function skoutFits(x,z,previousGap=Infinity){
  const gap=shelterGap(x,z);
  return (gap>=1.66||gap>previousGap+.001)&&fitsCoast(x,z,.34,0,1.5,false)&&!hideoutSheltered(x,z)&&!solid(x,z,.34,coastElevation(x,z)+.012,false);
}
export function shoreSight(b,p){
  const dx=p.x-b.x,dz=p.z-b.z,range=Math.hypot(dx,dz);
  if(hideoutAt(p.x,p.z))return false;
  const eye=coastElevation(b.x,b.z)+1.81,ty=p.y??coastElevation(p.x,p.z)+1.53-.50*(p.crouch||0);
  const n=Math.max(1,Math.ceil(range/.85));
  for(let k=1;k<n;k++){
    const u=k/n,x=b.x+dx*u,z=b.z+dz*u,h=eye+(ty-eye)*u,floor=coastElevation(x,z);
    if(floor+.09>h||solid(x,z,.025,h,true)||h-floor<2.10&&!hideoutFits(x,z,.03,0))return false;
  }
  return true;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function exposure(b,p,field){
  const d=Math.hypot(p.x-b.x,p.z-b.z),facing=d<.01?1:((p.x-b.x)*Math.sin(b.heading)+(p.z-b.z)*Math.cos(b.heading))/d;
  if(facing<.24&&d>4.0)return 0;
  const crouch=clamp(p.crouch||0,0,1),movement=clamp((p.speed||0)/1.5,0,1),night=clamp((field-rescaleFieldTime(1000))/rescaleFieldTime(500),0,1);
  const light=p.lit===true?1:0;
  const range=(67+11*movement-43*crouch-7*night+light*(3+9*night))*(.59+.41*clamp((facing-.24)/.62,0,1));
  if(d>range)return 0;
  return (1.02+.66*(1-d/range)+.23*movement)*(.98-.48*crouch);
}
export function hearing(b,p){
  const d=Math.hypot(p.x-b.x,p.z-b.z),noise=clamp(p.noise||0,0,1);
  const reach=Math.max(p.speech?Math.min(32,p.speech.reach*2.2):0,p.jukeOn&&p.jukeHeld?34:0,noise>.15?3+23*noise**2:0);
  return Math.max(0,2*reach-d);
}

