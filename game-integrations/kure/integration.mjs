import {revise} from "./revision.mjs";
export const relayLine='puppet: !pl.journey.dead && !pl.journey.rescue && occupant.seat < 0 && !s.arriving && Array.isArray(s.puppet) && s.puppet.length === 4 && Number.isInteger(s.puppet[0]) && s.puppet[0] >= 0 && s.puppet[0] < 5 ? [s.puppet[0], Math.trunc(bounded(s.puppet[1],0,4)), s.puppet[2] === true, Math.round(bounded(s.puppet[3],0,15))] : null,';
export const changes={
'game.js':[
['import {emoteMotion,emote}', 'import {puppetWheel} from "./puppets/wheel.js";\nimport {CAST} from "./puppets/cast.mjs";\nimport {prewarmPuppet} from "./puppets/model.js";\nimport {emoteMotion,emote}'],
['const wheel=createEmoteWheel', `let puppetEquipped=true,puppetHeld=false,puppetHelp=false;
const puppetMenu=puppetWheel(el("viewport"),{
  releasePointer(){keys.clear();mouseX=mouseY=0;dragging=false;inventoryUnlockUntil=performance.now()+650;if(document.pointerLockElement)document.exitPointerLock();},
  restorePointer(){if(started&&!paused&&document.hasFocus()){view.focus();capture();}},
  onChange(i){prewarmPuppet(i)?.catch(()=>{});sound.play("cloth",.10);}
});
function puppetFree(){
  return canEmote()&&!outcome.visible&&!caveTransition&&!heldBySkout()&&!watchUp&&!state.sawHeld&&!state.jukeHeld&&!ownCup()&&!state.dance&&state.waveAge>=2.9&&!net.state.clasp;
}
function puppetReady(){return puppetEquipped&&puppetFree()&&!wheel.open;}
function lowerPuppet(){puppetHeld=false;crewVoice.puppetMode(-1);}
function puppetFrame(){
  const free=puppetReady();
  if(!free||document.hidden){lowerPuppet();puppetMenu.close(false,false);}
  const actor=puppetMenu.actor;
  if(free&&!puppetHelp){puppetHelp=true;notify("Left hand · Hold LMB to raise · RMB expressions · 5 stow");}
  const held=free&&puppetHeld&&!puppetMenu.active;
  crewVoice.puppetMode(held?actor:-1);
  state.puppet=free?[actor,puppetMenu.selected,held,held?Math.round(15*crewVoice.puppetLevel()):0]:null;
}
function puppetPose(p){return p&&CAST[p[0]]?{actor:p[0],expression:p[1],held:p[2],speech:p[3]/15}:null;}
const wheel=createEmoteWheel`],
['const grip=myHans();\n  if(grip&&!paused)', 'if(puppetMenu.active)return;\n  const grip=myHans();\n  if(grip&&!paused)'],
['case "KeyV":','case "Digit5":case "Numpad5":\n      if(canEmote()){puppetEquipped=!(puppetEquipped&&puppetFree());lowerPuppet();if(puppetEquipped){disarm();stowPlayer();watchUp=false;state.dance=null;if(ownCup())void transactCoffee("dropCoffee");}notify(puppetEquipped?CAST[puppetMenu.actor].name+" · Hold LMB to raise · RMB expressions":"Puppet stowed");}break;\n    case "KeyV":'],
['view.onpointerdown = (e) => {','view.onpointerdown = (e) => {\n  if(puppetReady()&&!puppetMenu.active){\n    if(e.button===2){e.preventDefault();lowerPuppet();puppetMenu.open();return;}\n    if(e.button===0){e.preventDefault();puppetHeld=true;dragging=true;sound.play("cloth",.14);view.focus();capture();try{view.setPointerCapture(e.pointerId);}catch{}return;}\n  }'],
['dragging=false;if(e.button===0&&state.sawInput','if(e.button===0)lowerPuppet();\n  dragging=false;if(e.button===0&&state.sawInput'],
['window.addEventListener("pointercancel",()=>{state.sawInput=null;});','window.addEventListener("pointercancel",()=>{lowerPuppet();state.sawInput=null;});\nwindow.addEventListener("blur",lowerPuppet);\ndocument.addEventListener("visibilitychange",()=>{if(document.hidden)lowerPuppet();});'],
['!counter.visible && !wheel.open && !caveTransition','!counter.visible && !wheel.open && !puppetMenu.active && !caveTransition'],
['if(journey.dead)return;\n\n  if(!paused && !herbSack.visible && arrival?.state','if(journey.dead||puppetMenu.active)return;\n\n  if(!paused && !herbSack.visible && arrival?.state'],
['const voiceClosed=!!journey.dead;', 'puppetFrame();\n  const voiceClosed=!!journey.dead;'],
['pose.dance=ownMotion(', 'pose.puppet=puppetPose(state.puppet);\n  pose.dance=ownMotion('],
['pose.dance=remote.motion(', 'pose.puppet=puppetPose(s.puppet);\n      pose.dance=remote.motion('],
['function clearSession() {','function clearSession() {\n  lowerPuppet();puppetMenu.close(false,false);puppetEquipped=true;state.puppet=null;'],
['if(!canEmote())return;\n\n  if(id==="wave")','if(!canEmote()||puppetMenu.active)return;\n  lowerPuppet();\n  if(id==="wave")'],
['if(e.altKey)setWeather();else wheel.press();','if(e.altKey)setWeather();else if(!puppetMenu.active)wheel.press();']
],
'courier.js':[
['import {heldCoffee', 'import {puppetRig} from "./puppets/model.js";\nimport {heldCoffee'],
['const seatedSleeves=', 'const animatePuppet=puppetRig(torso,false);\n  const seatedSleeves='],
['const drink=greeting?.senseAge', 'const puppetAnchor=animatePuppet(greeting?.puppet,t,speed);\n      const drink=greeting?.senseAge'],
['const morph=p.hand.morphTargetInfluences;', `if(p.s<0){
          p.hand.visible=!puppetAnchor;
          if(puppetAnchor){reach(p,puppetAnchor.x,puppetAnchor.y+.014,puppetAnchor.z+.012,1);grasp=.90;}
        }
        const morph=p.hand.morphTargetInfluences;`]
],
'gloves.js':[
['const coffee=heldCoffee(root,true);','const animatePuppet=puppetRig(root,true);\n  const coffee=heldCoffee(root,true);'],
['const drinking=greeting?.senseAge','const puppetAnchor=animatePuppet(greeting?.puppet,t,speed);\n      const drinking=greeting?.senseAge'],
['wrist.position.set(x, y, z);','if(!right){hand.visible=!puppetAnchor;if(puppetAnchor){x=puppetAnchor.x;y=puppetAnchor.y+.008;z=puppetAnchor.z+.018;}}\n        wrist.position.set(x, y, z);'],
['fore.position.copy(wrist.position);','if(!right&&puppetAnchor){elbow.set(-.40,-.42,-.20);}\n        fore.position.copy(wrist.position);']
],
'crew-voice.js':[
['let frames = [], lead',`let currentPuppet=-1, micEnvelope=0, envelopeAt=0, sidetone=null, nextSidetone=0;
function audition(data){
  if(!output||!data.audition||currentPuppet!==data.actor||currentPuppet<0||muted||receiveOnly)return;
  const ac=output.context;
  if(!sidetone){sidetone=ac.createGain();sidetone.gain.value=.32;sidetone.connect(output);}
  const clip=ac.createBuffer(1,data.audition.length,VOICE_RATE);clip.copyToChannel(data.audition,0);
  const source=ac.createBufferSource();source.buffer=clip;source.connect(sidetone);source.onended=()=>source.disconnect();
  const at=Math.max(ac.currentTime+.004,Math.min(nextSidetone,ac.currentTime+.09));source.start(at);nextSidetone=at+clip.duration;
}
function silenceAudition(){if(sidetone){sidetone.disconnect();sidetone=null;}nextSidetone=0;}
function puppetMode(actor){
  if(currentPuppet===actor)return;
  silenceAudition();currentPuppet=actor;capture?.port.postMessage({puppet:actor});
}
function puppetLevel(){return mode==="live"&&!muted&&!receiveOnly&&performance.now()-envelopeAt<150?micEnvelope:0;}
let frames = [], lead`],
['generation++;monitorGain?.disconnect();','generation++;silenceAudition();monitorGain?.disconnect();'],
['if(!inCrew&&soloCave!==!!soloEar){','const soloListening=!!soloEar||currentPuppet>=0;\n  if(!inCrew&&soloCave!==soloListening){'],
['soloCave=!!soloEar;stop();','soloCave=soloListening;stop();'],
['if(!inCrew){\n    if(soloCave)sampleSpeech', 'micEnvelope=Math.min(1,Math.max(0,(data.rms-.006)*12));envelopeAt=performance.now();\n  if(!inCrew){\n    audition(data);\n    if(soloPose)sampleSpeech'],
['capture.port.onmessage = collect;', 'capture.port.onmessage = collect;capture.port.postMessage({puppet:currentPuppet});'],
['export const crewVoice = {','export const crewVoice = {puppetMode,puppetLevel,']
],
'voice-capture.js':[
['import { FRAME_SAMPLES','import {PuppetVoice} from "./puppets/voice.mjs";\nimport { FRAME_SAMPLES'],
['this.levelOnly=options.', 'this.puppet=new PuppetVoice(VOICE_RATE);\n    this.port.onmessage=e=>this.puppet.set(e.data?.puppet);\n    this.levelOnly=options.'],
['if(this.levelOnly)this.port.postMessage({rms});',`if(this.levelOnly){
            if(this.puppet.target>=0&&rms>.003){
              const audition=this.samples.slice();this.puppet.process(audition);
              this.port.postMessage({rms,audition,actor:this.puppet.target},[audition.buffer]);
            }else this.port.postMessage({rms});
          }`],
['const bytes=encodeVoice(this.samples);','this.puppet.process(this.samples);\n            const bytes=encodeVoice(this.samples);']
]
};
export function patch(name,source){
  let s=source.replace(/\r\n/g,'\n');
  if(s.startsWith('// KURE left-hand puppets · 2'))return s;
  if(s.startsWith('// KURE left-hand puppets · 1'))return revise(name,s.replace('puppets · 1','puppets · 2'));
  if(name==='gloves.js')s='import {puppetRig} from "./puppets/model.js";\n'+s;
  for(const [a,b] of changes[name]){
    if(s.split(a).length!==2)throw new Error('KURE integration point changed in '+name+': '+a.slice(0,60));
    s=s.replace(a,()=>b);
  }
  return '// KURE left-hand puppets · 2\n'+revise(name,s);
}
