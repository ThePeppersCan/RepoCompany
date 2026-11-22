import {T,group,batch} from "./mesh.js";
import {placeContact,footprint} from "./tronick-footing.js";
import {buildSmallFigure} from "./rimessa-effigies.js";
import {buildNonnaBody} from "./rimessa-float.js";
import {TRONICKS} from "./tronicks.mjs";
import {refreshExteriorShadows} from "./exterior-shadows.js";

const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
function sculpt(g,id){
  if(id==="nonna")buildNonnaBody(g);
  else buildSmallFigure[id](g);
}
function shadows(g){g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});}
export function installTronickModels(scene){
  const docks=scene.userData.tronickDocks={};
  for(const [id,d] of Object.entries(TRONICKS)){
    const g=docks[id]=group(scene,d.home.x,0,d.home.z);g.name="Tronick on plinth - "+id;g.rotation.y=d.yaw;
    sculpt(g,id);batch(g);shadows(g);
  }
}
function buildRig(id){
  const root=new T.Group();root.name="The Tronicks - "+id;
  const fit=group(root),spine=group(fit),joints=[],pieces=[];
  sculpt(spine,id);
  spine.traverse(j=>{if(j.userData.tronickJoint)joints.push({j,parent:j.parent,rest:j.rotation.clone(),origin:j.position.clone(),key:j.userData.tronickJoint});});
  // Batch each rigid link independently. Mesh detail, original UVs and bind pose survive.
  for(const {j} of joints)j.removeFromParent();
  for(const g of [spine,...joints.map(e=>e.j)])batch(g);
  for(const {j,parent} of joints)parent.add(j);
  spine.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry.computeBoundingBox();const box=o.geometry.boundingBox;
    pieces.push({o,c:box.getCenter(new T.Vector3()),r:box.getSize(new T.Vector3()).multiplyScalar(.5)});
  });
  const contacts=new Map();spine.traverse(o=>{if(o.userData.tronickContact)contacts.set(o.userData.tronickContact,o);});
  const links=[];
  for(const [key,end] of contacts){
    const upper=joints.find(e=>e.key===key)?.j,lower=joints.find(e=>e.key===key+"Tip")?.j;
    if(upper&&lower)links.push({key,upper,lower,end,pole:new T.Vector3(),goal:new T.Vector3()});
  }
  shadows(root);return {root,fit,spine,joints,pieces,id,links,inverse:new T.Matrix4(),matrix:new T.Matrix4(),gaze:new T.Vector3(),beat:null,serial:null,last:-Infinity,nextShadow:0};
}
function pose(r,b,t,stride,headroom,ear,tracked){
  const {id,fit,spine}=r,d=TRONICKS[id],age=Math.max(0,t-b.at),release=b.phase==="release";
  const wake=release?smooth((age-.16)/.74):1,stepOff=release?smooth((age-.76)/1.9):1;
  const underRoof=b.site==="circus"||b.phase==="cross"||b.phase==="enter";
  const low=underRoof?clamp((d.height-headroom+.65)/(d.height-1.05)):0;
  const tight=b.site==="circus"?clamp((3.2-(b.width||3.8))/1.8):0;
  const crouch=clamp(low+.18*tight),run=clamp(((b.speed||0)-2.3)/4);
  const hipHeight={bird:3.16,drummer:2.15,moon:2.48,nonna:2.06}[id];
  const gaitLength=mix(id==="nonna"?1.95:id==="bird"?2.64:2.14,1.46,crouch)+.48*run;
  const cycle=(stride+(release?stepOff*gaitLength*.9:0))/gaitLength;
  const swing=Math.sin(cycle*Math.PI*2),load=Math.cos(cycle*Math.PI*4);
  const transfer=release?Math.sin(Math.PI*smooth((age-.50)/2.8)):0;
  const landing=release?Math.exp(-Math.pow((age-2.48)/.19,2)):0;
  const braced=clamp(crouch*1.5),incline=wake*(.10+.14*run+1.04*crouch+.26*transfer+.12*landing);
  const hipGoal=mix(hipHeight-d.sole-.12,.42+.08*(id==="bird"),crouch);
  const weightDrop=wake*((.045+.04*run)*(1-load)+.13*landing);
  fit.scale.set(1,1,1);fit.position.set(0,0,0);
  spine.rotation.set(incline,wake*(.055+.08*crouch)*swing,wake*(.043*swing+.13*transfer));
  spine.position.set(wake*.073*swing, mix(hipHeight,hipGoal,stepOff)-hipHeight*Math.cos(incline)-weightDrop,
    -hipHeight*Math.sin(incline)-crouch*.28);
  const alarm=b.phase==="windup"?smooth(age/.43):b.phase==="recover"?1-smooth(age/.5):0;
  const gaze=tracked||(b.last&&Number.isFinite(b.last.x)?b.last:ear);
  const bearing=Math.atan2(gaze.x-r.root.position.x,gaze.z-r.root.position.z)-r.root.rotation.y;
  const yaw=clamp(Math.atan2(Math.sin(bearing),Math.cos(bearing)),-.94,.94);
  const eyes=release?smooth((age-.24)/.41):1;
  for(const {j,key,rest,origin} of r.joints){
    j.rotation.copy(rest);
    if(key==="head"){
      const offset=id==="nonna"?1:.42;
      j.rotation.y+=wake*(yaw*offset-rest.y*.8);
      j.rotation.z+=wake*(-rest.z*(id==="nonna"?.86:.34)-.028*swing+.19*crouch);
      j.rotation.x+=wake*(-incline*.78+.15*transfer+.17*alarm+(id==="nonna"?.30:0));
    }else if(key==="jaw"){
      const gape=release?smooth((age-.40)/.76):1;
      j.rotation.x+=gape*(.64+.09*alarm);
      j.position.set(origin.x,origin.y-.29*gape,origin.z+.32*gape);
    }else if(key==="lining"){
      j.morphTargetInfluences[0]=release?smooth((age-.40)/.76):1;
    }else if(key.startsWith("lid")){
      const opening=key.includes("-")?eyes:smooth((eyes-.12)/.88);
      j.rotation.x=1.42-2.92*opening;
    }else if(key==="crescent"){j.rotation.y+=crouch*.86;j.rotation.x-=crouch*.59;j.rotation.z+=wake*swing*.065;}
    else if(key==="drum"){j.rotation.x+=.09*wake*load+.14*alarm-.49*crouch;}
  }
  r.root.updateWorldMatrix(true,true);
  for(const l of r.links){
    const arm=l.key.startsWith("arm"),side=l.key.includes("-")?-1:1;
    const foot=footprint(cycle+(side<0?.5:0)+(arm?.49:0),gaitLength);
    const strideWeight=stepOff;
    let z=foot.z*(arm?mix(.62,1,braced):1)+(arm?mix(.06,1.27,crouch):mix(0,-.62,crouch));
    let y=foot.lift*(arm?.24:.22+.14*run);
    let x=side*(arm?mix(id==="nonna"?1.34:.68,Math.min((b.width||2.6)*.43,1.08),crouch):.32+.24*crouch);
    if(arm){
      y+=mix(id==="nonna"?1.68:1.4,.055,braced)+(.38+.11*run)*foot.lift*(1-braced);
      if(alarm&&side>0){y+=alarm*.65;z+=alarm*.82;}
    }else y+=.055;
    if(release){
      const deck=1-smooth((age-(side>0?1.34:2.02))/.61);
      y+=deck*d.sole+.17*Math.sin(Math.PI*stepOff);
      z+=side*.24*transfer;
    }
    l.pole.set(side*(arm?.64:.3),arm?-.12:.13,arm?-1:1);
    l.goal.set(x,y,z);placeContact(l,r.root,x,y,z,l.pole,strideWeight);
  }
  // Fold the last few centimetres of rigid hat, drum or skirts only after the feet have planted.
  if(underRoof){
    const inv=r.inverse.copy(r.root.matrixWorld).invert();let lo=Infinity,hi=-Infinity,left=Infinity,right=-Infinity;
    for(const {o,c,r:rad} of r.pieces){
      const e=r.matrix.multiplyMatrices(inv,o.matrixWorld).elements;
      const y=e[1]*c.x+e[5]*c.y+e[9]*c.z+e[13],h=Math.abs(e[1])*rad.x+Math.abs(e[5])*rad.y+Math.abs(e[9])*rad.z;
      const x=e[0]*c.x+e[4]*c.y+e[8]*c.z+e[12],w=Math.abs(e[0])*rad.x+Math.abs(e[4])*rad.y+Math.abs(e[8])*rad.z;
      lo=Math.min(lo,y-h);hi=Math.max(hi,y+h);left=Math.min(left,x-w);right=Math.max(right,x+w);
    }
    const sy=Math.min(1,(headroom-.035)/Math.max(.1,hi-lo));
    const sx=Math.min(1,(b.width||3.8)/Math.max(.1,right-left)),lift=.016-lo*sy;
    // The hanging ornaments lift the chassis. Reach the support joints back down
    // through that adjustment so the toes and knuckles still bear its weight.
    for(const link of r.links){
      const g=link.goal;
      placeContact(link,r.root,g.x/sx,(g.y-lift)/sy,g.z,link.pole,stepOff);
    }
    fit.scale.set(sx,sy,1);fit.position.y=lift;fit.updateWorldMatrix(true,true);
    // A pitched stilt or drum has a much smaller ground footprint than its bounding box.
    // Only inspect vertices of links whose boxes can beat the current lowest support.
    let sole=Infinity;
    for(const {o,c,r:half} of r.pieces){
      const m=r.matrix.multiplyMatrices(inv,o.matrixWorld).elements;
      const lower=m[1]*c.x+m[5]*c.y+m[9]*c.z+m[13]-Math.abs(m[1])*half.x-Math.abs(m[5])*half.y-Math.abs(m[9])*half.z;
      if(lower>=sole)continue;
      const positions=o.geometry.attributes.position.array;
      for(let v=0;v<positions.length;v+=3)sole=Math.min(sole,m[1]*positions[v]+m[5]*positions[v+1]+m[9]*positions[v+2]+m[13]);
    }
    const shift=.009-sole;
    const ceilingScale=Math.min(1,(headroom-.012)/(headroom-.034+Math.max(0,shift)));
    fit.scale.y*=ceilingScale;fit.position.y=(fit.position.y+shift)*ceilingScale;

  }
  if(id==="nonna"){
    r.root.updateWorldMatrix(true,true);
    for(const {j,key} of r.joints)if(key.startsWith("eye")){
      const p=r.gaze.set(gaze.x,Number.isFinite(gaze.y)?gaze.y:(gaze.feet||0)+1.56,gaze.z);
      j.parent.worldToLocal(p);p.sub(j.position);
      j.rotation.y=eyes*clamp(Math.atan2(p.x,p.z),-.57,.57);
      j.rotation.x=-eyes*clamp(Math.atan2(p.y,Math.hypot(p.x,p.z)),-.55,.46);
    }
  }
}

