import {SKOUT_MEAL} from "./skout-meal.mjs";
import {exposure,hearing,shoreSight,skoutFits,shelterGap} from "./skout-senses.mjs";
import {COAST_PARK,coastElevation} from "./coast-layout.mjs";
import {hideoutAt} from "./coast-hideout-layout.mjs";
import {shelterApproach,shelterBeats} from "./skout-shelter.mjs";
import {fieldSeconds} from "./field-day.mjs";

import {coastRoamState,patrolSpawn,paceCoast,resetPatrol} from "./skout-patrol.mjs";
import {patrolMargin} from "./skout-ground.mjs";

const arrivalHours=[9,16.5,19,21.5];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const point=(x,z)=>({x,z});
export function newSkout(slot,seed,t,position){
  const b={id:slot+1,slot,heading:0,stride:0,speed:0,phase:"patrol",at:t,scan:t,signal:0,target:null};
  const r=coastRoamState(b,seed),p=position??patrolSpawn(r);
  b.x=p.x;b.z=p.z;b.heading=((r.state>>>0)/4294967296)*Math.PI*2;
  return b;
}
function change(b,phase,t){b.phase=phase;b.at=t;}
function refuge(p){return hideoutAt(p.x,p.z)||dist(p,COAST_PARK)<4||p.z< -128;}
const speedBoost=1.10;
function advance(b,goal,pace,dt,other,patrol=false){
  pace*=speedBoost;
  const d=dist(b,goal);if(d<.06){b.speed=0;return 0;}
  b.pivot=false;
  const angle=Math.atan2(goal.x-b.x,goal.z-b.z),error=turn(b.heading,angle),rotation=dt*(patrol?2.25:3.65);
  if(Math.abs(error)>1.00){b.heading+=clamp(error,-rotation,rotation);b.speed=0;b.pivot=true;return 0;}
  const step=Math.min(d,pace*dt*(.55+.45*Math.cos(error))),clearance=shelterGap(b.x,b.z);
  for(const offset of [0,.33,-.33,.72,-.72,1.1,-1.1]){
    const a=angle+offset,x=b.x+Math.sin(a)*step,z=b.z+Math.cos(a)*step;
    if(!skoutFits(x,z,clearance)||Math.abs(coastElevation(x,z)-coastElevation(b.x,b.z))>.35+step*.85)continue;
    if(patrol){
      const margin=patrolMargin(x,z);
      if(margin<0&&margin<patrolMargin(b.x,b.z)+.00001)continue;
    }
    b.x=x;b.z=z;b.heading+=clamp(turn(b.heading,a),-dt*5.5,dt*5.5);b.stride+=step;b.speed=step/dt;return step;
  }
  b.speed=0;return 0;
}
// Detours end at the last visible position. They never update a hidden target.
function detour(b,goal){
  const cell=1.35,round=(n)=>Math.round(n/cell),ix=round(b.x),iz=round(b.z),key=(x,z)=>(x+200)*512+z+200;
  const open=[{x:ix,z:iz,g:0,cost:dist(b,goal),parent:null}],cost=new Map(),clear=new Map();
  const steps=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,-1],[-1,1]];
  function walk(x,z){const k=key(x,z);if(!clear.has(k))clear.set(k,skoutFits(x*cell,z*cell));return clear.get(k);}
  let picked=null;
  for(let n=0;n<300&&open.length;n++){
    let low=0;for(let i=1;i<open.length;i++)if(open[i].cost<open[low].cost)low=i;
    const at=open[low];open[low]=open.at(-1);open.pop();
    if(at.g>(cost.get(key(at.x,at.z))??Infinity))continue;
    const nextDist=Math.hypot(goal.x-at.x*cell,goal.z-at.z*cell);
    if(nextDist<1.9||nextDist<dist(b,goal)-5.3){picked=at;break;}
    for(const [dx,dz] of steps){
      const x=at.x+dx,z=at.z+dz,k=key(x,z),g=at.g+cell*(dx&&dz?1.415:1);
      if(g>20||g>=(cost.get(k)??Infinity)||!walk(x,z)||dx&&dz&&(!walk(x,at.z)||!walk(at.x,z)))continue;
      if(Math.abs(coastElevation(x*cell,z*cell)-coastElevation(at.x*cell,at.z*cell))>1.04)continue;
      cost.set(k,g);open.push({x,z,g,cost:g+Math.hypot(goal.x-x*cell,goal.z-z*cell),parent:at});
    }
  }
  const path=[];while(picked?.parent){path.push(point(picked.x*cell,picked.z*cell));picked=picked.parent;}return path.reverse();
}
function pursue(b,goal,pace,dt,all,t){
  if(b.route?.length&&dist(b,b.route[0])<.45)b.route.shift();
  const waypoint=b.route?.[0]||goal,before=dist(b,waypoint);
  const step=advance(b,waypoint,pace,dt,all);
  b.blocked=!b.pivot&&(step<.015||before-dist(b,waypoint)<step*.22)?(b.blocked||0)+dt:0;
  if(b.blocked>.23&&t>=(b.routeAt||0)){
    b.route=detour(b,goal);b.routeAt=t+1;
    if(b.route.length)b.blocked=0;
  }
  return step;
}


