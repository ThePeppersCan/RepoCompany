const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error("KURE puppet hook changed: "+a.slice(0,68));return s.replace(a,()=>b);};
export function revise(name,s){
 if(name==="game.js"){
  s=replace(s,'import {puppetWheel}', 'import {boxMenu,boxInReach,boxBlocks,buildPuppetBox} from "./puppets/box.js";\nimport {puppetWheel}');
  const start=s.indexOf('let puppetEquipped=true,puppetHeld=false,puppetHelp=false;'),end=s.indexOf('function puppetFree(){',start);
  if(start<0||end<0)throw Error("Puppet controls changed");
  s=s.slice(0,start)+`let puppetOwned=-1,puppetEquipped=false,puppetHeld=false,puppetCrate=null,puppetSession=0;
function openPuppetUI(){keys.clear();mouseX=mouseY=walkX=walkZ=0;dragging=false;interactStart=null;inventoryUnlockUntil=performance.now()+650;if(document.pointerLockElement)document.exitPointerLock();}
function closePuppetUI(){if(started&&!paused&&document.hasFocus()){view.focus();capture();}}
const puppetMenu=puppetWheel(el("viewport"),{releasePointer:openPuppetUI,restorePointer:closePuppetUI});
function crewRack(){return inCoop()?net.state.manifest?.puppetRack||[0,0,0,0,0]:CAST.map((_,i)=>+(i===puppetOwned));}
function setOwned(i,draw=true){puppetOwned=Number.isInteger(i)&&i>=0&&i<5?i:-1;puppetEquipped=draw&&puppetOwned>=0;lowerPuppet();if(puppetOwned>=0)puppetMenu.setActor(puppetOwned);}
const puppetBoxMenu=boxMenu(el("viewport"),{unlock:openPuppetUI,lock:closePuppetUI,async choose(i){
  const gen=puppetSession;
  if(!puppetBoxMenu.active||!started||paused||!travel.inVan()||travel.person.seat>=0)return {ok:false,message:"Go back to the puppet box."};
  if(inCoop()){const result=await net.sendTrade("puppetBox",i);if(!result.ok||gen!==puppetSession)return result;}
  if(gen!==puppetSession)return {ok:false};
  setOwned(i);disarm();stowPlayer();watchUp=false;state.dance=null;if(i>=0&&ownCup())void transactCoffee("dropCoffee");
  sound.play("cloth",.24);checkpoint();notify(i<0?"Puppet returned":CAST[i].name+" · Hold LMB to raise · RMB expressions");return {ok:true};
}});
`+s.slice(end);
  s=replace(s,'return puppetEquipped&&puppetFree()&&!wheel.open','return puppetOwned>=0&&puppetEquipped&&puppetFree()&&!wheel.open&&!puppetBoxMenu.active');
  s=replace(s,'const free=puppetReady();',`const rack=crewRack(),owner=inCoop()?net.state.id:1;
  if(inCoop()&&net.state.manifest?.puppetRack){const owned=rack.indexOf(owner);if(owned!==puppetOwned)setOwned(owned);}
  const inCab=started&&travel?.inVan();
  if(inCab)puppetCrate?.update(rack,puppetBoxMenu.active,Math.min(.1,Math.max(.001,frameMean)));
  if(puppetBoxMenu.active){if(!inCab||paused||journey.dead||journey.rescue||travel.person.seat>=0||document.hidden)puppetBoxMenu.close(false);else puppetBoxMenu.refresh(rack,owner);}
  const free=puppetReady();`);
  s=replace(s,'if(free&&!puppetHelp){puppetHelp=true;notify("Left hand · Hold LMB to raise · RMB expressions · 5 stow");}','');
  s=replace(s,'if(canEmote()){puppetEquipped=!(puppetEquipped&&puppetFree());','if(canEmote()){if(puppetOwned<0){notify("Puppets are in the cardboard box beside the van’s herb table.");break;}puppetEquipped=!(puppetEquipped&&puppetFree());');
  s=replace(s,'puppetEquipped=true;state.puppet=null;', 'puppetBoxMenu.close(false);puppetSession++;state.puppet=null;');
  s=replace(s,'checkpoint();testRun=null;', 'checkpoint();setOwned(-1);testRun=null;');
  s=replace(s,'state.sawHeld=!!saved.world?.sawDrawn;', 'if(id!=null)setOwned(saved.world?.puppetOwned,saved.world?.puppetDrawn!==false);\n  state.sawHeld=!!saved.world?.sawDrawn;');
  s=replace(s,'const world = {coffee:coffeeSave', 'const world = {puppetOwned,puppetDrawn:puppetEquipped,coffee:coffeeSave');
  s=replace(s,'camper=buildCamper();', 'camper=buildCamper();puppetCrate=buildPuppetBox(camper.scene);');
  s=replace(s,'function playerFits(x,z,r,jump=0,height=standingHeight){','function playerFits(x,z,r,jump=0,height=standingHeight){\n  if(travel?.inVan()&&boxBlocks(x,z,r))return false;');
  s=replace(s,'const fixture=travel.target(camper,sightOrigin,sightDirection);','if(travel.inVan()&&travel.person.seat<0&&boxInReach(sightOrigin,sightDirection))return "puppetBox";\n  const fixture=travel.target(camper,sightOrigin,sightDirection);');
  s=replace(s,'if(kind==="waitCoffee")return;', 'if(kind==="puppetBox"){lowerPuppet();puppetBoxMenu.open(crewRack(),inCoop()?net.state.id:1);return;}\n  if(kind==="waitCoffee")return;');
  s=replace(s,'if(["easeMine","ventMine"].includes(aimedControl()))break;', 'if(aimedControl()==="puppetBox"){useFixture();break;}\n      if(["easeMine","ventMine"].includes(aimedControl()))break;');
  s=replace(s,'el("use-label").textContent = visible?.startsWith("hood")', 'el("use-label").textContent = visible==="puppetBox"?"Look in the puppet box":visible?.startsWith("hood")');
  s=replace(s,'if (paused || arrival?.state || !started || nav?.visible || herbSack?.visible', 'if (puppetBoxMenu.active || paused || arrival?.state || !started || nav?.visible || herbSack?.visible');
  s=replace(s,'!wheel.open && !puppetMenu.active && !caveTransition','!wheel.open && !puppetMenu.active && !puppetBoxMenu.active && !caveTransition');
  s=replace(s,'if(journey.dead||puppetMenu.active)return;', 'if(journey.dead||puppetMenu.active||puppetBoxMenu.active)return;');
 }
 return s;
}
export const rackTrade=`if(k==="puppetBox"){
 const i=data.id;
 if(!Number.isInteger(i)||i< -1||i>=5||loc.room!=="van"||loc.seat>=0||loc.riding||loc.arrival||!pos||Math.hypot(pos.x-.81,pos.z-1.115)>1.65)return answer({ok:false,message:"Stand beside the puppet box."});
 if(i>=0&&Array.from(players.values()).some(other=>other!==pl&&other.puppetCarry===i))return answer({ok:false,message:"Another courier has taken this puppet."});
 pl.puppetCarry=i;book.revision++;return answer({ok:true});
}`;
export function reviseRelay(s){
 if(s.includes('if(k==="puppetBox")'))return s;
 const bundled=s.includes('courier: p.journey, canCloseShort:');
 const manifest=bundled?'courier: p.journey, canCloseShort:':'courier:p.journey,canCloseShort:';
 s=replace(s,manifest,'puppetRack:Array.from({length:5},(_,i)=>Array.from(players.values()).find(q=>q.puppetCarry===i)?.id||0),'+manifest);
 const trade=bundled?'if (coffeeKinds.includes(k)) {':'if(coffeeKinds.includes(k)){';
 s=replace(s,trade,rackTrade+"\n"+trade);
 return replace(s,'Array.isArray(s.puppet) && s.puppet.length === 4','Array.isArray(s.puppet) && s.puppet[0] === pl.puppetCarry && s.puppet.length === 4');
}
