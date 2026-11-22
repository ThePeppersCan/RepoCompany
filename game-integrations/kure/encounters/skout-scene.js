import {skoutModel} from "./skout-model.js";
import {clamp} from "./mesh.js";
import {shelterBeats} from "./skout-shelter.mjs";
export function skoutScene(world){
  const meals=new Map(),lastBlow=new Map();
  const models=new Map(),beds=new Map(),signals=new Map(),cries=new Set();
  function quiet(){
    for(const {voice,ctx} of beds.values()){
      const now=ctx.currentTime;voice.gain.gain.setTargetAtTime(0,now,.06);voice.src.stop(now+.32);
    }
    beds.clear();
  }
  function silenceCries(){for(const voice of cries){try{voice.src.stop();}catch{}}cries.clear();}
  function hide(){quiet();silenceCries();for(const m of models.values())m.root.visible=false;}
  function update(pack,t,listener,crew,sound,audible){
    let closest=Infinity,pan=0;
    if(!audible)silenceCries();
    const ids=new Set(pack.map(b=>b.id));
    for(const [id,m] of models)if(!ids.has(id)){m.dispose();models.delete(id);signals.delete(id);}
    for(const b of pack){
      const dx=b.x-listener.x,dz=b.z-listener.z,d=Math.hypot(dx,dz);
      let m=models.get(b.id);
      if(d<135){
        if(!m){m=skoutModel(world);models.set(b.id,m);}
        if(!m.root.visible||d<35||t<(m.lastPose??0)||t-(m.lastPose??-Infinity)>(d<70?.052:.095)){
          m.animate(b,t,crew.find(p=>p.id===b.target)||b.heard||b.last);m.lastPose=t;
        }
        m.root.visible=true;
      }else if(m)m.root.visible=false;
      const side=clamp((dx*Math.cos(listener.yaw)+dz*Math.sin(listener.yaw))/Math.max(1,d),-1,1);
      if(b.signal!==signals.get(b.id)&&b.signal&&t-b.cryAt<.46&&audible&&d<79){
        const voice=sound.play("skout-cry",1.9/(1+(d/30)**1.6),side,1,1.04+Math.max(0,t-b.cryAt),6600);
        if(voice){cries.add(voice);voice.src.addEventListener("ended",()=>cries.delete(voice),{once:true});}
      }
      signals.set(b.id,b.signal);
      if(b.phase==="catch"&&b.victim?.y!=null){
        const age=t-b.at, stamp=b.id+"/"+b.at;let index=meals.get(stamp)||0;
        const beats=[[.12,"skout-cry",.40,.81,1.09],[.82,"creel-drag",.57,.94,0],[1.45,"creel-chew",.80,.78,0],[2.13,"berty-bite",1.08,.78,0],[2.72,"creel-swallow",1.25,.84,0]];
        while(index<beats.length&&age>=beats[index][0]){const [when,key,level,rate,off]=beats[index++];
          if(audible&&age-when<.34&&d<30){const voice=sound.play(key,level/(1+(d/6)**1.6),side*.6,rate,off,5200);
            if(voice){cries.add(voice);voice.src.addEventListener("ended",()=>cries.delete(voice),{once:true});}}}
        meals.set(stamp,index);
      }
      if(b.phase==="doorBlows"&&b.door){
        const age=t-b.at,beat=shelterBeats.findLastIndex(at=>age>=at);
        if(beat>=0){
          const stamp=b.at+"/"+beat;
          if(lastBlow.get(b.id)!==stamp&&age-shelterBeats[beat]<.26&&audible&&d<40){
            sound.play("skout-door-bang",(beat===2?.94:.82)/(1+(d/8)**2),side,1,.105);
          }
          lastBlow.set(b.id,stamp);
        }
      }
      if((["chase","reach","skid","catch","doorApproach","doorBlows"].includes(b.phase)||b.doorLingering)&&d<closest){closest=d;pan=side;}
    }
    if(!audible||sound.muted||!sound.ctx||closest>=72){quiet();return;}
    const near=1-clamp(closest/72,0,1),ctx=sound.ctx;
    for(const [key,volume,spread] of [["skout-rumble",.025+.48*near**2,.26],["skout-hunt",.035+.21*near**1.6,.17]]){
      let item=beds.get(key);
      if(!item){const voice=sound.play(key,0,pan*spread);if(!voice)continue;
        voice.src.loop=true;item={voice,ctx};beds.set(key,item);}
      item.voice.pan.setTargetAtTime(pan*spread,ctx.currentTime,.14);
      item.voice.gain.gain.setTargetAtTime(volume*sound.effectsLevel,ctx.currentTime,.14);
    }
  }
  return {update,hide,mouth:id=>models.get(id)?.maw,dispose(){quiet();silenceCries();for(const m of models.values())m.dispose();models.clear();}};
}