function leave(b,t){change(b,"search",t);b.target=null;b.speed=0;b.cool=t+10;b.lost=0;b.notice=0;b.suspect=null;b.heard=null;b.route=null;b.door=null;}
function walkAway(b,t){
  const center=b.shelterPoint,approach=b.door;leave(b,t);b.giveWay=null;b.doorLingering=!!approach;
  if(approach){
    // Follow the clear approach back out when rocks hem in either side of the door.
    for(const length of [6,4,2.5]){
      const dest=point(b.x-length*Math.sin(approach.heading),b.z-length*Math.cos(approach.heading));
      if(skoutFits(dest.x,dest.z)){b.giveWay=dest;return;}
    }
  }
  const out=Math.atan2(b.x-center.x,b.z-center.z);
  for(const off of [0,.42,-.42,.88,-.88]){
    const dest=point(b.x+7*Math.sin(out+off),b.z+7*Math.cos(out+off));
    if(skoutFits(dest.x,dest.z)){b.giveWay=dest;break;}
  }
}
function startWatch(b,p,t){resetPatrol(b);change(b,"watch",t);b.target=p.id;b.speed=0;b.unseen=0;b.checkAt=0;b.blocked=0;b.lost=0;b.notice=0;b.suspect=null;b.heard=null;b.route=null;b.last=point(p.x,p.z);}
export function provokeSkout(h,b,p,id){
  const t=h.time;if(b.phase==="catch"||refuge(p))return;
  if(h.skouts?.some(o=>o!==b&&o.target===id)||h.cursed?.actors?.some(o=>!o.death&&o.space==="coast"&&o.target===id))return;
  if(b.target===id&&["watch","cry","chase","reach"].includes(b.phase))return;
  startWatch(b,{...p,id},t);b.at=t-.55;
}
export function stepSkouts(h,l,crew,field,dt,events){
  if(!Number.isFinite(field))return;
  const all=h.skouts??=[],t=h.time, occupied=new Set();
  for(const a of h.cursed?.actors||[])if(!a.death&&a.space==="coast"&&["chase","grab","catch"].includes(a.phase))occupied.add(a.target);
  const period=l.progression?.period||0;
  const patrolCap=period>=6?4:period>=2?3:2;
  const slot=all.length<patrolCap?arrivalHours.findIndex((hour,i)=>field>=fieldSeconds(hour)&&!all.some(b=>b.slot===i)):-1;
  if(slot!==-1&&t>=(h.coastSpawnAt||0)){
    h.coastSpawnSeed??=(l.seed^0x3a857d19)>>>0;
    const rng={state:h.coastSpawnSeed};
    h.coastSpawnAt=t+3;
    for(let n=0;n<14;n++){
      const pos=patrolSpawn(rng);
      if(all.some(o=>dist(o,pos)<38)||crew.some(p=>dist(pos,p)<43||dist(pos,p)<95&&Math.cos((p.yaw??0)-Math.atan2(pos.x-p.x,pos.z-p.z))>.48&&shoreSight(pos,p)))continue;
      all.push(newSkout(slot,rng.state,t,pos));h.coastSpawnAt=t+65;break;
    }
    h.coastSpawnSeed=rng.state;
  }
  for(const b of all){
    coastRoamState(b,l.seed);
    b.prev={x:b.x,z:b.z,heading:b.heading,stride:b.stride};b.tick=t;b.interval=dt;
    const age=t-b.at,p=crew.find(p=>p.id===b.target);
    // A courier coming back through the entrance is exposed immediately, even mid-swing.
    if(b.door || b.phase==="search" || b.phase==="patrol"){
      const exiting=crew.find(c=>c.id===b.shelteredCourier && t-b.shelterAt<30 &&
        !refuge(c) && !occupied.has(c.id) && !all.some(o=>o!==b&&o.target===c.id) &&
        dist(c,b)<12 && shoreSight(b,c));
      if(exiting){
        startWatch(b,exiting,t);b.door=null;b.doorLingering=false;b.shelteredCourier=null;b.giveWay=null;
        b.clear=true;b.visionAt=t;b.chaseAt=t;b.pace=3.6;b.hardRun=0;change(b,"chase",t);
        continue;
      }
    }
    if(b.phase==="catch"){
      if(!b.victim||b.victim.y===undefined){leave(b,t);continue;}
      if(!b.swallowed&&!p){leave(b,t);continue;}
      if(!b.swallowed&&age>=SKOUT_MEAL){
        b.swallowed=true;const v=b.victim;
        h.bodies??=[];h.bodies=h.bodies.filter(a=>a.id!==b.target);
        h.bodies.push({id:b.target,x:v.x,y:coastElevation(v.x,v.z),z:v.z,yaw:b.heading,cause:"skout",outside:true,consumed:true,at:t});
        events.push({kind:"kill",id:b.target,cause:"skout",bird:b.id});
      }
      if(age>=SKOUT_MEAL+.75)leave(b,t);
      continue;
    }
    if(b.phase==="doorApproach"||b.phase==="doorBlows"){
      const door=b.door;
      if(!door){leave(b,t);continue;}
      if(b.phase==="doorBlows"){
        if(age>=shelterBeats.at(-1)+.92)walkAway(b,t);
      }else if(dist(b,door)>.12){
        pursue(b,door,Math.min(7,2.5+dist(b,door)),dt,all,t);
        if(age>6.0)walkAway(b,t);
      }else{
        b.speed=0;
        const delta=turn(b.heading,door.heading);
        b.heading+=clamp(delta,-4.8*dt,4.8*dt);
        if(Math.abs(delta)<.10){b.heading=door.heading;change(b,"doorBlows",t);}
      }
      continue;
    }
    if(b.target!=null&&(!p||refuge(p)||occupied.has(b.target))){
      const den=p&&hideoutAt(p.x,p.z);
      if(den){
        b.shelteredCourier=p.id;b.shelterAt=t;b.shelterPoint=point(den.x,den.z);
        const door=shelterApproach(den);
        if(["chase","reach","skid"].includes(b.phase)&&dist(b,door)<=18&&
          (b.lost||0)<2.0&&skoutFits(b.x,b.z)&&skoutFits(door.x,door.z)){
          b.target=null;b.door=door;b.route=null;b.blocked=0;b.giveWay=null;change(b,"doorApproach",t);
        }else walkAway(b,t);
      }else{leave(b,t);b.giveWay=null;}
      continue;
    }
    if(b.phase==="search"){
      if(b.giveWay&&age>.45&&dist(b,b.giveWay)>.6)pursue(b,b.giveWay,2.8,dt,all,t);
      else b.speed=0;
      if(b.speed>.01)b.doorLingering=false;
      if(age>3.3+(b.slot%3)*.48){change(b,"patrol",t);resetPatrol(b);b.cool=0;b.giveWay=null;b.doorLingering=false;}
    }
    // Saved expeditions may contain a Skout returning to a retired lookout post.
    if(b.phase==="return"){change(b,"patrol",t);resetPatrol(b);}
    if(b.phase==="listen"){
      if(b.heard && dist(b,b.heard)>1.6)pursue(b,b.heard,3.8,dt,all,t);
      else b.speed=0;
      if(!b.heard||t-(b.lastSoundAt??b.at)>4){change(b,"patrol",t);b.heard=null;b.route=null;}
    }
    if(b.phase==="patrol")paceCoast(b,all,t,dt,advance);
    if(["patrol","listen","search"].includes(b.phase)){
      if(t<b.scan)continue;
      const sample=clamp(t-(b.examined??t-.18),.05,.36);b.examined=t;b.scan=t+.09;
      const available=crew.filter(c=>{
        return !refuge(c)&&!occupied.has(c.id)&&!all.some(o=>o!==b&&o.target===c.id);
      });
      let spotted=null,strength=0,heard=null,loudest=0;
      for(const c of available){
        const light=exposure(b,c,field);
        if(light>strength&&shoreSight(b,c)){spotted=c;strength=light;}
        const sound=hearing(b,c);if(sound>loudest){loudest=sound;heard=c;}
      }
      if(heard){
        if(shoreSight(b,heard)){
          b.doorLingering=false;startWatch(b,heard,t);b.at=t-1.35;continue;
        }
        if(b.phase!=="listen"){b.route=null;b.blocked=0;b.doorLingering=false;change(b,"listen",t);}
        b.heard=point(heard.x,heard.z);b.lastSoundAt=t;
      }
      if(spotted && (t>=(b.cool||0) || dist(b,spotted)<6)){
        if(b.suspect!==spotted.id)b.notice=0;
        b.suspect=spotted.id;b.notice=(b.notice||0)+strength*sample;
        if(b.notice>=1.2){startWatch(b,spotted,t);continue;}
      }else b.notice=Math.max(0,(b.notice||0)-sample*1.35);
      continue;
    }
    if(!p)continue;
    if(b.phase==="watch"||b.phase==="cry"){
      b.heading+=clamp(turn(b.heading,Math.atan2(p.x-b.x,p.z-b.z)),-dt*3.8,dt*3.8);
      if(t>=(b.checkAt||0)){b.blockedSight=!shoreSight(b,p);b.checkAt=t+.13;}
      b.unseen=b.blockedSight?(b.unseen||0)+dt:0;
      if(b.unseen>.50||dist(b,p)>102){b.unseen=0;leave(b,t);continue;}
      if(b.phase==="watch"&&age>=1.95){change(b,"cry",t);b.signal++;b.cryAt=t;}
      else if(b.phase==="cry"&&age>=.87){change(b,"chase",t);b.chaseAt=t;b.speed=0;b.pace=0;b.hardRun=0;}
      continue;
    }
    if(b.phase==="skid"){
      const aim=b.lunge,pace=aim?Math.max(0,aim.pace*(1-age/.58)):0;
      if(pace>.06)advance(b,point(b.x+aim.x*pace*dt*speedBoost,b.z+aim.z*pace*dt*speedBoost),pace,dt,all);
      else b.speed=0;
      if(age>=1.02){
        if(exposure(b,p,field)>.0&&shoreSight(b,p)){change(b,"chase",t);b.pace=2.8;b.nextReach=t+.60;}
        else leave(b,t);
      }
      continue;
    }
    if(b.phase==="reach"){
      const aim=b.lunge??{x:Math.sin(b.heading),z:Math.cos(b.heading),from:point(b.x,b.z),pace:5.5};
      const ahead=(p.x-b.x)*aim.x+(p.z-b.z)*aim.z,side=Math.abs((p.x-aim.from.x)*aim.z-(p.z-aim.from.z)*aim.x);
      const stride=aim.pace*speedBoost*dt;
      const travel=Math.min(stride,side<.84?Math.max(0,ahead-1.13):stride);
      if(travel>.012)advance(b,point(b.x+aim.x*travel,b.z+aim.z*travel),aim.pace,dt,all);
      else b.speed=0;
      if(age<.32)continue;
      const depth=(p.x-b.x)*aim.x+(p.z-b.z)*aim.z;
      if(depth>-.22&&depth<1.77&&side<.81&&shoreSight(b,p)&&!refuge(p)){
        change(b,"catch",t);b.speed=0;b.swallowed=false;
        b.victim={x:p.x,y:coastElevation(p.x,p.z)+1.5-.48*(p.crouch||0),z:p.z};
      }else{change(b,"skid",t);b.speed=aim.pace;}
      continue;
    }
    if(b.phase==="chase"){
      if(b.speed>6.8*speedBoost)b.hardRun=(b.hardRun||0)+dt;
      if(b.hardRun>12.5+(b.slot%3)*.7){leave(b,t);continue;}
      if(t>=(b.visionAt||0)){b.clear=shoreSight(b,p);b.visionAt=t+.18;}
      if(b.clear){b.last=point(p.x,p.z);b.lost=0;}else b.lost+=dt;
      if(b.lost>3.65||dist(b,p)>110){leave(b,t);continue;}
      const pace=Math.min(8.45,(b.pace||0)+dt*5.35);b.pace=pace;
      if(b.clear&&dist(b,p)<1.62&&t>=(b.nextReach||0)){const gap=Math.max(.1,dist(b,p));
        const ax=(p.x-b.x)/gap,az=(p.z-b.z)/gap;
        b.lunge={from:point(b.x,b.z),x:ax,z:az,pace:clamp(b.pace,4.75,7.65)};
        change(b,"reach",t);continue;}
      if(dist(b,p)>1.27||!b.clear)pursue(b,b.last,pace,dt,all,t);else b.speed=0;
      if(b.blocked>1.75){b.blocked=0;leave(b,t);}
    }
  }
}

