import {fieldSeconds} from "./field-day.mjs";
import {exhibits,floatPad,RIMESSA_PARK} from "./rimessa-layout.mjs";
import {walkYard,openYardLine} from "./tronick-yard.mjs";
import {footing,sees,distance} from "./berty-path.mjs";
import {planTrip,sector,walkTrip,explore,doorPatrolDue} from "./dungeon-patrol.mjs";
import {mayArrive,recordArrival} from "./encounter-budget.mjs";

export const TRONICKS=Object.freeze({
  drummer:{home:exhibits.drummer,yaw:.59,height:5.09,sole:.53},
  moon:{home:exhibits.moon,yaw:-.80,height:4.11,sole:.98},
  bird:{home:exhibits.bird,yaw:.23,height:5.1,sole:.55},
  nonna:{home:floatPad,yaw:0,height:7.2,sole:.94}
});
const gate={x:12,z:-19.28},hours=[13,16.5,20.5],stations=[{x:2,z:17},{x:15,z:4},{x:-12,z:-3},{x:12,z:-12},{x:-15,z:18}];
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export const tronickOrder=seed=>{
  const list=["drummer","moon","bird"],n=seed>>>0;
  if(n&1)list.reverse();return list.slice(n%3).concat(list.slice(0,n%3));
};
export function newTronick(id,t){
  const d=TRONICKS[id];return {id,site:"rimessa",phase:"release",at:t,pos:{x:d.home.x,z:d.home.z,feet:0},heading:d.yaw,
    stride:0,speed:0,height:d.height,cool:t+4,target:null,stepAt:t,serial:0};
}
function change(b,name,t){
  b.phase=name;b.at=t;b.trip=null;b.yardPath=null;b.serial++;
}
function dropPoint(b){
  const {home}=TRONICKS[b.id];return {x:home.x,z:home.z+home.d/2+(b.id==="nonna"?1.68:.88),feet:0};
}
function sheltered(l,p,inside){
  return inside?distance(p,l.spawn)<3.3:distance(p,gate)<2.6||distance(p,RIMESSA_PARK)<3.7;
}
function hear(l,b,crew,onlyLoud=false){
  const inside=b.site==="circus";let best=null,max=0;
  for(const p of crew){
    if(sheltered(l,p,inside)||p.climbing)continue;
    const foot=clamp(p.noise||0),voice=p.speech&&distance(p,p.speech)<3?p.speech.reach:0;
    if(onlyLoud&&foot<.73&&voice<8)continue;
    const reach=Math.max(foot*27,voice*2.25);
    const d=distance(b.pos,p);if(reach<1||d>=reach)continue;
    const clear=inside?sees(l,{...b.pos,y:b.pos.feet+1.0},{...p,y:p.y??l.floor(p.x,p.z)+1.2}):
      b.phase==="release"||openYardLine(b.pos,p);
    const score=reach*(clear?1:.46)-d+(b.target===p.id?.8:0);
    if(score>max){best=p;max=score;}
  }
  return best;
}
function mark(b,p,t){b.last={x:p.x,z:p.z,feet:p.floorY};b.target=p.id;b.heard=t;b.searching=false;}
// Only a courier actually tracked to the yard door can carry their pursuer across.
// Leave time for the client to load the interior before its first indoor pose arrives.
function trackDoor(h,players,yard,t){
  let nearest=null;
  for(const b of h.tronicks){
    if(b.site!=="rimessa"||b.crossTo||b.pursuingDoor||b.target==null)continue;
    const target=yard.find(p=>p.id===b.target);
    if(target){
      if(distance(target,gate)<=7 && distance(b.pos,gate)<=26 && t-b.heard<12){
        b.doorTarget=target.id;b.doorAt=t;
      }else b.doorTarget=null;
    }else if(b.doorTarget===b.target&&t-b.doorAt<6&&players.some(p=>p.id===b.target)){
      if(!nearest||distance(b.pos,gate)<distance(nearest.pos,gate))nearest=b;
    }
  }
  if(!nearest||h.tronicks.some(b=>b.pursuingDoor))return;
  for(const b of h.tronicks)if(b.doorTarget===nearest.target)b.doorTarget=null;
  nearest.pursuingDoor=true;
  change(nearest,"gate",t);
}
function clearHeight(l,b){
  let height=TRONICKS[b.id].height;
  for(const offset of [-2.35,-.95,0,.85,1.65]){
    const x=b.pos.x+Math.sin(b.heading)*offset,z=b.pos.z+Math.cos(b.heading)*offset;
    const space=l.headroom(x,z,.36);
    if(space>0)height=Math.min(height,space+Math.min(0,l.floor(x,z)-b.pos.feet)-.14);
  }
  return Math.max(.95,height);
}
function follow(l,b,goal,pace,t,dt){
  if(b.site==="rimessa"){walkYard(b,goal,pace,dt);return;}
  const direct=distance(b.pos,goal);
  if(direct<12&&direct>.03){
    const n=Math.ceil(direct/.32);let clear=true;
    for(let j=1;j<=n;j++)if(!l.fits(b.pos.x+(goal.x-b.pos.x)*j/n,b.pos.z+(goal.z-b.pos.z)*j/n,.40,0,1.12)){clear=false;break;}
    if(clear){
      const u=Math.min(1,pace*dt/direct),dx=goal.x-b.pos.x,dz=goal.z-b.pos.z;
      const pos=footing(l,b.pos.x+dx*u,b.pos.z+dz*u,b.pos.feet);
      if(pos){b.heading=Math.atan2(dx,dz);b.stride+=u*direct;b.pos=pos;b.trip=null;return;}
    }
  }
  if(t<(b.retry||0))return;
  if(!b.trip||distance(b.trip.end,goal)>2&&t>=b.replan&&b.stride-b.planStride>.7){
    if(!planTrip(l,b,sector(l,goal),goal)){b.badEdge=null;b.retry=t+.4;return;}
    b.replan=t+.72;b.planStride=b.stride;
  }
  if(walkTrip(l,b,"tronick",pace,dt)==="blocked")b.retry=t+.36;
}
function combat(l,h,b,crew,t,dt,events){
  const inside=b.site==="circus";
  let p=b.phase==="windup"?null:hear(l,b,crew);
  // Keep a fleeing courier in view after the ratchet, including a quiet target on the far side.
  const tracked=crew.find(v=>v.id===b.target);
  if(!p&&tracked&&b.phase==="chase"&&!sheltered(l,tracked,inside)&&!tracked.climbing){
    const dx=tracked.x-b.pos.x,dz=tracked.z-b.pos.z,d=Math.hypot(dx,dz);
    if(d<22 && dx*Math.sin(b.heading)+dz*Math.cos(b.heading)>.30*d &&
      (inside?sees(l,{...b.pos,y:b.pos.feet+Math.min(1.65,b.height-.18)},{...tracked,y:tracked.y??l.floor(tracked.x,tracked.z)+1.5}):openYardLine(b.pos,tracked,.12)))p=tracked;
  }
  if(p){
    if(b.doorTrail?.until!=null)delete b.doorTrail;
    mark(b,p,t);
  }else if(inside&&b.phase!=="windup"&&doorPatrolDue(b,t)){
    if(b.phase!=="roam")change(b,"roam",t);
    b.target=null;b.last=null;b.searching=false;
    return false;
  }
  if(b.phase==="windup"){
    const age=t-b.at,victim=crew.find(v=>v.id===b.target);
    // Follow the initial tell briefly, then commit to the planted foot and strike direction.
    if(victim && age<=.19){
      const angle=Math.atan2(victim.x-b.pos.x,victim.z-b.pos.z);
      const turn=Math.atan2(Math.sin(angle-b.heading),Math.cos(angle-b.heading));
      b.heading+=clamp(turn,-dt*2.8,dt*2.8);
    }
    if(age>.16 && age<.55){
      const n=Math.min(dt,.13)*2.8,goal={x:b.pos.x+n*Math.sin(b.heading),z:b.pos.z+n*Math.cos(b.heading)};
      if(inside){
        const pos=l.fits(goal.x,goal.z,.4,0,1.12)&&footing(l,goal.x,goal.z,b.pos.feet);
        if(pos && Math.abs(pos.feet-b.pos.feet)<.4){b.pos=pos;b.stride+=n;}
      }else if(openYardLine(b.pos,goal,b.id==="nonna"?1.55:.6)){
        b.pos={...goal,feet:0};b.stride+=n;
      }
    }
    if(age<.48)return true;
    const gap=victim?distance(b.pos,victim):Infinity;
    const forward=victim?(victim.x-b.pos.x)*Math.sin(b.heading)+(victim.z-b.pos.z)*Math.cos(b.heading):0;
    const clear=victim&&!victim.climbing&&!sheltered(l,victim,inside)&&gap<(inside?1.92:2.25)&&(gap<.65||forward>gap*.34)&&
      (inside?Math.abs(l.floor(victim.x,victim.z)-b.pos.feet)<.7&&sees(l,{...b.pos,y:b.pos.feet+.88},{...victim,y:victim.y??b.pos.feet+1.2}):openYardLine(b.pos,victim));
    if(clear&&t>=(h.tronickHurt?.[victim.id]||0)){
      (h.tronickHurt??={})[victim.id]=t+2.25;
      events.push({kind:"tronickHit",cause:"tronicks",id:victim.id,damage:b.id==="nonna"?55:40});
    }
    b.cool=t+2.65;change(b,"recover",t);return true;
  }
  if(b.phase==="recover"&&t-b.at<.86)return true;
  if(p&&!["alarm","chase","recover"].includes(b.phase)){change(b,"alarm",t);b.speed=0;}
  if(b.phase==="alarm"&&t-b.at<1.15)return true;
  if(b.phase==="alarm"||b.phase==="recover")change(b,"chase",t);
  if(b.phase!=="chase")return false;
  if(!crew.length||!b.last||t-b.heard>26){change(b,"roam",t);b.target=null;b.last=null;return false;}
  const target=crew.find(v=>v.id===b.target);
  if(target&&t>=b.cool&&t>=(h.tronickHurt?.[target.id]||0)&&!h.tronicks.some(other=>other!==b&&other.site===b.site&&other.phase==="windup"&&other.target===target.id)&&!sheltered(l,target,inside)&&distance(b.pos,target)<(inside?1.82:2.08)&&
    (inside?sees(l,{...b.pos,y:b.pos.feet+.88},{...target,y:target.y??b.pos.feet+1.2}):openYardLine(b.pos,target))){
    b.heading=Math.atan2(target.x-b.pos.x,target.z-b.pos.z);b.speed=0;change(b,"windup",t);return true;
  }
  b.speed=Math.min(b.id==="nonna"?6.35:8.05,b.speed+dt*4.35);
  if(!b.searching&&distance(b.pos,b.last)>.55){follow(l,b,b.last,b.speed,t,dt);return true;}
  // Search rooms and lanes around the last actual sound while the player stays silent.
  b.searching=true;
  if(inside)explore(l,b,"tronick",l.seed+b.id.length,2.85,dt,t);
  else patrolYard(b,2.7,dt);
  return true;
}
function patrolYard(b,speed,dt){
  const i=b.station??(b.id==="moon"?1:b.id==="nonna"?2:0),goal=stations[i];
  walkYard(b,goal,speed,dt);if(distance(b.pos,goal)<.65)b.station=(i+2)%stations.length;
}
// The whole crew changing sides wakes existing actors independently of the new-spawn budget.
function moveBetweenSites(l,h,b,players,yard,t,dt){
  const inside=b.site==="circus",other=inside?yard:players,here=inside?players:yard;
  const destination=inside?"rimessa":"circus";
  const followsExit=inside && b.doorTrail?.until>t && other.some(p=>p.id===b.doorTrail.id);
  const relocate=h.tronickCrewSite===destination && t-h.tronickCrewAt>=1.35;
  if(!b.crossTo && !b.pursuingDoor && b.phase!=="enter" && (relocate||followsExit)){
    b.crossTo=destination;b.badEdge=null;b.retry=0;b.speed=Math.max(b.speed||0,2.6);
    b.target=followsExit?b.doorTrail.id:null;b.last=null;
    change(b,"gate",t);
  }
  if(!b.crossTo)return false;
  if(b.phase!=="cross" && !relocate && !other.some(p=>p.id===b.target) && here.length){
    b.crossTo=null;b.target=null;change(b,"roam",t);return false;
  }
  if(b.phase!=="cross"){
    const goal=inside?l.spawn:gate;
    b.speed=Math.min(5.5,b.speed+dt*2.8);
    if(distance(b.pos,goal)>.35)follow(l,b,goal,b.speed,t,dt);
    if(distance(b.pos,goal)<=.35 && t>=(h.tronickGateAt||0) && !h.tronicks.some(q=>q!==b&&q.phase==="cross")){
      b.heading=inside?0:Math.PI;change(b,"cross",t);
    }
    return true;
  }
  if(t-b.at<1.65)return true;
  const pos=inside?{...gate,feet:0}:footing(l,l.spawn.x,l.spawn.z);
  if(!pos){change(b,"gate",t);return true;}
  b.site=destination;b.pos=pos;b.prev=null;b.heading=inside?0:Math.PI;b.speed=0;
  b.height=inside?2.35:Math.min(clearHeight(l,b),2.35);b.width=undefined;
  b.doorTrail=null;b.crossTo=null;b.pursuingDoor=false;b.doorTarget=null;b.last=null;b.target=null;
  b.cool=t+2.1;b.entryAt=t;h.tronickGateAt=t+1.8;change(b,"enter",t);
  return true;
}
function update(l,h,b,players,yard,field,dt,events){
  const t=h.time,inside=b.site==="circus",crew=inside?players:yard;
  b.prev={x:b.pos.x,z:b.pos.z,feet:b.pos.feet,heading:b.heading,stride:b.stride,height:b.height};b.stepAt=t;b.interval=dt;
  if(b.phase==="release"){
    const point=dropPoint(b),d=TRONICKS[b.id].home,u=clamp((t-b.at-.87)/2.48);
    const ease=k=>{k=clamp(k);return k*k*(3-2*k);};
    const s=.40*ease(u/.51)+.60*ease((u-.47)/.53);
    b.pos={x:d.x+(point.x-d.x)*s,z:d.z+(point.z-d.z)*s,feet:0};
    if(u>=1)change(b,b.last?"alarm":"roam",t);
    return;
  }
  if(moveBetweenSites(l,h,b,players,yard,t,dt))return;
  if(b.pursuingDoor){
    const target=players.find(p=>p.id===b.target);
    if(target)b.doorAt=t;
    if(yard.some(p=>p.id===b.target)||t-b.doorAt>3){
      b.pursuingDoor=false;b.doorTarget=null;b.last=null;b.target=null;change(b,"roam",t);
    }else if(b.phase==="gate"){
      b.speed=Math.min(b.id==="nonna"?5.95:7.65,b.speed+dt*3.45);
      walkYard(b,gate,b.speed,dt);
      if(target&&distance(b.pos,gate)<.24&&!h.tronicks.some(q=>q!==b&&q.phase==="cross")){
        b.heading=Math.PI;change(b,"cross",t);
      }
      return;
    }
  }
  if(b.phase==="cross"){
    if(b.pursuingDoor&&!players.some(p=>p.id===b.target))return;
    if(!b.pursuingDoor&&(!players.length||!mayArrive(h,players.length,field,null,true))){change(b,"roam",t);return;}
    if(t-b.at>1.65){
      const pos=footing(l,l.spawn.x,l.spawn.z);
      if(!pos){b.pursuingDoor=false;change(b,"roam",t);return;}
      b.site="circus";b.pos=pos;b.prev=null;b.heading=Math.PI;
      if(b.pursuingDoor){b.last={...pos};b.heard=t;b.searching=true;}
      else {b.target=null;b.last=null;}
      b.pursuingDoor=false;b.doorTarget=null;b.height=clearHeight(l,b);
      b.entryAt=t;b.cool=t+5;b.height=Math.min(b.height,2.35);change(b,"enter",t);recordArrival(h);
    }
    return;
  }
  if(b.phase==="enter"){if(!inside)b.height=Math.min(TRONICKS[b.id].height,b.height+dt*5);if(t-b.at<1.20)return;if(!inside)b.height=TRONICKS[b.id].height;change(b,b.target!=null?"chase":"roam",t);}
  if(!inside&&b.target!=null&&b.doorTarget===b.target&&t-b.doorAt<6&&!crew.some(p=>p.id===b.target)&&!players.some(p=>p.id===b.target))return;
  if(!combat(l,h,b,crew,t,dt,events)){
    if(inside){explore(l,b,"tronick",l.seed^b.id.charCodeAt(0),2.1,dt,t);}
    else if(b.id!=="nonna"&&players.length&&(!yard.length||h.tronicks.filter(a=>a.site==="rimessa").length>1)&&mayArrive(h,players.length,field,null,true)&&
      !h.tronicks.some(a=>a!==b&&(a.phase==="cross"||a.phase==="gate"))){
      if(b.phase!=="gate")change(b,"gate",t);
      walkYard(b,gate,2.65,dt);if(distance(b.pos,gate)<.47)change(b,"cross",t);
    }else{if(b.phase==="gate")change(b,"roam",t);patrolYard(b,b.id==="nonna"?1.45:1.8,dt);}
  }
  if(inside){
    const height=clearHeight(l,b);b.height=Math.min(height,b.height+dt*2.6);
    const dx=Math.cos(b.heading),dz=-Math.sin(b.heading);
    let span=0;
    for(const side of [-1,1]){
      let reach=.4;
      for(let n=.55;n<=1.8;n+=.15){
        if(!l.fits(b.pos.x+side*dx*n,b.pos.z+side*dz*n,.08,0,.86))break;
        reach=n;
      }
      span+=reach;
    }
    b.width=span;
  }
}
export function stepTronicks(h,l,players,yard,field,dt,events){
  if(!l.circus||!Number.isFinite(field))return;
  const list=h.tronicks??=[],t=h.time;
  const sequence=tronickOrder(l.seed);
  if(t>=(h.tronickNext||0)){
    const i=sequence.findIndex((id,n)=>field>=fieldSeconds(hours[n])&&!list.some(b=>b.id===id));
    if(i>=0){list.push(newTronick(sequence[i],t));h.tronickNext=t+17;}
  }
  if(field>=fieldSeconds(15)&&!list.some(b=>b.id==="nonna")&&t>=(h.nonnaListen||0)){
    h.nonnaListen=t+.18;const b=newTronick("nonna",t),p=hear(l,b,yard,true);
    if(p){mark(b,p,t);list.push(b);}
  }
  const crewSite=players.length?(yard.length?null:"circus"):(yard.length?"rimessa":null);
  if(crewSite!==h.tronickCrewSite){h.tronickCrewSite=crewSite;h.tronickCrewAt=t;}
  trackDoor(h,players,yard,t);
  for(const b of list){
    update(l,h,b,players,yard,field,dt,events);
    if(t<(b.nextSightCheck||0))continue;
    b.nextSightCheck=t+.24;
    const inside=b.site==="circus",crew=inside?players:yard;
    const observer={...b.pos,y:b.pos.feet+Math.min(b.height-.16,TRONICKS[b.id].height*.79)};
    const seen=crew.some(p=>{
      const dx=p.x-b.pos.x,dz=p.z-b.pos.z,d=Math.hypot(dx,dz);
      if(d>23||d<.01||(dx*Math.sin(b.heading)+dz*Math.cos(b.heading))/d<.35)return false;
      if(inside)return sees(l,observer,{...p,y:p.y??l.floor(p.x,p.z)+1.52});
      // The float is itself solid. Start the sightline at its rim during the uncoupling.
      if(b.phase==="release"){
        const pad=TRONICKS[b.id].home,edge=Math.max(0,Math.min(
          Math.abs(dx)>.001?(pad.w*.5+.58)*d/Math.abs(dx):Infinity,
          Math.abs(dz)>.001?(pad.d*.5+.58)*d/Math.abs(dz):Infinity));
        return d<edge||openYardLine({x:b.pos.x+dx*edge/d,z:b.pos.z+dz*edge/d},p,.08);
      }
      return openYardLine(b.pos,p,.08);
    });
    if(seen){
      if(t-(b.lastSeen??-100)>2.2&&t-(b.sightingAt??-100)>7)b.sightingAt=t;
      b.lastSeen=t;
    }
  }
}

