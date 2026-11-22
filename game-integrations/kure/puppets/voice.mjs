// Continuous dual-window pitch transposition at the crew codec's native 16 kHz.
// Each profile keeps consonants in a parallel dry band so names and calls stay legible.
const profiles=[
  // pitch, resonance cutoff, tremolo rate/depth, double delay/mix, drive, dry level
  [.76,1450,3.1,.18,59,.22,1.45,.34],
  [.57,980,1.7,.13,82,.19,1.75,.34],
  [.84,2300,36,.34,12,.31,2.6,.36],
  [1.27,1850,6.3,.22,37,.41,1.75,.29],
  [.67,1270,23,.33,24,.26,2.2,.31]
];
export class PuppetVoice{
  constructor(rate){this.rate=rate;this.line=new Float32Array(8192);this.pos=0;this.phase=0;this.lfo=0;this.low=0;this.doubleLow=0;this.mode=-1;this.target=-1;this.mix=0;}
  set(actor){this.target=Number.isInteger(actor)&&profiles[actor]?actor:-1;}
  tap(delay){const index=this.pos-delay,n=Math.floor(index),f=index-n,a=this.line[n&8191];return a+(this.line[(n+1)&8191]-a)*f;}
  process(samples){
    if(this.target===-1&&this.mix===0&&this.mode===-1)return;
    for(let i=0;i<samples.length;i++){
      const x=samples[i];this.line[this.pos&8191]=x;
      if(this.mode!==this.target){this.mix=Math.max(0,this.mix-1/(.018*this.rate));if(!this.mix){this.mode=this.target;this.low=this.doubleLow=0;}}
      else if(this.mode>=0)this.mix=Math.min(1,this.mix+1/(.030*this.rate));
      if(this.mode>=0){
        const [pitch,hz,rate,depth,delay,echo,drive,dry]=profiles[this.mode],window=this.rate*.043;
        this.phase+=(1-pitch)/window;this.phase-=Math.floor(this.phase);
        const a=this.phase,b=(a+.5)%1,w=.5-.5*Math.cos(2*Math.PI*a);
        const shifted=this.tap(18+a*window)*w+this.tap(18+b*window)*(1-w);
        this.low+=(shifted-this.low)*(1-Math.exp(-2*Math.PI*hz/this.rate));
        this.lfo=(this.lfo+rate/this.rate)%1;
        const double=this.tap(this.rate*delay/1000+4*Math.sin(this.lfo*2*Math.PI));
        this.doubleLow+=(double-this.doubleLow)*.31;
        const wet=(this.low*.94+this.doubleLow*echo)*(1-depth*.5+depth*.5*Math.sin(this.lfo*2*Math.PI));
        const colored=dry*x+(1-dry*.52)*Math.tanh(wet*drive)/Math.sqrt(drive);
        samples[i]=Math.max(-.96,Math.min(.96,x+(colored-x)*this.mix));
      }
      this.pos=(this.pos+1)&8191;
    }
    if(this.mode===-1&&this.target===-1){this.line.fill(0);this.phase=0;}
  }
}
