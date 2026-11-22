import {BRAMB_CUES} from "./bramb-scene.js";
import { clamp } from "./mesh.js";
export class AudioWorld {
  choke(level=1){
    const ac=this.ctx;if(!ac || this.muted || !this.effectsLevel)return;
    if(!this.breathNoise){
      this.breathNoise=ac.createBuffer(1,Math.floor(ac.sampleRate*.48),ac.sampleRate);
      const data=this.breathNoise.getChannelData(0);let seed=93261,last=0;
      for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;last=.48*last+.52*(seed/2147483648-1);data[i]=last;}
    }
    const src=ac.createBufferSource(),air=ac.createBiquadFilter(),gain=ac.createGain(),now=ac.currentTime;
    src.buffer=this.breathNoise;air.type="bandpass";air.Q.value=.9;
    air.frequency.setValueAtTime(1100,now);air.frequency.exponentialRampToValueAtTime(460,now+.42);
    const peak=.56*level*this.effectsLevel;
    for(const [time,value] of [[0,0],[.023,peak],[.096,peak*.16],[.133,peak*.67],[.245,peak*.31],[.46,0]])gain.gain.linearRampToValueAtTime(value,now+time);
    src.connect(air).connect(gain).connect(this.master);src.onended=()=>{src.disconnect();air.disconnect();gain.disconnect();};src.start();
  }
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.finalTracks = new Map();
    this.loops = {};
    this.muted = false;
    this.masterLevel = 0.85;
    this.musicLevel = 0.58;
    this.musicActive = false;
    this.ambienceLevel = 0.78;
    this.effectsLevel = 0.76;
    this.cab = true;
    this.step = -1;
    this.nextCreak = 4;
    this.nextTool = 1;
    this.nextDrop = 6;
    this.nextRock = 0;
  }
  async start() {
    if (this.ctx) {
      await this.ctx.resume();
      this.updateScore();
      return;
    }
    let ac = new AudioContext();
    this.ctx = ac;
    this.master = ac.createGain();
    this.master.gain.value = this.muted || this.cab ? 0 : 0.85 * this.masterLevel;
    this.master.connect(ac.destination);
    // Stream the full recording so long tracks do not occupy a decoded PCM buffer.
    this.score = new Audio("./audio/lobby-score.mp3");
    this.score.preload = "metadata";
    this.score.loop = true;
    this.scoreSource = ac.createMediaElementSource(this.score);
    this.scoreGain = ac.createGain();
    this.scoreGain.gain.value = 0;
    this.scoreSource.connect(this.scoreGain).connect(this.master);
    this.updateScore();
    const roof = ac.createBiquadFilter();
    roof.type = "lowpass";
    roof.frequency.value = 3000;
    roof.connect(this.master);
    this.outside = roof;
    let names = [
      "sheet-crawl","sheet-bass","sheet-grip","sack-buckle",
      "wind",
      "engine",
      "rain",
      "cloth",
      "field-switch",
      "pod-seeds",
      "beams",
      "thunder",
      "drip",
      "glass-knock",
      "drum-cycle",
      "pass-rockfall",
      "bell-hollow-1","bell-hollow-2","bell-hollow-3","bell-chipped","bell-breath","bell-seal","bell-stride","bell-impact","bell-grind","bell-release",
      "cave-wind-loop","lamp-fall","creel-knock","creel-land","creel-drag","creel-chew","creel-swallow",
      ...Array.from({ length: 3 }, (_, i) => "cave-drop-" + (i + 1)),
      ...Array.from({ length: 6 }, (_, i) => "cave-step-" + (i + 1)),
      ...Array.from({ length: 6 }, (_, i) => "wally-heel-" + (i + 1)),
      ...Array.from({ length: 4 }, (_, i) => "gravel" + i),
      ...Array.from({ length: 4 }, (_, i) => "board" + i),
    ];
    const supplied = ["koffee-bag","koffee-pump","koffee-gulp","koffee-crush","doganiere-shot","fiato-blast","fiato-fatal","hans-struggle","bramb/skull-pierce","berty-whisper","skout-door-bang","skout-hunt","skout-cry","skout-rumble","saw-swing","saw-hit-1","saw-hit-2","saw-hit-3","saw-tear","saw-land","saw-stone","sheet-swallow","peggy-cry","peggy-throat","peggy-claws","peggy-soil","peggy-theft","peggy-hunt","cursed-grab","cursed-shift","cursed-pursuit","plant-pull-1","plant-pull-2","plant-pull-3","cave-undertone","berty-call","berty-scuttle","berty-coo","berty-gust","berty-grab","berty-bite","ignition-key","step-a", "step-b", "wally-laugh", "wally-tally", "cure-response", "quota-met", "cure-rush", "short-knock", "spore-release", "wally-friends"];
    await Promise.all(
      [...["wade-a","wade-b","drip","pass","knock","call","breath","bite","tear"].map(k=>"lisca/"+k),...["rush","rumble","scurry-a","scurry-b","fatal"].map(k=>"pippo/"+k),...["sighting","breath","skid","strike","pad-1","pad-2","pad-3","run-1","run-2","run-3"].map(k=>"magra/"+k),"hans-reach-1","hans-reach-2","hans-reach-3",...["foot-1","foot-2","foot-3","foot-4","release","ratchet","slam","sighting","near"].map(k=>"tronicks/"+k),"survey-detent",...BRAMB_CUES.map(c=>"bramb/"+c),...names, ...supplied].map(async (name) => {
        try {
          const ext = supplied.includes(name) ? ".mp3" : ".wav";
          const resp = await fetch(name==="ignition-key"?"./cab/assets/ignition.mp3":"./audio/"+name+ext);
          if (!resp.ok) return;
          const decoded = await ac.decodeAudioData(await resp.arrayBuffer());
          this.buffers[name] = decoded;
          if (["wind", "engine", "rain"].includes(name)) {
            let b = ac.createBufferSource(),
              v = ac.createGain(),
              pan = ac.createStereoPanner();
            b.buffer = this.buffers[name];
            b.loop = true;
            v.gain.value = 0;
            b.connect(v).connect(pan).connect(roof);
            b.start();
            this.loops[name] = { v, pan };
          }
        } catch {}
      }),
    );
  }
  inCab(active) {
    this.cab = active;
    this.volume(this.muted);
  }
  setMix(s) {
    this.masterLevel = s.master / 100;
    this.musicLevel = s.music / 100;
    this.ambienceLevel = s.ambience / 100;
    this.effectsLevel = s.effects / 100;
    for(const {source,level} of this.finalTracks.values())
      source?.gain.gain.setTargetAtTime(this.effectsLevel*level,this.ctx.currentTime,.06);
    this.volume(s.muted);
  }
  volume(mute) {
    this.muted = mute;
    if (this.ctx)
      this.master.gain.setTargetAtTime(
        mute || this.cab ? 0 : 0.85 * this.masterLevel,
        this.ctx.currentTime,
        0.035,
      );
    this.updateScore();
  }
  onFootMusic(active) {
    if (active === this.musicActive) return;
    this.musicActive = active;
    this.updateScore();
  }
  updateScore() {
    if (!this.score) return;
    const audible =
      this.musicActive && !this.cab && !this.muted && this.masterLevel > 0 && this.musicLevel > 0;
    this.scoreGain.gain.setTargetAtTime(audible ? 0.24 * this.musicLevel : 0, this.ctx.currentTime, 0.12);
    if (audible) {
      if (this.score.paused) this.score.play().catch(() => {});
    } else this.score.pause();
  }
  play(name, volume = 0.4, pan = 0, rate = 1, offset = 0, lowpass = 0, bus = "effects", delay = 0) {
    let ac = this.ctx,
      b = this.buffers[name];
    if (!ac || !b || offset >= b.duration) return;
    let src = ac.createBufferSource(),
      gain = ac.createGain(),
      st = ac.createStereoPanner();
    src.buffer = b;
    src.playbackRate.value = rate;
    gain.gain.value = volume * (bus === "ambience" ? this.ambienceLevel : this.effectsLevel);
    st.pan.value = clamp(pan, -1, 1);
    let filter;
    if (lowpass) {
      filter = ac.createBiquadFilter();
      filter.frequency.value = lowpass;
      filter.Q.value = 0.55;
      src.connect(filter).connect(gain);
    } else src.connect(gain);
    gain.connect(st).connect(this.master);
    src.onended = () => {
      if (this.voice?.src === src) this.voice = null;
      src.disconnect();
      filter?.disconnect();
      gain.disconnect();
      st.disconnect();
    };
    src.start(ac.currentTime + Math.max(0,delay), Math.max(0, offset));
    return { src, gain, pan: st.pan };
  }
  positioned(name, point, listener, level, rate = 1, offset = 0, lowpass = 0, bus = "effects", delay = 0) {
    if (this.cab || this.muted) return;
    const dx = point.x - listener.x,
      dz = point.z - listener.z;
    const d = Math.hypot(dx, dz);
    if (d > 17) return;
    const lateral = dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw);
    return this.play(name, level / (1 + d * d * 0.068), lateral / Math.max(1.4, d), rate, offset, lowpass, bus, delay);
  }
  speak(name, point, listener, level, offset = 0) {
    if (this.voice?.name === "wally-tally" && name === "wally-laugh") return;
    const channel = this.positioned(name, point, listener, level, 1, offset);
    if (!channel) return;
    if (this.voice) this.voice.src.stop();
    this.voice = { ...channel, name, point, level };
  }
  workshop(kind, point, listener, age) {
    this.positioned(kind === "knock" ? "glass-knock" : "drum-cycle", point, listener, 0.52, 1, age);
  }
  stopFinalCue(channel="scene"){
    const cue=this.finalTracks.get(channel)?.source;
    if(cue && this.ctx){
      const now=this.ctx.currentTime;
      cue.gain.gain.cancelScheduledValues(now);
      cue.gain.gain.setTargetAtTime(0,now,.055);
      try{cue.src.stop(now+.28);}catch{}
    }
    this.finalTracks.delete(channel);
  }
  finalSound(key,name,age,level,pan=0,channel="scene"){
    const track=this.finalTracks.get(channel);
    if(track?.key===key){
      if(track.level!==level){
        track.source?.gain.gain.setTargetAtTime(level*this.effectsLevel,this.ctx.currentTime,.12);
        track.level=level;
      }
      return;
    }
    if(track)this.stopFinalCue(channel);
    if(!this.ctx || !this.buffers[name] || age<0)return;
    this.finalTracks.set(channel,{key,level,source:this.play(name,level,pan,1,age)});
  }
  resetWorkshop() {
    this.stopFinalCue();
    this.stopFinalCue("speech");
    this.lastReply = null;
    this.voice?.src.stop();
    this.voice = null;
  }
  workshopFoot(actor, listener, step) {
    if (step <= 0) return;
    const heel = (step % 2 ? -1 : 1) * .095;
    const point = {
      x: actor.x + heel * Math.cos(actor.yaw),
      z: actor.z - heel * Math.sin(actor.yaw),
    };
    const distance = Math.hypot(point.x - listener.x, point.z - listener.z);
    const throughGlass = Math.max(1050, 3500 / (1 + distance * .17));
    // The animation sends one contact per planted foot. Each clip contains only that heel and scuff.
    const name = "wally-heel-" + (1 + (step - 1) % 6);
    this.positioned(name, point, listener, this.voice ? .34 : .49, 1, 0, throughGlass);
  }
  workshopReply(returnTime, knockTime, listener, point, now) {
    if (!Number.isFinite(returnTime)) {
      this.lastReply = null;
      return;
    }
    if (returnTime < 0 || this.lastReply === returnTime) return;
    this.lastReply = returnTime;
    // Every client rolls the same recording from the authoritative knock timestamp.
    const seed = Math.imul(Math.round(knockTime * 1000), 2654435761) >>> 0;
    const age = Math.max(0, now - returnTime);
    if (age < 0.4) this.positioned("glass-knock", point, listener, 0.28, 0.91, 0.58 + age);
    if (!this.finalTracks.size && seed % 5 < 2 && age < 0.7) this.speak("wally-laugh", point, listener, 0.57, age);
  }
  workshopTally(acceptedCount, point, listener) {
    if (Number.isSafeInteger(acceptedCount) && acceptedCount > 0)
      this.speak("wally-tally", point, listener, 0.73);
  }
  tick(t, inside, wet, p, yaw, vehicle={}) {
    let ac = this.ctx;
    if (!ac) return;
    let now = ac.currentTime,
      motorX=vehicle.park?.x??-6.8, motorZ=vehicle.park?.z??5.25,
      dist=Math.hypot(p.x-motorX,p.z-motorZ);
    if (this.voice) {
      const { point, gain, pan, level } = this.voice;
      const dx = point.x - p.x,
        dz = point.z - p.z;
      const d = Math.hypot(dx, dz);
      const side = (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(1.4, d);
      pan.setTargetAtTime(clamp(side, -1, 1), now, 0.08);
      gain.gain.setTargetAtTime(
        vehicle.site==="mill" && !vehicle.camper && d < 17 ? (this.effectsLevel * level) / (1 + 0.068 * d * d) : 0,
        now,
        0.08,
      );
    }
    const coastal=vehicle.site==="coast";
    this.outside.frequency.setTargetAtTime((coastal?2400:3600) * (1 - inside) + 640, now, 0.18);
    const weatherLevel=vehicle.site==="circus"||vehicle.site==="dungeon"||vehicle.site==="north"?0:vehicle.site==="rimessa"?.40:coastal?.46:1;
    for (let [name, level] of [
      ["wind", weatherLevel * 0.25 * (1 - inside * 0.77)],
      ["rain", weatherLevel * wet * (0.3 - 0.17 * inside)],
      ["engine", vehicle.ignition?.25/(1+dist*dist*.075):0],
    ]) {
      let l = this.loops[name];
      if (l) {
        l.v.gain.setTargetAtTime(
          level * (name === "engine" ? this.effectsLevel : this.ambienceLevel),
          now,
          0.14,
        );
        if (name === "engine")
          l.pan.pan.setTargetAtTime(
            clamp(
              ((motorX-p.x)*Math.cos(yaw)+(motorZ-p.z)*Math.sin(yaw)) / Math.max(dist, 1),
              -1,
              1,
            ),
            now,
            0.13,
          );
      }
    }
    if(vehicle.site==="circus" || vehicle.site==="coast" || vehicle.site==="dungeon" || vehicle.site==="north" || vehicle.site==="rimessa")return;
    if(!vehicle.camper && p.z>100 && t>=this.nextRock && Math.hypot(p.x+70.7,p.z-185.3)<10.5){
      this.positioned("pass-rockfall",{x:-70.7,z:185.3},p,.30,.89+.16*Math.random());
      this.nextRock=t+24+Math.random()*22;
    }
    if(vehicle.camper || p.z>100)return;
    if (t > this.nextCreak) {
      this.nextCreak = t + 9 + Math.random() * 9;
      this.play(
        "beams",
        inside > 0.5 ? 0.16 : 0.08,
        Math.sin(t * 0.6) * 0.5,
        0.75 + 0.25 * Math.random(),
      );
    }
    if (t > this.nextDrop) {
      this.nextDrop = t + 5 + Math.random() * 9;
      if (wet > 0.18 || inside > 0.4) this.play("drip", 0.12 + 0.08 * wet, 0.55 * Math.sin(t));
    }
    if (t > this.nextTool) {
      this.nextTool = t + 4 + Math.random() * 5;
      if (inside > 0.5) {
        let d = Math.hypot(p.x - 1.5, p.z + 12.5);
        this.tap(0.048 / (1 + 0.035 * d * d));
      }
    }
  }
  tap(vol) {
    let ac = this.ctx;
    if (!ac) return;
    let o = ac.createOscillator(),
      v = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1318, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(1155, ac.currentTime + 0.12);
    v.gain.setValueAtTime(vol * this.effectsLevel, ac.currentTime);
    v.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.17);
    o.connect(v).connect(this.master);
    o.start();
    o.stop(ac.currentTime + 0.18);
  }
  foot(inside, v, site, quiet=0) {
    this.step = (this.step + 1) % 4;
    const side = this.step % 2;
    if(site==="snow"){
      this.snowStrike=(this.snowStrike??-1)+1;
      const name="north-step-"+[1,3,5,2,4][this.snowStrike%5];
      if(this.buffers[name]){
        if(!this.muted&&!this.cab)this.play(name,(.30+.34*v)*(1-.72*quiet),side?.07:-.07,.965+Math.random()*.07);
        return;
      }
    }
    if (site === "dungeon") {
      // One supplied boot strike per animation contact, never the full walk.
      // A fixed permutation prevents an obvious left/right sample alternation.
      this.caveStep = ((this.caveStep ?? -1) + 1) % 6;
      const name = "cave-step-" + [1, 4, 2, 6, 3, 5][this.caveStep];
      const duck = clamp(quiet, 0, 1), pace = clamp(v, 0, 1.65);
      const level = (.24 + .06 * pace) * (1 - .80 * duck);
      const rate = [.97, 1.015, .99, 1.025, .98, 1.005][this.caveStep];
      if (!this.cab && !this.muted)
        this.play(name, level, side ? .055 : -.055, rate, 0, duck > .5 ? 1850 : 4300);
      return;
    }
    const name = side ? "step-b" : "step-a";
    const pan = side ? 0.075 : -0.075;
    const rate = (inside ? 0.94 : 1) + side * 0.025;
    const level = (0.35 + 0.16 * v)*(1-.78*Math.max(0,Math.min(1,quiet)));
    // Align the leading scuff in each recording to the planted foot.
    const muffled=site==="coast";
    if (this.buffers[name]) this.play(name, level*(muffled?.75:1), pan, rate, side ? 0.074 : 0.126, quiet>.5?2400:inside ? 3900 : muffled ? 4400 : 9200);
    // A quieter surface contact under the recorded boot grounds it on timber or grit.
    const contact = (inside ? "board" : "gravel") + this.step;
    this.play(contact, (this.buffers[name] ? 0.18 : 0.65) * level, pan, rate);
  }
}
