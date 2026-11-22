import * as T from "../vendor/three.module.min.js";
import {CAST,facePose,unit} from "./cast.mjs";
const assets=new Map(), tex=new T.TextureLoader();
const href=file=>new URL(file,import.meta.url).href;
async function loadAsset(id){
  const response=await fetch(href(id+".rig"));
  if(!response.ok)throw new Error("Puppet mesh unavailable");
  const bytes=await response.arrayBuffer(),[count,front,total,stride]=new Uint32Array(bytes,0,4);
  const packed=new Int16Array(bytes,16,count*stride);
  const attribute=(offset,size)=>{
    const out=new Float32Array(count*size);
    for(let i=0;i<count;i++)for(let j=0;j<size;j++)out[i*size+j]=packed[i*stride+offset+j]/16000;
    return new T.BufferAttribute(out,size);
  };
  const g=new T.BufferGeometry();
  g.setAttribute("position",attribute(0,3));g.setAttribute("uv",attribute(3,2));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes,16+count*stride*2,total),1));
  g.morphTargetsRelative=true;g.morphAttributes.position=Array.from({length:7},(_,i)=>attribute(5+i*3,3));
  g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere.radius+=.2;
  g.addGroup(0,front,0);g.addGroup(front,total-front,1);
  const [face,cloth]=await Promise.all([tex.loadAsync(href(id+".webp")),tex.loadAsync(href(id+"-cloth.webp"))]);
  for(const map of [face,cloth]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;}
  const material=map=>new T.MeshStandardMaterial({map,roughness:.97,metalness:0,side:T.DoubleSide});
  return {g,materials:[material(face),material(cloth)]};
}
export function prewarmPuppet(i){
  if(!CAST[i])return null;
  const id=CAST[i].id;
  if(!assets.has(id))assets.set(id,loadAsset(id).catch(error=>{assets.delete(id);throw error;}));
  return assets.get(id);
}
// Each courier owns only a mesh instance and animation state. Geometry and woven skins are shared.
export function puppetRig(parent,firstPerson){
  const mount=new T.Group();parent.add(mount);mount.name="Left-hand puppet";mount.visible=false;
  const values=new Float32Array(10);let actor=-1,mesh=null,want=null,raise=0,age=0,then=0,wasHeld=false,speech=0;
  function select(i){
    if(actor===i)return;
    actor=i;mesh?.removeFromParent();mesh=null;
    const pending=prewarmPuppet(i);want=pending;
    pending?.then(asset=>{if(want!==pending)return;mesh=new T.Mesh(asset.g,asset.materials);
      mesh.name=CAST[i].name;mesh.userData.sharedCourierGeometry=true;mount.add(mesh);
    }).catch(()=>{if(want===pending)actor=-1;});
  }
  return function update(p,t,walk=0){
    const dt=Math.min(.1,Math.max(.001,t-then));then=t;
    if(!p||!CAST[p.actor]){mount.visible=false;raise=age=speech=0;wasHeld=false;return null;}
    select(p.actor);
    const held=!!p.held;
    if(held&&!wasHeld)age=0;
    age+=dt;wasHeld=held;
    raise=unit(raise+dt*(held?1/.38:-1/.31));
    const lift=raise*raise*(3-2*raise),arc=Math.sin(Math.PI*raise);
    speech+=(unit(p.speech||0)-speech)*(1-Math.exp(-dt*(p.speech>speech?24:12)));
    facePose(values,p.actor,p.expression,raise,age,t,speech);
    const breath=Math.sin(t*1.95+p.actor)*.0025,step=Math.sin(t*8)*.003*Math.min(1,walk);
    if(firstPerson){
      mount.scale.setScalar(.255);
      mount.position.set(-.235+.173*lift-.024*arc,-.365+.192*lift+.025*arc+breath+step,-.49-.07*lift-.06*arc);
      mount.rotation.set(-.12+.16*lift+.34*values[7],.32-.20*lift+values[8],.17-.16*lift-.12*arc+values[9]*.08);
    }else{
      mount.scale.setScalar(.347);
      mount.position.set(-.25+.238*lift-.041*arc,.085+.46*lift+.035*arc+breath+step,-.265+.028*lift-.075*arc);
      mount.rotation.set(.06-.065*lift-.32*values[7],Math.PI-.18*(1-lift)+values[8],-.10+.10*lift+.085*arc+values[9]*.06);
    }
    mount.rotation.z+=CAST[p.actor].tilt*(.45+.55*lift)+values[7]*.46;
    if(mesh)for(let i=0;i<7;i++)mesh.morphTargetInfluences[i]=values[i];
    mount.visible=!!mesh;
    return mount.visible?mount.position:null;
  };
}