export function createTronickView(){
  const rigs=new Map();let yard=null,door=null,doorStamp=null,near=null;
  function stopNear(){if(!near)return;const now=near.src.context.currentTime;
    near.gain.gain.setTargetAtTime(0,now,.045);near.src.stop(now+.2);near=null;}
  function update(world,site,actors,t,ear,sound,audible,crew=[]){
    if(site==="rimessa"){
      yard=world;for(const [id,dock] of Object.entries(yard.userData.tronickDocks||{}))dock.visible=!actors.some(b=>b.id===id);
    }
    const grille=world.userData.tronickGate;
    const crossing=actors.find(b=>b.phase==="cross"),entry=actors.find(b=>b.entryAt!=null&&t-b.entryAt<1.4&&t>=b.entryAt);
    const gap=crossing?smooth((t-crossing.at)/.72):entry?1-smooth((t-entry.entryAt-.35)/1.0):0;
    if(door&&door!==grille)door.position.y=0;
    door=grille;
    if(grille){
      grille.position.y=gap*(site==="rimessa"?4.46:3.13);
      if(site==="circus"&&crossing&&doorStamp!==crossing.at){
        doorStamp=crossing.at;
        const point=grille.getWorldPosition(new T.Vector3());
        if(audible&&sound?.ctx&&!sound.muted&&t-crossing.at<.5)sound.positioned("tronicks/ratchet",point,ear,.78);
      }
      if(!crossing)doorStamp=null;
    }
    const visible=new Set();let closest=Infinity,nearPan=0;
    for(const b of actors){
      if(b.site!==site)continue;
      visible.add(b.id);
      if(!rigs.has(b.id))rigs.set(b.id,buildRig(b.id));
      const r=rigs.get(b.id),reset=r.root.parent!==world||r.last>t;
      if(reset){world.add(r.root);r.last=-Infinity;r.serial=null;r.beat=null;r.spotted=-100;r.nextShadow=0;}
      const old=b.prev||{...b.pos,heading:b.heading,height:b.height,stride:b.stride};
      const a=clamp((t-b.stepAt)/(b.interval||.1)),x=mix(old.x,b.pos.x,a),z=mix(old.z,b.pos.z,a),stride=mix(old.stride,b.stride,a);
      const passage=b.phase==="cross"?smooth((t-b.at-.44)/1.20):0;
      const emerging=b.phase==="enter"?1-smooth((t-b.at)/1.20):0;
      r.root.position.set(x,mix(old.feet||0,b.pos.feet||0,a),z+(site==="circus"?1:-1)*passage*3.08+(site==="circus"?1:-1)*emerging*.95);
      const goal=old.heading+Math.atan2(Math.sin(b.heading-old.heading),Math.cos(b.heading-old.heading))*a;
      r.root.rotation.y=reset?goal:r.root.rotation.y+Math.atan2(Math.sin(goal-r.root.rotation.y),Math.cos(goal-r.root.rotation.y))*(1-Math.exp(-16*clamp(t-(r.facingAt??t),0,.15)));r.facingAt=t;
      const d=Math.hypot(x-ear.x,z-ear.z),interval=d>35?.12:d>18?.066:.032;
      if(d<closest&&b.phase!=="release"){closest=d;
        nearPan=clamp(((x-ear.x)*Math.cos(ear.yaw)+(z-ear.z)*Math.sin(ear.yaw))/Math.max(1,d),-1,1);}
      const tracked=b.id==="nonna"&&b.target!=null?(b.target===ear.id?ear:crew.find(p=>p.id===b.target&&p.site==="rimessa"&&!!p.inCircus===(site==="circus")&&p.room!=="van"&&!p.dead)):null;
      if(t-r.last>=interval||reset){pose(r,b,t,stride+passage*3.08-emerging*.95,Math.min(b.height,mix(old.height,b.height,a),b.phase==="cross"?mix(b.height,2.35,smooth((t-b.at)/.72)):Infinity),ear,tracked);r.last=t;}
      if(site==="rimessa"&&t>=r.nextShadow){refreshExteriorShadows(world);r.nextShadow=t+.25;}
      function play(id,volume,range){
        if(!audible||!sound?.ctx||sound.muted||d>=range)return;
        const pan=((x-ear.x)*Math.cos(ear.yaw)+(z-ear.z)*Math.sin(ear.yaw))/Math.max(1,d);
        sound.play("tronicks/"+id,volume*(1-smooth((d-range*.68)/(range*.32)))/(1+.0038*d*d),clamp(pan,-1,1),b.id==="nonna"?.80:b.id==="bird"?1.12:1,0,Math.max(1200,7800-d*158));
      }
      if(b.sightingAt!=null&&b.sightingAt!==r.spotted&&t>=b.sightingAt&&t-b.sightingAt<.65){
        play("sighting",.78,38);r.spotted=b.sightingAt;
      }
      if(r.serial!==b.serial){
        if(t-b.at<.5){
          if(b.phase==="release")play("release",.85,47);
          if(b.phase==="windup")play("ratchet",.72,32);
          if(b.phase==="cross"||b.phase==="recover")play("slam",.77,34);
        }
        r.serial=b.serial;
      }
      const beat=Math.floor(stride/(b.id==="nonna"?1.68:b.id==="bird"?1.42:1.17));
      if(r.beat!=null&&r.beat!==beat)play("foot-"+(1+(beat+b.id.length)%4),b.phase==="chase"?.88:.65,b.phase==="chase"?40:29);
      r.beat=beat;
    }
    if(closest<27&&audible&&sound?.ctx&&!sound.muted&&!sound.cab&&sound.effectsLevel){
      if(!near){near=sound.play("tronicks/near",0,nearPan);if(near)near.src.loop=true;}
      if(near){const now=sound.ctx.currentTime;
        near.gain.gain.setTargetAtTime(.48*sound.effectsLevel*(1-smooth(closest/27))**2,now,.13);
        near.pan.setTargetAtTime(nearPan,now,.09);}
    }else stopNear();
    for(const [id,r] of rigs)if(!visible.has(id))r.root.removeFromParent();
  }
  return {update,dispose(){stopNear();
    for(const r of rigs.values()){r.root.removeFromParent();r.root.traverse(o=>o.geometry?.dispose());}
    for(const dock of Object.values(yard?.userData.tronickDocks||{}))dock.visible=true;
    if(door)door.position.y=0;if(yard)refreshExteriorShadows(yard);rigs.clear();
  }};
}

