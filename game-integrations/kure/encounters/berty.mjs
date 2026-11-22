import {stepHazards} from "./checkpoint-hazards.mjs";
import {blastFieldMonsters} from "./olive-combat.mjs";
import {roomAt,roomContains,roomFloor,roomClearance,shaftAt,surfaceAt} from "./dungeon-layout.mjs";
import {stepSheet} from "./winding-sheet.mjs";
import {stepPeggy} from "./peggy.mjs";
import {stepLisca} from "./lisca.mjs";
import {stepSkouts} from "./skout.mjs";
import {stepCursed} from "./cursed.mjs";
import {explore,sector,observeDoorPursuits,walkAwayFromDoor,doorPatrolDue} from "./dungeon-patrol.mjs";
import {stepPippo} from "./pippo.mjs";
import {stepMagra} from "./magra.mjs";
import {stepBramb} from "./bramb.mjs";
import {stepTronicks} from "./tronicks.mjs";
import {stepHans} from "./hans.mjs";
import {mayArrive,recordArrival,firstGate,openingPressure} from "./encounter-budget.mjs";
import {aggressionScale,fieldSeconds,rescaleFieldTime} from "./field-day.mjs";
import {stepBells,bellDanger} from "./bellheads.mjs";
import {stepCreel} from "./creelback.mjs";
import {scheduleBertyCall} from "./berty-audio.mjs";
import {distance,footing,facing,looks,sees,travel,escapeRoute} from "./berty-path.mjs";
// The wick window starts when the server extinguishes the lantern.
export const RELIGHT_SECONDS=2.4;
const touch=.82;
function roll(state){
  let x=(state.rng>>>0)||0x9e3779b9;
  x^=x<<13;x^=x>>>17;x^=x<<5;state.rng=x>>>0;
  return state.rng/4294967296;
}
// Each expedition has four indoor spawn opportunities across the field day.
// Store the result so loading the same expedition never rolls it again.
export function expeditionSpawn(seed,day=0){
  const dice={rng:(seed^Math.imul(day+1,0x9e3779b1))>>>0};
  roll(dice);roll(dice);
  const underground=57+Math.floor(roll(dice)*39);
  const experience=Math.min(1,Math.max(0,day)/16);
  for(const [earliest,spread,chance] of [[190,133,.11],[466,152,.18],[836,152,.25],[1188,200,.32]]){
    const at=earliest+Math.floor(roll(dice)*spread);
    if(roll(dice)<chance*(1+.24*experience))return {at,underground};
  }
  return {at:null,underground};
}
const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const combat=new Set(["warning","charge","draw","blackout","drop","feed"]);
export function createHunt(){return {time:0,inside:0,nextNest:0,serial:0,birds:[],quietUntil:0,bodies:[]};}
export const adjacent=(l,a,b)=>a===b||l.corridors.some(c=>c.a===a&&c.b===b||c.a===b&&c.b===a);
export function clearSight(room,a,b){
  for(let i=0,n=Math.max(1,Math.ceil(Math.hypot(distance(a,b),b.y-a.y)/.4));i<=n;i++){
    const t=i/n,x=mix(a.x,b.x,t),z=mix(a.z,b.z,t),y=mix(a.y,b.y,t);
    if(room.market){if(!roomContains(room,x,z)||!room.market.air(x,y,z))return false;continue;}
    const floor=roomFloor(room,x,z);if(!roomContains(room,x,z)||y<floor-.05||y>floor+roomClearance(room,x,z)+.15)return false;
    for(const o of room.solids){
      if(y>floor+o.height+.03||/water|well|pool/.test(o.kind))continue;
      const dx=x-o.x,dz=z-o.z,c=Math.cos(o.angle||0),s=Math.sin(o.angle||0);
      if(((dx*c+dz*s)/(o.rx+.03))**2+((-dx*s+dz*c)/(o.rz+.03))**2<1)return false;
    }
  }return true;
}
export function perchFor(room,salt=0){
  if(!room||!room.id||room.water?.kind==="well")return null;
  const edges=room.polygon;
  for(let j=0;j<edges.length;j++){
    const [x,z]=edges[((room.seed+salt+j)>>>0)%edges.length];
    const spot={x:mix(x,room.x,.23),z:mix(z,room.z,.23)};
    if(!roomContains(room,spot.x,spot.z))continue;
    const d=Math.max(1,distance(spot,room));spot.y=roomFloor(room,spot.x,spot.z)+1.08;
    if(clearSight(room,spot,spot))return {...spot,nx:(room.x-spot.x)/d,nz:(room.z-spot.z)/d};
  }return null;
}
const roomSpots=new WeakMap();
function shelters(layout,r){
  if(roomSpots.has(r))return roomSpots.get(r);
  const list=[];
  function add(x,z){const p=footing(layout,x,z);if(p)list.push(p);}
  for(let i=0;i<r.polygon.length;i+=2){
    const [x,z]=r.polygon[i];add(mix(x,r.x,.24),mix(z,r.z,.24));
  }
  for(const o of r.solids)if(o.height>1.1){
    for(let i=0;i<6;i++){const a=i*Math.PI/3;add(o.x+Math.cos(a)*(o.rx+.93),o.z+Math.sin(a)*(o.rz+.93));}
  }
  add(r.safePoint.x,r.safePoint.z);roomSpots.set(r,list);return list;
}
function nest(layout,crew,salt,opening=false){
  if(opening){
    const nearby=new Set(crew.map(p=>sector(layout,p)));
    for(const id of [...nearby])for(const door of layout.rooms[id].portals){
      const c=layout.corridors[door.corridorId];nearby.add(c.a===id?c.b:c.a);
    }
    const spots=[];
    for(const id of nearby){
      const r=layout.rooms[id];if(!id||r.water?.kind==="well")continue;
      for(const spot of shelters(layout,r)){
        const range=Math.min(...crew.map(p=>distance(spot,p)));
        if(range<13||range>34||distance(spot,layout.exit)<13)continue;
        spots.push({spot,r,range});
      }
    }
    for(const {spot,r} of spots.sort((a,b)=>a.range-b.range)){
      if(crew.every(p=>!sees(layout,p,{...spot,y:spot.y+.4}))){
        const lair=layout.rooms.reduce((a,b)=>a.depth>b.depth?a:b);
        return {room:r.id,home:{...spot,nx:0,nz:1},lair:lair.id};
      }
    }
  }
  const rooms=layout.rooms.filter(r=>r.id&&r.water?.kind!=="well"&&crew.every(p=>distance(r,p)>23)).sort((a,b)=>Math.min(...crew.map(p=>distance(a,p)))-Math.min(...crew.map(p=>distance(b,p))));
  for(const r of rooms)for(const spot of shelters(layout,r)){
    if(crew.every(p=>distance(spot,p)>23&&!sees(layout,p,{...spot,y:spot.y+.48}))){
      const lair=layout.rooms.filter(q=>q.id&&q.water?.kind!=="well").sort((a,b)=>distance(b,layout.spawn)-distance(a,layout.spawn))[salt%3]||r;
      return {room:r.id,home:{...spot,nx:0,nz:1},lair:lair.id};
    }
  }return null;
}
function change(b,name,time){
  if(b.phase===name)return;
  b.phase=name;b.at=time;b.signal=(b.signal||0)+1;b.path=[];b.pathGoal=null;b.replan=0;b.waitUntil=0;
}
function initialize(l,b,t){
  if(b.behaviour===2)return;
  const r=l.rooms[b.room]||l.rooms[1],old=b.pos||b.home;
  const ground=footing(l,old.x,old.z)||shelters(l,r)[0]||footing(l,r.safePoint.x,r.safePoint.z);
  if(!ground)return;
  b.pos={...ground};b.prev={...ground};b.stride=0;b.heading??=0;b.lastStep=t;b.interval=.1;
  b.lair??=r.id;b.anger=0;b.retreats=0;b.phase="";b.behaviour=2;b.target=null;
  change(b,"stalk",t);
}
function escape(l,b,crew,t){
  const path=escapeRoute(l,b.pos,crew,b.spottedLit?14:8);
  b.path=path;b.hide=path.at(-1)||null;b.pathGoal=b.hide;b.lastHide=t;
}
function retreat(l,b,crew,t,watcher=null){
  b.retreats=(b.retreats||0)+1;b.stare=0;b.bold=false;b.spotted=!!watcher;b.spottedLit=!!watcher?.lit;
  b.flankSide=-(b.flankSide||1);
  b.retreatFor=b.retreats%3===0?8.6:4.4;
  b.cool=t+b.retreatFor;b.target=watcher?.id??b.target;
  b.willStand=!!watcher&&roll(b)<.25;b.pressure??={};
  change(b,"retreat",t);
  escape(l,b,crew,t);
}
// Count the courier's own steps towards the animal. Its path bending towards
// a stationary courier must never be mistaken for pursuit.
export function retreatFromSaw(l,b,attacker,t){
  initialize(l,b,t);
  if(!b.pos)return;
  b.carry=null;b.anger=0;retreat(l,b,[attacker],t,attacker);
  b.staggerUntil=t+.16;
}
function readAdvance(b,p,t,dt){
  b.pressure??={};
  const prev=b.pressure[p.id];
  const d=distance(p,b.pos),gap=prev?t-prev.at:Infinity;
  // The room can tick on a teammate's packet between two poses from this
  // courier. Measure a new displacement over its actual sample interval.
  const interval=prev?Math.min(.36,t-(prev.sampleAt??prev.at)):dt;
  const shifted=!!prev && Math.hypot(p.x-prev.x,p.z-prev.z)>.003;
  const fresh=gap<.5 && Math.hypot(p.x-prev.x,p.z-prev.z)<=8.5*interval+.12;
  const sampleAt=shifted || !prev ? t : prev.sampleAt??prev.at;
  const dx=fresh?p.x-prev.x:0,dz=fresh?p.z-prev.z:0;
  const advance=(dx*(b.pos.x-p.x)+dz*(b.pos.z-p.z))/Math.max(.1,d);
  const backing=advance<-.45*dt;
  const metres=backing?0:Math.max(0,Math.min(6,(fresh?prev.metres:0)+Math.min(advance,8*interval)-(advance<.04*dt?.95*dt:0)));
  const pinned=d<3.6&&!backing&&(b.phase==="standoff"||!b.path?.length||b.escapeSpeed<1);
  const hold=pinned?(fresh?prev.hold:0)+dt:0;
  const advancing=fresh && advance>.7*interval;
  const lastForward=advancing?t:prev?.lastForward??-1;
  const steady=fresh && t-(prev.lastForward??-1)<.36;
  const seconds=advancing?(steady?prev.seconds+interval:dt):steady&&!shifted?prev.seconds:0;
  return b.pressure[p.id]={x:p.x,z:p.z,at:t,sampleAt,metres,seconds,lastForward,hold,backing};
}
function nearestCrew(list,pos){return list.reduce((n,p)=>!n||distance(pos,p)<distance(pos,n)?p:n,null);}
function behind(l,b,p){
  const s=Math.sin(p.yaw||0),c=Math.cos(p.yaw||0);
  const range=distance(b.pos,p),reserve=range>4.5;
  const shoulder=(b.pos.x-p.x)*c+(b.pos.z-p.z)*s;
  if(b.flankTarget!==p.id||!b.flankSide){b.flankTarget=p.id;b.flankSide=Math.abs(shoulder)>.6?Math.sign(shoulder):(b.id%2?1:-1);}
  const side=b.flankSide,back=reserve?Math.min(4.2,range*.39):.52;
  const width=reserve?Math.min(3.1,range*.25):.16;
  for(const [aft,across] of [[back,side*width],[back,-side*width],[back,0],[1.15,.65*side],[.52,0],[0,0]]){
    const goal=footing(l,p.x-s*aft+c*across,p.z+c*aft+s*across,p.floorY);
    if(goal)return goal;
  }return null;
}
function attack(b,p,t,method){
  b.darkWarning=false;b.gazeWarning=false;b.target=p.id;b.focus={x:p.x,y:p.y,z:p.z};b.bold=method==="charge";change(b,method,t);
}
function contact(l,b,p,t){
  b.wasSnuffed=false;b.target=p.id;
  if(!p.lit){change(b,"drop",t);return;}
  change(b,"draw",t);
}
function strike(h,b,p,t,events){
  if(events.some(e=>e.kind==="kill"&&e.id===p.id))return;
  const d=Math.max(.001,distance(b.pos,p)),nx=(b.pos.x-p.x)/d,nz=(b.pos.z-p.z)/d;
  b.eye={x:p.x,y:p.y,z:p.z};b.heading=Math.atan2(-nx,-nz);
  b.target=p.id;b.carry=p.id;b.hood=p.hood||0;
  h.bodies??=[];h.bodies=h.bodies.filter(v=>v.id!==p.id);
  h.bodies.push({id:p.id,hood:b.hood,...b.eye,yaw:b.heading,bird:b.id});
  change(b,"feed",t);events.push({kind:"kill",id:p.id,bird:b.id});h.quietUntil=t+17;
}
export function birdPose(room,b,t){
  const p=b.pos||b.home,a=b.prev||p,u=clamp((t-(b.lastStep??t))/Math.max(.06,b.interval||.1));
  return {x:mix(a.x,p.x,u),y:mix(a.y,p.y,u),z:mix(a.z,p.z,u),cling:0,drop:b.phase==="feed"?1:0};
}
export function restHunt(h,dt,patrolling=false){
  const d=Math.max(0,Math.min(.28,dt||0));
  if(h.bells&&!patrolling)h.bells.at+=d;
  for(const a of patrolling?[]:h.cursed?.actors||[]){
    for(const k of ["at","chaseAt","graceUntil","voiceAt","nextGoal","nextStep","lastStep"])if(Number.isFinite(a[k])&&(k!=="at"||a.phase!=="catch"))a[k]+=d;
  }
  if(h.creel){h.creel.air={};if(["listen","strike","grip","gape"].includes(h.creel.phase)&&h.creel.biteAt==null){h.creel.phase="recoil";h.creel.hit=null;h.creel.tug=null;h.creel.at=h.time;}}h.time+=d;h.emptyFor=(h.emptyFor||0)+d;
  for(const b of h.birds){if(!b.death&&b.behaviour===2){b.at+=d;b.cool=(b.cool||0)+d;if(Number.isFinite(b.nextCall))b.nextCall+=d;}}
}
export function stepHunt(h,l,players,book,field,dt,outside=[],sackFor=null,allSacks=null,solo=false){
  dt=Math.max(0,Math.min(.28,dt||0));
  const marketField=field;
  if(l.market){
    if(!l.circus&&!players.length&&!h.inside&&(!Number.isFinite(field)||field<fieldSeconds(13)))return [];
    if(!l.circus&&(l.progression?.harvestRevision!==3||!Number.isFinite(field)))field=h.inside+(players.length?dt:0);
  }
  h.roomCount=l.rooms.length;
  if(outside.length)observeDoorPursuits(h,l,players,outside);
  if(!players.length){
    restHunt(h,dt,true);const events=[];if(h.hans)stepHans(h,l.circus||l,[],field,dt,events);
    if(book.verdict==="lost")return events;
    stepHazards(h,l,players,dt,events,solo,book.looseHerbs,blastFieldMonsters);
    if(l.market&&!l.circus)stepLisca(h,l.seed,outside,marketField,dt,events);
    if(l.circus)stepTronicks(h,l,[],outside,field,dt,events);
    if(h.pippo)stepPippo(h,l,[],field,dt,events);
    if(h.magra)stepMagra(h,l,[],field,dt,events);
    if(h.bramb)stepBramb(h,l,[],field,dt,events);
    if(!l.market)stepSkouts(h,l,outside,field,dt,events);
    if(h.bells&&h.bells.phase!=="waiting")stepBells(h,l,[],book,field,dt,events);
    if(h.sheet)stepSheet(h,l,[],book,field,dt,events);
    if(h.peggy)stepPeggy(h,l,[],book,field,dt,events);
    if(h.creel)stepCreel(h,l,[],book,events,field,dt);
    if(h.cursed?.actors.length){
      stepCursed(h,l,[],field,dt,events,l.market?[]:outside);
      h.cursed.actors=h.cursed.actors.filter(b=>b.shore||h.emptyFor<85+(b.seed>>>0)%26);
    }
    for(const b of h.birds){
      if(b.death||h.time<(b.rehearseUntil||0))continue;
      initialize(l,b,h.time);if(!b.pos)continue;
      if(b.carry!=null||combat.has(b.phase)){
        if(h.emptyFor<4)continue;
        const body=h.bodies?.find(v=>v.id===b.carry);
        if(body)Object.assign(body,{x:b.pos.x,y:surfaceAt(l,b.pos.x,b.pos.z)?.y??b.pos.y-1.08,z:b.pos.z,yaw:b.heading});
        b.carry=b.target=null;b.anger=0;change(b,"stalk",h.time);
      }
      b.prev={...b.pos};b.lastStep=h.time;b.interval=dt;
      explore(l,b,"bird",l.seed^b.id,2.55,dt,h.time);
    }
    return events;
  }
  const t=h.time+=dt;h.inside+=dt;
  const events=[];if(book.verdict==="lost")return events;
  stepHazards(h,l,players,dt,events,solo,book.looseHerbs,blastFieldMonsters);
  if(l.market&&!l.circus)stepLisca(h,l.seed,outside,marketField,dt,events);
  const crew=players.filter(p=>!p.climbing&&!shaftAt(l,p.x,p.z));
  const free=crew.filter(p=>!h.birds.some(b=>b.carry===p.id)&&!(h.creel?.hit===p.id&&["grip","gape"].includes(h.creel.phase))&&!h.cursed?.actors.some(b=>b.target===p.id&&["grab","catch"].includes(b.phase)));
  stepHans(h,l.circus||l,free,field,dt,events);
  const mobile=free.filter(p=>!(h.hans?.phase==="grip"&&h.hans.target===p.id));
  if(l.circus)stepTronicks(h,l,mobile,outside,field,dt,events);
  stepPippo(h,l,mobile,field,dt,events,players);
  stepBramb(h,l,mobile,field,dt,events);
  stepMagra(h,l,mobile,field,dt,events);
  h.spawn??=expeditionSpawn(l.seed,book.totalDays||0);
  const opening=openingPressure(h,l,crew,book,field);
  const scheduled=h.spawn.at!==null&&field>=firstGate(h,rescaleFieldTime(h.spawn.at))&&h.inside>=firstGate(h,h.spawn.underground);
  if(!h.birds.length&&!h.serial&&(scheduled||opening==="berty")&&t>=h.nextNest&&mayArrive(h,crew.length,field)){
    h.nextNest=t+9;const place=nest(l,players,(h.serial||0)+1,opening==="berty");
    if(place){h.birds.push({...place,id:++h.serial,at:t,signal:0,...(opening==="berty"?{nextCall:t+2.2}:{})});recordArrival(h);}
  }
  stepPeggy(h,l,crew,book,field,dt,events,sackFor,allSacks,opening==="peggy");
  stepSheet(h,l,crew,book,field,dt,events);
  stepCreel(h,l,crew,book,events,field,dt);
  stepBells(h,l,crew,book,field,dt,events);
  stepCursed(h,l,crew,field,dt,events,l.market?[]:outside);
  if(!l.market)stepSkouts(h,l,outside,field,dt,events);
  const resuming=h.resuming||h.emptyFor>=3;
  h.resuming=false;h.emptyFor=0;
  // Migrate the old two-hunter saves, keeping the courier or body already involved.
  if(h.birds.length>1)h.birds=[h.birds.find(b=>b.carry!=null)||h.birds.find(b=>combat.has(b.phase))||h.birds[0]];
  for(const b of h.birds){
    if(b.death||t<(b.rehearseUntil||0)||t<(b.staggerUntil||0))continue;
    initialize(l,b,t);if(!b.pos)continue;b.prev={...b.pos};b.lastStep=t;b.interval=dt;
    b.floorY=b.pos.feet??surfaceAt(l,b.pos.x,b.pos.z)?.y??b.pos.y-1.08;
    b.rng??=(l.seed^Math.imul(b.id+1,0x85ebca6b)^Math.imul(1+(book.totalDays||0),0xc2b2ae35))>>>0;
    if(resuming)b.gaze=null;
    if(resuming&&b.phase!=="feed"&&b.phase!=="haul"){
      b.anger=0;retreat(l,b,players,t);h.quietUntil=Math.max(h.quietUntil||0,t+7);
    }
    scheduleBertyCall(b,l.seed,t);
    const age=t-b.at;
    if(b.phase==="feed"||b.phase==="haul"){
      if(b.phase==="feed"&&age<1.65)continue;
      change(b,"haul",t);const r=l.rooms[b.lair]||l.rooms[b.room];
      const dest=shelters(l,r).at(-1)||b.home;
      const arrived=travel(l,b,dest,3.65,dt,t);
      const body=h.bodies?.find(c=>c.id===b.carry);
      if(body){const x=b.pos.x-Math.sin(b.heading)*.79,z=b.pos.z-Math.cos(b.heading)*.79;
        const ground=footing(l,x,z)||b.pos;Object.assign(body,{x:ground.x,y:ground.y-1.08,z:ground.z,yaw:b.heading});}
      if(arrived||t-b.at>36){b.carry=null;retreat(l,b,players,t);}
      continue;
    }
    const closest=nearestCrew(crew,b.pos);
    const previous=crew.find(c=>c.id===b.target);
    const target=b.phase==="stalk" && previous && closest && distance(b.pos,previous)<distance(b.pos,closest)+3?previous:closest;
    const victim=combat.has(b.phase)?(b.phase==="charge"?previous||target:previous):target;
    const shadowed=p=>!p.lit&&b.shadowId===p.id&&t<(b.shadowUntil||0);
    // Without a beam, the courier has to pick out the eyes directly.
    const watchers=crew.filter(c=>!shadowed(c)&&(c.lit||distance(c,b.pos)<9.25)&&looks(l,c,b.pos,c.lit?.63:.89));
    const watcher=nearestCrew(watchers,b.pos);
    const free=!(h.hans?.phase==="grip"&&h.hans.target===victim?.id)&&!(["unfold","chase"].includes(h.peggy?.phase)&&distance(b.pos,h.peggy.pos)<14)&&!h.cursed.actors.some(a=>a.space!=="coast"&&["latch","reveal","grab","chase","catch"].includes(a.phase)&&distance(a.pos,b.pos)<15)&&!bellDanger(h,victim||b.pos)&&!((["listen","strike","grip","gape"].includes(h.creel?.phase)||t<(h.creel?.protectedUntil||0))&&(h.creel.victim===victim?.id||distance(b.pos,h.creel)<12))&&!h.birds.some(o=>o!==b&&combat.has(o.phase))&&t>=h.quietUntil;
    if(!victim){
      if(combat.has(b.phase))retreat(l,b,players,t);
      walkAwayFromDoor(l,b,"bird",2.55,dt,t);continue;
    }
    const p=victim,d=distance(b.pos,p),eye={...b.pos,y:b.pos.y+.39};
    const clear=d<31&&sees(l,p,eye);
    if(b.doorTrail?.until!=null){
      if(clear)delete b.doorTrail;
      else if(doorPatrolDue(b,t)){
        change(b,"stalk",t);b.anger=0;b.target=null;
        if(walkAwayFromDoor(l,b,"bird",2.55,dt,t))continue;
      }
    }
    if(b.phase==="warning"){
      const move=readAdvance(b,p,t,dt);
      b.heading=Math.atan2(p.x-b.pos.x,p.z-b.pos.z);b.focus={x:p.x,y:p.y,z:p.z};
      if(!clear||(b.darkWarning&&p.lit)||d>b.warningRange+.9||move.backing||(b.gazeWarning&&facing(p,eye)<.72)){
        retreat(l,b,players,t);continue;
      }
      if(age>=(b.warningTime??.62)){b.anger=Math.max(3.2,b.anger||0);attack(b,p,t,"charge");}
      continue;
    }
    if(b.phase==="blackout"){
      if(p.lit||d>2.75||!clear){retreat(l,b,players,t);h.quietUntil=t+5;continue;}
      if(age>=RELIGHT_SECONDS)change(b,"drop",t);
      else continue;
    }
    if(b.phase==="drop"){
      if(!clear||d>2.75||b.wasSnuffed&&p.lit){retreat(l,b,players,t);continue;}
      if(d>touch)travel(l,b,footing(l,p.x,p.z,p.floorY),5.2,dt,t);
      if(distance(b.pos,p)<=touch&&Math.abs(eye.y-p.y)<1.3)strike(h,b,p,t,events);
      else if(t-b.at>1.45)retreat(l,b,players,t);
      continue;
    }
    if(b.phase==="draw"){
      if(!clear||d>2.05||watcher&&!b.bold&&d>touch){retreat(l,b,players,t,watcher);continue;}
      b.heading=Math.atan2(p.x-b.pos.x,p.z-b.pos.z);
      if(!p.lit){change(b,"drop",t);continue;}
      if(age>=.6){b.wasSnuffed=true;events.push({kind:"snuff",id:p.id,bird:b.id});change(b,"blackout",t);}
      continue;
    }
    if(b.phase==="charge"){
      b.anger=Math.max(0,(b.anger||0)-dt);
      if(!b.anger){retreat(l,b,players,t);continue;}
      b.target=p.id;
      if(d<=touch&&clear){contact(l,b,p,t);continue;}
      travel(l,b,footing(l,p.x,p.z,p.floorY),7.25,dt,t);continue;
    }
    b.focus={x:p.x,y:p.y,z:p.z};
    // An unlit courier can catch the eyes before the animal can read their
    // intentions. Lock onto the individual who actually stepped towards it.
    // A quick check buys a retreat. Sustained eye contact is an explicit,
    // bounded challenge even if a watched doorway offers no safe escape route.
    // A clearly visible, unlit courier within a few strides gives away their silhouette.
    // Require continuous exposure, then let a relight or retreat interrupt the warning.
    if(free && !p.lit && clear && d<4.3 && Math.abs(eye.y-p.y)<1.4 && t>=(b.darkReady||0)){
      b.darkExposure=b.darkSubject===p.id?(b.darkExposure||0)+dt:dt;b.darkSubject=p.id;
      if(b.darkExposure>=.65){
        b.warningRange=d;b.warningTime=.78;b.darkReady=t+5;b.darkExposure=0;
        attack(b,p,t,"warning");b.darkWarning=true;continue;
      }
    }else{b.darkSubject=null;b.darkExposure=0;}
    const challenger=nearestCrew(watchers.filter(w=>distance(w,b.pos)<(w.lit?17:9.25)&&facing(w,eye)>.91),b.pos);
    if(free&&challenger){
      const g=b.gaze,range=distance(challenger,b.pos);
      const backing=g&&g.id===challenger.id&&((challenger.x-g.x)*(challenger.x-b.pos.x)+(challenger.z-g.z)*(challenger.z-b.pos.z))>.42*dt*range;
      const elapsed=g?.id===challenger.id&&t-g.at<.38&&!backing?g.elapsed+dt:0;
      b.gaze={id:challenger.id,at:t,elapsed,x:challenger.x,z:challenger.z};
      if(elapsed>=1.28+.32*Math.min(1,range/16)){
        b.gaze=null;b.warningTime=.78;b.warningRange=range;
        attack(b,challenger,t,"warning");b.gazeWarning=true;continue;
      }
    }else b.gaze=null;
    if(b.phase==="appraise"){
      const subject=crew.find(c=>c.id===b.target);
      const watching=subject && watchers.includes(subject) && facing(subject,eye)>.86;
      if(!free || !watching || subject.lit){
        retreat(l,b,players,t,watcher);b.darkReady=t+5;continue;
      }
      const movement=readAdvance(b,subject,t,dt),range=distance(subject,b.pos);
      b.heading=Math.atan2(subject.x-b.pos.x,subject.z-b.pos.z);
      b.focus={x:subject.x,y:subject.y,z:subject.z};
      if(!movement.backing&&age>4.25&&movement.metres<.55){
        // A stationary silhouette in darkness stops holding him in appraisal.
        b.shadowId=subject.id;b.shadowUntil=t+17;b.darkReady=b.shadowUntil;
        change(b,"stalk",t);continue;
      }
      if(movement.backing || age>4.95){
        retreat(l,b,players,t,subject);b.darkReady=t+5;continue;
      }
      if(range<=9 && movement.metres>=1.25 && movement.seconds>=.48){
        b.warningRange=range;b.warningTime=.9;b.darkReady=t+8;
        attack(b,subject,t,"warning");
      }
      continue;
    }
    if(free && t>=(b.darkReady||0) && (b.phase==="stalk" || b.phase==="retreat" || b.phase==="standoff") &&
       watcher && !watcher.lit && facing(watcher,eye)>.89){
      change(b,"appraise",t);b.target=watcher.id;b.pressure={};
      readAdvance(b,watcher,t,dt);b.focus={x:watcher.x,y:watcher.y,z:watcher.z};
      b.heading=Math.atan2(watcher.x-b.pos.x,watcher.z-b.pos.z);continue;
    }
    if(free&&shadowed(p)&&clear&&d<2.15&&facing(p,eye)>.50){
      b.warningTime=.88;b.warningRange=d;attack(b,p,t,"warning");continue;
    }
    if(free&&clear&&d<=touch&&Math.abs(eye.y-p.y)<1.3){
      b.bold=true;b.target=p.id;contact(l,b,p,t);continue;
    }
    if(b.phase==="retreat"||b.phase==="standoff"){
      const direct=nearestCrew(watchers.filter(c=>distance(c,b.pos)<23&&facing(c,eye)>.95),b.pos);
      if(watcher)b.cool=Math.max(b.cool||0,t+1.25);
      let challenger=null,movingAway=false,pursued=false;
      // A short occlusion does not erase a chase that the courier has already started.
      const chasing=crew.filter(w=>watchers.includes(w)||(w.lit&&b.pressure?.[w.id]?.metres>.9&&t-(b.pressure[w.id].seen??-99)<1.35));
      for(const w of chasing){
        const seenAt=b.pressure?.[w.id]?.seen??-99;
        const m=readAdvance(b,w,t,dt),range=distance(b.pos,w);m.seen=watchers.includes(w)?t:seenAt;
        const deliberate=w.lit&&range<21&&m.metres>=3.15&&m.seconds>=.62&&facing(w,eye)>.72&&watchers.includes(w);
        if(w===direct)movingAway=m.backing;
        if(m.metres>.65&&range<14)pursued=true;
        if(free && (deliberate || m.metres>=2.1&&range<6.75 || m.hold>1.2) && (!challenger||range<distance(b.pos,challenger)))challenger=w;
      }
      if(challenger){
        b.warningTime=.62;b.warningRange=distance(b.pos,challenger);b.heading=Math.atan2(challenger.x-b.pos.x,challenger.z-b.pos.z);
        attack(b,challenger,t,"warning");continue;
      }
      if(movingAway||pursued)b.willStand=false;
      if(b.phase==="standoff"){
        if(!direct||movingAway||pursued||direct.id!==b.target){
          retreat(l,b,players,t);continue;
        }
        b.heading=Math.atan2(direct.x-b.pos.x,direct.z-b.pos.z);
        b.stare=(b.stare||0)+dt;
        if(b.stare>1.15){
          b.anger=Math.min(12,(b.anger||0)+dt*1.65);
          if(free&&t>=(b.nextRoll??t)){
            b.nextRoll=t+.25;
            const chance=1-Math.pow(1-Math.min(.94,b.anger*.09),.25);
            if(roll(b)<chance){b.anger=Math.max(2,b.anger);attack(b,direct,t,"charge");}
          }
        }
        continue;
      }
      if(direct&&free&&b.willStand&&!movingAway&&age>.7&&distance(direct,b.pos)>(direct.lit?14:7.5)){
        b.stare=0;b.nextRoll=t+1.4;change(b,"standoff",t);b.target=direct.id;continue;
      }
      const next=b.path?.[0],blocked=next&&crew.some(c=>distance(next,c)<Math.min(2.25,distance(c,b.pos)-.05));
      if(blocked){b.path=[];b.pathGoal=b.hide=null;}
      if(t-(b.lastHide??0)>.48 && !b.path?.length && (watcher||crew.some(w=>distance(w,b.pos)<30&&sees(l,w,eye))))escape(l,b,players,t);
      if(b.hide&&b.path?.length)travel(l,b,b.hide,watcher||pursued?9.2:6.4,dt,t);
      b.escapeSpeed=distance(b.pos,b.prev)/Math.max(.001,dt);
      if(t>=b.cool&&!watcher){b.anger=Math.max(0,b.anger-.6);b.bold=false;change(b,"stalk",t);}
      continue;
    }
    if(watcher){retreat(l,b,players,t,watcher);continue;}
    b.target=p.id;
    if(!free){retreat(l,b,players,t);continue;}
    if(d>62&&!clear&&b.phase==="stalk"){
      explore(l,b,"bird",l.seed^b.id,3.15*aggressionScale(field),dt,t);continue;
    }
    b.trip=null;
    const dest=behind(l,b,p);
    if(!dest)continue;
    if(clear&&p.lit&&d<1.6&&facing(p,eye)<.15){contact(l,b,p,t);continue;}
    change(b,"stalk",t);
    // Stay behind cover when a corridor is watched. Re-evaluate the flank
    // as the crew passes; only an actual sighting starts a retreat.
    travel(l,b,dest,(d>10?5.45:d>3?4.85:4.15)*aggressionScale(field),dt,t,crew.filter(w=>w.lit||distance(w,b.pos)<12));
  }
  observeDoorPursuits(h,l,players,[]);
  return events;
}
