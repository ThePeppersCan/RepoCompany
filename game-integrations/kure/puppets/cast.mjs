export const CAST = [
  {id:"tuck", name:"Tuck", number:34, tempo:.77, tilt:-.06, jaw:.83, gaze:.22, voice:"Lullaby"},
  {id:"drowse", name:"Drowse", number:15, tempo:.62, tilt:.095, jaw:1.12, gaze:.40, voice:"Undertone"},
  {id:"dent", name:"Dent", number:44, tempo:1.22, tilt:-.04, jaw:.62, gaze:.55, voice:"Teeth chatter"},
  {id:"jape", name:"Jape", number:39, tempo:1.14, tilt:-.11, jaw:.95, gaze:1, voice:"Split voice"},
  {id:"gobb", name:"Gobb", number:13, tempo:.89, tilt:.045, jaw:1.02, gaze:.30, voice:"Bill rattle"}
];
export const EXPRESSIONS=["Smile","Laugh","Sad","Shocked","Angry"];
export const unit=x=>Math.max(0,Math.min(1,x));
const ease=x=>(x=unit(x),x*x*(3-2*x));
const beat=(x,c,w)=>Math.exp(-((x-c)**2)/(w*w));
export function facePose(out, actor, expression, held, age, clock, speech) {
  const f=CAST[actor], t=age*f.tempo, lift=ease(held), attack=ease(age/.29)*lift;
  const laugh=Math.max(0,Math.sin(14*t+.72*Math.sin(4*t)))**1.7;
  const inhale=beat(age,.16,.10), spring=Math.exp(-age*4)*Math.sin(age*17);
  let jaw=-.62,corner=0,brow=0,angle=0,lid=0,bob=0,turn=0;
  switch(expression){
    case 0: jaw=-.79+.05*Math.sin(t*2);corner=1.05;brow=-.26;lid=.33;turn=.10;break;
    case 1: jaw=-.36+1.26*laugh;corner=.78;brow=.45-.6*laugh;lid=.2+.61*laugh;bob=.046*laugh;break;
    case 2: jaw=.19+.09*Math.sin(t*5.2);corner=-.88;brow=.35;angle=-.94;bob=-.041;turn=-.11;break;
    case 3: jaw=1.01-.18*ease((t-.55)/.6);corner=-.20;brow=1.20;angle=-.18;lid=-.45;bob=.039;break;
    case 4: jaw=-.47+.2*Math.max(0,Math.sin(t*5));corner=-.51;brow=-.79;angle=1.18;lid=.27;turn=.13;break;
  }
  const blinkPhase=(clock*f.tempo+actor*.79)%3.71;
  const blink=beat(blinkPhase,.15,.068)+(actor===3?.64*beat(blinkPhase,.39,.055):0);
  out[0]=-.63+attack*((jaw+.63)*f.jaw-.26*inhale)+lift*speech*(actor===2?.65:1.1);
  out[1]=attack*corner;out[2]=attack*brow;out[3]=attack*angle;
  out[4]=Math.min(1.12,.82*blink+attack*lid);
  out[5]=f.gaze*(Math.tanh(Math.sin(clock*.8+actor)*4)*.36+attack*.24*Math.sin(t*2));
  out[6]=.05*Math.sin(clock*2.1)+attack*(.62*spring+.24*Math.sin(t*(expression===1?13:3))+.3*speech);
  out[7]=attack*bob;out[8]=attack*turn;out[9]=lift*spring;
  return out;
}
