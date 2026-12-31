(() => {
  'use strict';
  if (!window.customElements || customElements.get('rc-game-scene')) return;

  // Activity compositions use a 900 × 300 camera. Wordmarks are independent of camera motion.
  const {sin, cos, PI, abs, min, max} = Math;
  const tau = PI * 2;
  const phase = x => x - Math.floor(x);
  const clamp = x => min(1, max(0, x));
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const cue = (time, start, hold, end) => ease((time-start)/(hold-start)) * ease((end-time)/(end-hold));

  function disc(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
  }
  function line(c, x, y, dx, dy, color, width) {
    c.strokeStyle=color; c.lineWidth=width;
    c.beginPath(); c.moveTo(x,y); c.lineTo(x+dx,y+dy); c.stroke();
  }
  function wash(c, x1, x2, ...stops) {
    const g = c.createLinearGradient(x1,0,x2,0);
    stops.forEach((color,i) => g.addColorStop(i/(stops.length-1),color));
    c.fillStyle = g; c.fillRect(0,-40,900,380);
  }
  function light(c,x,y,r,color,strength=1,ratio=1) {
    if (strength <= 0) return;
    c.save();
    c.globalAlpha *= min(1,strength);
    c.translate(x,y); c.scale(1,ratio);
    const grad=c.createRadialGradient(0,0,0,0,0,r);
    grad.addColorStop(0,color); grad.addColorStop(1,'transparent');
    c.fillStyle=grad; c.fillRect(-r,-r,2*r,2*r);
    c.restore();
  }
  function sprite(c, img, x, y, width, angle=0) {
    const h=img.naturalHeight * width / img.naturalWidth;
    c.save(); c.translate(x,y); c.rotate(angle);
    c.drawImage(img,-width/2,-h/2,width,h); c.restore();
  }

  // Morogue • The Uncrowned. Coordinates refer to the 1536 × 1024 combat atlas.
  // Solve the forearm from the moving shoulder and wrist. The fingers close
  // independently after the wrist reaches the front of the frame.
  const parts = [[15,2,407,506],[448,3,351,503],[830,3,330,503],[1225,3,285,375],[20,514,390,502]];
  function morogue(c,[vortex,rig],t,focus) {
    const cycle = t % 8.4;
    const rise = sin(t*1.42);
    const reach = ease((cycle-1.25)/1.8) * ease((6.45-cycle)/2.55);
    const bend = sin(t*1.42-.5);
    const pulse = .13 + .7*reach + .18*focus;
    const x = 686 + 4*sin(t*.87) - 9*reach - 6*focus;
    const y = 118 - 4*rise + 3*reach;
    c.fillStyle='#170710'; c.fillRect(0,0,900,300);
    sprite(c,vortex,654,166,1310,-.25 + .066*sin(t*.47));
    wash(c,0,664,'#100811','#1c0912c1','#29091134','#25020400');
    light(c,x,144,237,'#fc3611',.57);
    light(c,x,135,154,'#fd9520',.25+.18*reach);
    disc(c,x,143,122,'#ffb660');
    disc(c,x-3,147,124,'#25090f');
    light(c,x+70,55,104,'#ec3f10',.45);

    function part(id,px,py,w,h,rotation,flip=1) {
      c.save(); c.translate(px,py); c.rotate(rotation); c.scale(flip,1);
      const [sx,sy,sw,sh]=parts[id], unit=rig.width/1536;
      c.drawImage(rig,sx*unit,sy*unit,sw*unit,sh*unit,-w/2,-h/2,w,h);
      c.restore();
    }
    // A foreshortened reach, with the elbow moving out first.
    const wx = x-124 - 5*reach - focus*5, wy = 261 - 64*reach - 10*bend - focus*15;
    const ex = x-92 - 6*bend - 13*reach, ey = y+202-7*reach;
    const rotation = Math.atan2(wy-ey,wx-ex)-PI/2;
    part(0,x,y+182,326+6*rise,396,-.035-.028*reach);
    part(2,x+127,y+134,149,253,-.22-.07*bend,-1);
    part(2,x-115,y+116,136,224,-.18+.13*reach);
    part(3,(wx+ex)/2,(wy+ey)/2,92+16*reach,Math.hypot(wx-ex,wy-ey)+48,rotation);
    const skullTurn = -.055 - .11*reach + .052*sin(t*1.25-.35) - .065*focus;
    part(1,x-5-7*reach,y-4-5*bend,146,194,skullTurn);
    const heartY=y+117;
    c.save(); c.globalCompositeOperation='lighter';
    light(c,x,heartY,70,'#ff1f06',.29+.23*sin(t*2.84)+pulse*.45);
    light(c,x,heartY,24,'#ffba52',.54+pulse*.6);
    light(c,x-12,y-1,37,'#ff530c',.16+.3*reach);
    c.restore();

    const scale=.76+.19*reach+.035*focus;
    c.save(); c.translate(wx,wy); c.rotate(1.83+reach*.63+.085*bend); c.scale(scale,scale);
    const unit=rig.width/1536;
    const claw=(sx,sy,w,h,dx,dy) => c.drawImage(rig,(20+sx)*unit,(514+sy)*unit,w*unit,h*unit,
      dx,dy,w*.338,h*.338);
    claw(0,0,390,226,-66,-15);
    // The atlas has a narrow web between adjacent knuckles.
    const cuts=[0,78,151,241,313,390];
    for(let i=0;i<5;i++) {
      const start=cuts[i], width=cuts[i+1]-start;
      const curl = .55+.36*sin(t*1.42-i*.24)-.25*reach;
      c.save(); c.translate(-66+(start+width/2)*.338,60);
      c.rotate((i-2)*.058*curl); c.scale(1,1-.21*curl);
      claw(start,223,width,279,-width*.169,0); c.restore();
    }
    c.restore();
    const fire=cue(cycle,.75,3.5,6.7);
    const fx=wx-46, fy=wy-120-7*sin(2.93*t);
    if(fire>0) {
      c.save(); c.globalCompositeOperation='lighter';
      light(c,fx,fy,87,'#fa1603',.62*fire);
      light(c,fx,fy,37,'#fd4406',fire);
      light(c,fx,fy,16,'#ffd577',fire);
      light(c,fx,fy,61,'#ff5d16',.93*fire,.045);
      for(let i=0;i<8;i++) {
        const angle=t*2.82+i*2.4, r=12+i*2.2;
        c.globalAlpha=fire*(.6+.36*sin(i+t*4));
        line(c,fx+r*cos(angle),fy+sin(angle)*r,-sin(angle)*6,cos(angle)*6,i%2?'#ff712c':'#ffd38a',1.5);
      }
      c.restore();
    }
    for(let i=0;i<22;i++) {
      const u=phase(t*(.105+.025*(i%4))+i*.618);
      const a=310+i*79%675-97*u+15*sin(t*1.7+i), b=319-u*343;
      c.globalAlpha=sin(PI*u)*(.48+.4*sin(i*313));
      line(c,a,b,4+i%5,5+i%6,'#ffad4d',1.6+i%3);
      disc(c,a,b,1.7,'#fff6c3');
    }
    c.globalAlpha=1;
  }

  // Craftydd • The Abovelands. The waterfall, wind and flock each have a
  // different speed. The near leaves tumble around two axes as they pass.
  function craftydd(c,[lands],t,focus) {
    c.fillStyle='#123231'; c.fillRect(0,0,900,300);
    const drift=10*sin(t*.34)-focus*9;
    c.save();
    c.translate(134+drift,-53+4*cos(t*.46));
    c.drawImage(lands,0,0,920,518);
    c.scale(920/900,920/900);
    // Break the stream into staggered falls, accelerating under gravity.
    c.save(); c.globalCompositeOperation='screen';
    for(let i=0;i<30;i++){
      const u=phase(t*(.41+.03*(i%4)) + i*.38197);
      const x=369+17*u+sin(i*39)*4.7, y=217+160*u*u;
      c.globalAlpha=.34*sin(u*PI);
      line(c,x,y,1+u*.6,5+16*u,'#cfefff',1+i%3);
    }
    c.globalAlpha=1;
    light(c,383,362,36,'#cbf2ff',.35+.08*sin(2*t));
    for(let i=0;i<4;i++){
      const a=phase(t/22+i*.246);
      light(c,290+400*a,164+17*sin(a*6+i),106,'#ffedd3',.34*sin(PI*a),.28);
    }
    c.restore();
    for (let i=0;i<5;i++) {
      const u=phase((t+2.8)/13);
      const x=333+469*u-abs(i-2)*29, y=167-77*u+16*i+11*sin(8*u+i*.4);
      const wing=sin(t*5.4+i*1.7)*.7+.12;
      c.save(); c.globalAlpha=clamp(u*7)*clamp((1-u)*7);
      c.translate(x,y); c.scale(1.23-i*.048,1.23-i*.048);
      c.rotate(-.15+.18*sin(t*1.2+i));
      c.fillStyle='#283b3e'; c.beginPath();
      c.moveTo(-14,-8*wing); c.quadraticCurveTo(-4,-10*wing,0,0);
      c.quadraticCurveTo(6,-9*wing,14,-6*wing);
      c.quadraticCurveTo(7,-5*wing,0,3.3); c.lineTo(-4,1);
      c.closePath(); c.fill(); c.restore();
    }
    c.restore();
    wash(c,158,568,'#092625','#1126289f','#16343156','#11313500');
    wash(c,0,615,'#061d20b3','#052b31b8','#0e373288','#1a454000');
    light(c,838,8,318,'#ffebaf',.32+.1*cos(t*.7)+focus*.08);
    for (let i=0;i<8;i++) {
      const p=phase(.096*t+i*.2872);
      const x=858-(i*123%780)-p*96+30*sin(i+9*p);
      c.save(); c.translate(x,341*p-20);
      c.rotate(5*p+i+.6*sin(10*p+i));
      c.scale(.85+.4*sin(4*i),cos(18*p+i));
      c.globalAlpha=.8*sin(p*PI);
      c.fillStyle=i%2?'#eed583':'#e89e54';
      c.beginPath(); c.moveTo(-10,1); c.quadraticCurveTo(1,-9,11,0);
      c.quadraticCurveTo(2,6,-10,1); c.fill(); c.restore();
    }
  }

  // Craftydd Library • The Thirteenth circles the highest spire. The 16:9
  // camera keeps the complete Abovelands vista clear of the activity wordmark.
  const skyHeight=900*9/16;
  const horizon=new Path2D('M370 134 Q365 118 387 103 Q364 88 397 70 L423 59 L437 39 L469 39 L494 36 L519 61 Q540 67 542 100 L529 145 Q616 137 578 210 L555 329 L368 329 Z');
  let valley, vapour;
  function prepareLands(lands) {
    // Grade once and reuse a soft patch of the actual cloud bank in the mist.
    valley=document.createElement('canvas');
    valley.width=lands.naturalWidth; valley.height=lands.naturalHeight;
    const g=valley.getContext('2d');
    g.filter='saturate(1.35) contrast(1.11)';
    g.drawImage(lands,0,0);
    g.filter='none';
    g.globalCompositeOperation='soft-light';
    const sky=g.createLinearGradient(0,0,0,valley.height);
    sky.addColorStop(0,'#167bacbb');
    sky.addColorStop(.35,'#ffbb6355');
    sky.addColorStop(.65,'#786f7000');
    sky.addColorStop(1,'#085269a6');
    g.fillStyle=sky; g.fillRect(0,0,valley.width,valley.height);
    vapour=document.createElement('canvas');
    vapour.width=240; vapour.height=80;
    const m=vapour.getContext('2d'), px=valley.width/900;
    m.drawImage(valley,389*px,154*px,184*px,57*px,0,0,240,80);
    m.globalCompositeOperation='destination-in';
    m.scale(120,40);
    const veil=m.createRadialGradient(1,1,.15,1,1,1);
    veil.addColorStop(0,'white'); veil.addColorStop(1,'transparent');
    m.fillStyle=veil; m.fillRect(0,0,2,2);
  }

  function abovelands(c,[lands,flight],t,focus) {
    if(!valley) prepareLands(lands);
    const loop=phase((t-.65)/12), turn=loop*tau;
    const zoom=1.045-.023*cos(turn+.38)+.02*focus;
    c.save();
    c.translate(450+8*sin(turn),255+4*cos(turn));
    c.scale(zoom,zoom); c.translate(-450,-253);
    c.drawImage(valley,0,0,900,skyHeight);

    // Separate water filaments lengthen and narrow as they accelerate.
    c.save(); c.globalCompositeOperation='screen';
    for(let i=0;i<44;i++) {
      const u=phase(loop*(7+i%4)+i*.38197), fall=u*u;
      const x=367+16*u+sin(i*19)*3.4, y=217+160*fall;
      c.globalAlpha=.34*sin(PI*u);
      line(c,x,y,1.2-u,4+16*fall,'#c2f6ff',1.8-.8*u+(i%2));
      if(i%3===0) line(c,382+sin(28*i)*3,423+35*fall,0,6+7*fall,'#bce3ef',1.2);
      if(i%2===0) line(c,112+3*sin(i*9),205+113*fall,0,7+9*fall,'#ffefb8',1.8);
    }
    c.globalAlpha=1;
    light(c,381,363,47,'#adf1ff',.33+.08*sin(5*turn),1.5);
    for(let i=0;i<8;i++) {
      const p=phase(loop*3+i/8), r=5+p*26;
      light(c,385+sin(i*24)*p*20,400-p*46,r,'#daf6ff',.21*sin(PI*p),.8);
    }
    c.restore();

    // The island's cloud collar and the lower falls drift in separate layers.
    for(let i=0;i<10;i++){
      const p=phase(loop+i*.219), high=i<3, low=i>=7;
      const px=low?5+382*p:high?365+213*p:300+384*p;
      const py=(low?363:high?80:177)+9*sin(tau*p+i*2);
      const r=(low?245:high?133:207)+23*sin(PI*p);
      c.globalAlpha=sin(PI*p)*(low?.22:high?.51:.58);
      c.drawImage(vapour,px-r/2,py-r*.16,r,r*.32);
    }
    c.globalAlpha=1;

    // Two levels of detail in one flight sheet, 30 fps near the viewer
    // and half resolution at 15 fps beyond the summit. Keep position smooth.
    const a=turn-PI/2, near=cos(a), depth=1-.44*near, far=loop>=.5;
    const frame=Math.floor((far?(loop-.5)*180:loop*360)+1e-7)%(far?90:180);
    const cols=far?30:15, w=flight.naturalWidth/cols, h=w*8/9;
    const x=452-263*sin(a)/depth, y=162+47*near-16*cos(2*a)+14*sin(2*a)+3*sin(turn*10);
    const span=182/depth;
    c.save();
    if(far) {
      const mask=new Path2D(horizon);
      mask.rect(-100,-100,1100,700); c.clip(mask,'evenodd');
    }
    c.drawImage(flight,(frame%cols)*w,(far?h*24:0)+Math.floor(frame/cols)*h,w,h,
      x-span/2,y-span*4/9,span,span*8/9);
    c.restore();

    c.save(); c.globalCompositeOperation='screen';
    const sun=.68+.13*sin(turn)+focus*.07;
    light(c,48,5,396,'#ffd086',sun*.68,.85);
    light(c,203,113,154,'#ffc46d',sun*.46);
    c.save(); c.translate(109+24*sin(turn),0); c.rotate(-.56);
    for(const [dx,width,amount] of [[-75,47,.19],[-29,10,.09],[2,19,.14],[82,53,.16],[137,9,.07]]){
      light(c,dx,74,width,'#ffebaf',amount*sun,351/width);
    }
    c.restore(); c.restore();
    const shade=c.createLinearGradient(0,310,0,510);
    shade.addColorStop(0,'#071c2200'); shade.addColorStop(1,'#06162088');
    c.fillStyle=shade; c.fillRect(0,310,900,200);
    c.restore();

    // Small leaves catch sunlight over the near red canopy.
    for(let i=0;i<16;i++) {
      const p=phase(loop*(1+i%2)+i*.382), span=1.7+(i%5)*.86;
      const x=48+(i*137)%794+135*p+19*sin(i+p*10);
      const y=277+(i%5)*39+90*p+19*sin(i+p*8);
      c.save(); c.translate(x,y); c.rotate(i+sin(p*12+i)*1.1);
      c.scale(span,span*cos(p*18+i));
      c.globalAlpha=.91*sin(p*PI);
      c.fillStyle=i%3===1?'#e98443':'#ffdc8c';
      c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(.3,-.87,1,0);
      c.quadraticCurveTo(.26,.42,-1,0);c.fill();c.restore();
    }
  }


  // Moratales • Copper Kettle. Keep the walk cycle on whole sprite cells
  // and let the canal reflect the windows independently of the paving.
  function moratales(c,[town,bernard,duck],t,focus) {
    c.drawImage(town,0,0,900,300);
    for (let i=0;i<15;i++) {
      const y=247+i*3.6, left=i<5?340:277;
      const dx=3.6*sin(i*7+t*2.4)+2*sin(i*2-t*1.4);
      const w=min(140+i*4,202), unit=town.width/900;
      c.drawImage(town,left*unit,y*unit,w*unit,4*unit,left+dx,y,w,4);
    }
    const u=phase((t+6)/20), duckX=563-u*367;
    c.globalAlpha=clamp(u*10)*clamp((1-u)*9);
    for(let i=0;i<3;i++) line(c,duckX+11+i*11,286+3*sin(i*5+t*3),8,0,'#fff0b9aa',1.4);
    sprite(c,duck,duckX,274+1.5*sin(t*3.3),55);
    c.globalAlpha=1;
    for (let i=0;i<6;i++) {
      const x=[423,478,422,477,558,586][i], y=[53,53,134,134,160,160][i];
      light(c,x,y,38,'#ffae31',.22+.15*sin(t*1.63+i*7)+.12*focus);
    }
    // Local motion at the kettle spout, and two little jets in the fountain.
    for(let j=0;j<10;j++){
      const p=phase(.42*t+j*.1);
      light(c,533-11*p+6*sin(8*p+t),54-p*61,6+11*p,'#fff5e0',.39*sin(p*PI),1.6);
    }
    for(const side of [-1,1]) {
      for(let i=0;i<9;i++) {
        const p=phase(t*1.5+i/9);
        c.fillStyle='#dbfffcac'; c.fillRect(741+side*(8+6*p),164+22*p*p,2,3);
      }
    }
    const time=phase((t+2.75)/15.5)*15.5;
    const returning=time>7.75;
    const local=returning?time-7.75:time;
    const distance=clamp(local/5.6);
    const x=returning?836-275*distance:561+275*distance;
    const y=211+17*sin(distance*PI);
    const index=distance<1?Math.floor(local*9)%8:0;
    c.save();
    c.globalAlpha=clamp((x-561)/33);
    light(c,x,y,26,'#120d0c',.75,.19);
    c.translate(x,y); c.scale(returning?-1:1,1); c.imageSmoothingEnabled=false;
    c.drawImage(bernard,index*48,0,48,68,-27,-75,54,77);
    c.restore();
    wash(c,65,512,'#031919a8','#0d201ccc','#172c1e5c','#16362d00');
    for (let i=0;i<9;i++) {
      const p=t*.93+i*7.41;
      const x=85+(131*i)%804+17*sin(p), y=46+(i*83%217)+18*cos(.8*p);
      light(c,x,y,11,'#ffda55',.32+.29*sin(2.6*p));
      c.fillStyle='#ffdf7aad'; c.fillRect(x-1,y-1,3,3);
    }
  }

  // COMP-RUN • The Final Curtain. A hinged mask, suspended from its crown.
  // These contours follow the mask and the runner in the original theatre art.
  const mask = new Path2D('M638 116 Q655 78 708 74 Q741 72 759 90 L777 116 767 155 749 170 731 174 709 211 688 222 666 204 650 177 643 139 Z');
  const jumper = new Path2D('M497 425 L501 405 515 397 543 365 526 368 534 349 553 335 524 340 532 330 552 319 572 318 594 322 603 310 612 310 622 323 615 335 647 350 646 358 604 349 594 358 614 374 612 383 588 396 581 410 571 404 570 393 584 377 573 374 564 389 517 411 509 428 Z');
  function compRun(c,[theatre],t,focus) {
    c.fillStyle='#090205'; c.fillRect(0,0,900,300);
    const clock=t%8, hitch=cue(clock,3.1,3.36,5.2)+.4*cue(clock,5,5.22,6.3);
    const swing=sin(t*1.16);
    c.save();
    c.translate(205-6*swing,-45+2*cos(t*.83));
    c.scale(.795,.795);
    c.drawImage(theatre,0,0,900,507);
    // Leave a deep recess behind the moving pieces.
    c.fillStyle='#1b0504'; c.fill(mask);
    // Backlight from the exploding footbridge fills the opening behind the runner.
    c.save();
    c.translate(566,367); c.rotate(-.31); c.scale(1,.685);
    const flare=c.createRadialGradient(0,0,0,0,0,145);
    flare.addColorStop(0,'#fb2e0a'); flare.addColorStop(.46,'#cb1308');
    flare.addColorStop(.68,'#b20c02'); flare.addColorStop(1,'#a2000000');
    c.fillStyle=flare; c.fillRect(-146,-146,292,292);
    c.restore();
    // Warm footlights continue through the haze on the same diagonal as the seats.
    for(let i=0;i<17;i++){
      const x=469+i*12, y=328+i*2.38;
      c.globalAlpha=.58*sin(PI*i/17);
      light(c,x,y,12,'#ff8353',.55);
      disc(c,x,y,1.6,'#ffc690');
      line(c,x,y+5,13,2.5,'#ff3e29',2);
      line(c,x+2,y+11,0,67,'#5b09094a',2);
    }
    for(let i=0;i<54;i++) {
      const p=phase(t*(.34+i%4*.08)+i*.346);
      c.globalAlpha=sin(PI*p)*.75;
      const x=528 + p*(i*71%244-83), y=418-p*(i*29%118+41);
      disc(c,x,y,1.2+i%3*.44,i%3?'#670904':'#ffd386');
    }
    c.globalAlpha=1;
    light(c,499,421,99,'#ff9747',.87);
    light(c,506,419,44,'#fff1aa',.87);
    c.save();
    c.translate(710+5*swing,87+7*sin(t*1.24)+8*hitch);
    c.rotate(.066*sin(t*1.16-.9)-.14*hitch-.075*focus);
    const scale=1.045+.058*hitch+.065*focus;
    c.scale(scale,scale); c.translate(-710,-87);
    c.save(); c.clip(mask);
    c.drawImage(theatre,0,0,900,507);
    c.restore();
    c.globalCompositeOperation='lighter';
    light(c,743,146,29,'#ff1106',.54+.38*hitch+.15*sin(2.66*t));
    light(c,743,146,51,'#fc1505',.55*hitch,.06);
    disc(c,743,146,3+hitch,'#ffeca0');
    c.restore();

    const leap=sin(t*1.2+.85), shift=11*leap;
    c.save();
    c.translate(shift,8*leap*leap-9-6*focus);
    c.translate(575,366); c.rotate(.036*leap); c.scale(1.09,1.09); c.translate(-575,-366);
    c.clip(jumper); c.drawImage(theatre,0,0,900,507); c.restore();
    for(let i=0;i<38;i++){
      const u=phase(.69*t+i*.618);
      const x=496-u*(-110+i*53%287), y=422-(76+i*137%163)*u+130*u*u;
      c.globalAlpha=(1-u)*.9;
      line(c,x,y,4+i%11,1-5*u,i%2?'#ffcc7b':'#ff6031',1.4+i%3);
    }
    c.globalAlpha=1;
    // Hanging lines move in front of the proscenium at different pendulum periods.
    for (let i=0;i<4;i++){
      const x=[265,292,790,819][i], dx=9*sin(1.33*t+i*.61)+i*7;
      line(c,x,0,dx,490,'#0d0608ba',i===2?7:3);
      line(c,x-3,0,dx,490,'#ff492333',1);
    }
    c.restore();
    wash(c,212,584,'#090205','#100004e3','#18000466','#21010400');
    light(c,293,287,256,'#d30608',.23+.1*swing,.43);
  }

  // KURE • After hours at the mill. The van's parallax, lamps, rain and
  // distant mill windows all live in different depth planes.
  const van = new Path2D('M351 509 L355 482 365 466 373 431 370 417 379 405 386 376 517 327 624 346 625 424 611 438 618 452 609 470 555 529 536 556 421 556 Z');
  function kure(c,[mill],t,focus) {
    const swing=sin(t*.73);
    const power=1-.68*cue(t%10,3.1,3.35,3.85)-.38*cue(t%10,4,4.13,4.48);
    c.fillStyle='#140f0c'; c.fillRect(0,0,900,300);
    c.save(); c.translate(234+5*swing,-125); c.scale(.765,.765);
    c.drawImage(mill,0,0,900,556);
    // A figure passes behind the two upper panes.
    const pass=phase(.11*t+.32);
    const px=409+pass*249+12*sin(t*1.4);
    c.save(); c.beginPath(); c.rect(446,179,35,60); c.rect(503,178,35,60); c.rect(561,178,39,60); c.clip();
    light(c,px+22,211,68,'#ffbd6b',.42);
    c.translate(px,209+3.1*cos(2.9*t));
    c.globalAlpha=.71;
    // A hunched figure in the backlit windows.
    c.fillStyle='#130f0c';
    c.beginPath();
    c.moveTo(-25,44); c.lineTo(-18,17); c.lineTo(-11,9); c.lineTo(-3,6);
    c.lineTo(-2,-1); c.lineTo(-6,-9); c.lineTo(-4,-19); c.lineTo(0,-22);
    c.lineTo(8,-20); c.lineTo(11,-16); c.lineTo(10,-3);
    c.lineTo(6,-1); c.lineTo(9,5); c.lineTo(15,7); c.lineTo(21,14);
    c.lineTo(28,35); c.lineTo(18,33); c.lineTo(12,17); c.lineTo(10,41);
    c.lineTo(-11,36); c.lineTo(-10,17); c.lineTo(-16,33);
    c.closePath(); c.fill(); c.restore();
    for (let i=0;i<6;i++) {
      const u=phase(t*.06+i/6);
      light(c,1050-1100*u,287+i*26+9*sin(t*.6+i),220,'#d4c4aa',.25*sin(u*PI),.33);
    }
    const lampX=620+6*sin(1.59*t);
    light(c,lampX,293,111,'#ffb24e',power*.44);
    light(c,lampX,290,26,'#ffdf90',power*.91);
    line(c,lampX,286,0,9,'#fff3c1',4);
    // The truck is in front of the rolling fog.
    c.save();
    c.translate(492+6*swing,431+.6*sin(t*17)); c.scale(1.027+focus*.02,1.027+focus*.02);
    c.translate(-492,-431);
    c.save(); c.clip(van); c.drawImage(mill,0,0,900,556); c.restore();
    const burn=.84+.12*sin(t*1.44)+.1*focus;
    for(const [x,y] of [[368,496],[447,539]]) {
      c.save(); c.translate(x,y); c.rotate(-.63);
      light(c,-89,0,149,'#ffe8aa',.2*burn,.32);
      light(c,-29,0,88,'#fff1b8',.14*burn,.21);
      c.restore();
      light(c,x,y,86,'#ffd890',burn); light(c,x,y,25,'#fff5c6',burn);
      light(c,x,y,80,'#fff2b4',burn*.62,.044);
    }
    // A reflection of the mill lamp drifts across the split windshield.
    c.save();
    c.clip(new Path2D('M367 466 L390 390 432 404 411 486 Z M417 489 L438 406 492 419 469 510 Z'));
    const streak=395+90*sin(.58*t);
    c.translate(streak,438); c.rotate(.28);
    light(c,0,0,22,'#eed9b4',.19,6);
    light(c,9,0,2,'#fce8bd',.17,55);
    c.restore();
    c.restore(); c.restore();
    wash(c,251,659,'#190e0a','#241711ea','#31251c61','#3e2e1a00');
    light(c,214,249,275,'#90774e',.19,.34);
    for (let i=0;i<73;i++) {
      const p=phase(t*(.78+(i%5)*.13)+i*.61803);
      const x=(i*389.75+78)%1010-p*91;
      line(c,x,p*358-33,-3-i%4,11+3*(i%5),i%4?'#e4dec326':'#fee5c355',i%4?1.2:2);
    }
  }

  // Velmora Manager • An interception at Bellacosta. Fly in a banked arc
  // around the match ball, while the opposing rider trails behind.
  function manager(c,[field,player,rival,ball],t,focus) {
    const bank=sin(t*1.31), dive=sin(t*.89-.85);
    c.drawImage(field,-48+13*sin(t*.65),-120-9*dive,1000,562);
    wash(c,31,650,'#d7e5f0','#daeafaf9','#d5eaf8dc','#b1d6f10a');
    const mainX=713+23*dive-8*focus, mainY=153-19*bank+4*cos(2.6*t);
    c.save();
    c.globalAlpha=.87;
    sprite(c,rival,846-40*sin(.87*t),108+39*sin(t*1.06+.32),127,-.17*cos(t*1.06));
    c.restore();
    for (let i=0;i<8;i++){
      const u=phase(t*.72+i*.618);
      line(c,mainX+81+230*u,mainY+25+(i*47)%64,49+73*u,-6+4*bank,'#f0f7ffd1',1+i%3);
    }
    light(c,mainX+16,mainY+28,170,'#032250',.5,.72);
    sprite(c,player,mainX,mainY,276+10*bank+23*focus,.095*cos(1.31*t)+.055*dive);
    const p=t*1.31-.49;
    const size=83+16*dive+10*focus;
    const bx=mainX-153-18*cos(p), by=174-49*sin(p);
    light(c,bx+6,by+12,size*.59,'#241e26',.38);
    sprite(c,ball,bx,by,size,-.85*t);
    light(c,bx-size*.18,by-size*.22,size*.27,'#fffbd5',.4);
    for(let i=0;i<13;i++){
      const u=phase(.67*t+i*.3819);
      const x=368+590*u, y=8+(i*97)%298 + 14*sin(4*u+i);
      c.globalAlpha=sin(u*PI)*.86;
      line(c,x,y,11+28*u,-2+6*sin(t+i),i%3?'#fff':'#a7cfff',1.2+i%3);
    }
    c.globalAlpha=1;
  }

  // Velmora Tales has a Library placeholder, but no activity or achievement entry.
  function velmoraTales(c,[valley],t,focus) {
    c.save(); c.translate(0,-8+3*sin(.58*t)); c.drawImage(valley,0,0,900,360);
    // Replace only the small pennant at the tip of the tower with a cloth wave.
    c.drawImage(valley,618/900*valley.width,27/360*valley.height,35/900*valley.width,20/360*valley.height,592,27,35,20);
    for (let i=0;i<31;i++) {
      const y=31+2.9*sin(.25*i-t*3.1)*(i/31)+.17*i;
      c.fillStyle=i%10<4?'#2b6494':'#16476d';
      c.fillRect(592+i,y,1.2,10-min(9,max(0,i-16)*.65));
    }
    for(let i=0;i<6;i++) {
      const p=phase((t+6)/20);
      const x=233+730*p-25*i, y=103-64*p+12*sin(t*.55+i)+9*i;
      const wing=sin(t*4.6+i*2)*5;
      c.globalAlpha=clamp(p*8)*clamp((1-p)*8);
      c.strokeStyle='#faf7e6'; c.lineWidth=2.4;
      c.beginPath(); c.moveTo(x-9,y-wing); c.quadraticCurveTo(x-3,y-wing,x,y);
      c.quadraticCurveTo(x+3,y-wing,x+9,y-wing); c.stroke();
    }
    c.globalAlpha=1;
    light(c,683,42,231,'#ffe696',.19+.1*cos(.85*t)+.11*focus);
    // Raking light moves across the lower terraces.
    light(c,449+132*sin(.36*t),202,193,'#ffdd83',.33,.62);
    for(let i=0;i<13;i++) {
      const p=phase(.6*t+i*.618);
      c.globalAlpha=.84*sin(PI*p);
      line(c,300+(i*17)%23+8*p,279+i*1.8,5,0,'#fef9dfad',1.7);
    }
    c.restore();
  }

  // Deliberately a closed list. Demos and external presence icons keep their own renderer.
  const games = new Map([
    ['velmora-tales', {paint:velmoraTales, files:['/account-assets/game-banners/velmora-tales.webp']}],
    ['craftydd', {paint:craftydd, mark:'/account-assets/game-banners/craftydd-mark.webp',
      files:['/account-assets/game-banners/craftydd.webp'],
      library:{paint:abovelands,height:skyHeight,files:['/account-assets/game-banners/abovelands.webp',
        '/account-assets/game-banners/thirteenth.webp']}}],
    ['morogue', {paint:morogue, mark:'/account-assets/game-banners/morogue-mark.webp',
      files:['/account-assets/game-banners/morogue.webp','/account-assets/game-banners/uncrowned.webp']}],
    ['comp-run', {paint:compRun, mark:'/account-assets/game-banners/comp-run-mark.webp',
      files:['/account-assets/game-banners/comp-run.webp']}],
    ['kure', {paint:kure, mark:'/account-assets/game-banners/kure-mark.webp',
      files:['/account-assets/game-banners/kure.webp']}],
    ['moratales', {paint:moratales, mark:'/account-assets/game-banners/moratales-mark.webp',
      files:['/account-assets/game-banners/moratales.webp','/account-assets/game-banners/bernard.webp','/account-assets/game-banners/duck.webp']}],
    ['manager', {paint:manager, mark:'/account-assets/game-banners/manager-mark.webp',
      files:['/account-assets/game-banners/manager.webp','/account-assets/game-banners/player.webp',
        '/account-assets/game-banners/rival.webp','/account-assets/game-banners/quaffle.webp']}]
  ]);

  const media = window.RoyalMixer?.motion || matchMedia('(prefers-reduced-motion: reduce)');
  const cache = new Map(), visible = new Set();
  let frame=0, last=0;
  function artwork(id) {
    const game=games.get(id);
    if (!game?.mark) return '';
    return '<span class="profile-game-banner rc-motion banner-'+id+'" aria-hidden="true">'+
      '<rc-game-scene data-title="'+id+'"><img alt="" class="rc-wordmark" draggable="false" loading="lazy" decoding="async" src="'+game.mark+'"></rc-game-scene></span>';
  }
  function load(game) {
    if (!cache.has(game)) {
      const images=game.files.map(async src => {
        const image=new Image();
        image.src=src;
        await image.decode();
        return image;
      });
      cache.set(game,Promise.all(images).catch(error => {cache.delete(game); throw error;}));
    }
    return cache.get(game);
  }

  // One clock for all copies. No paint loop behind a game window, in a closed
  // dialog, offscreen, or with reduced motion. Never catch up a paused animation.
  function active() {
    return !document.hidden && document.documentElement.dataset.repoPortalVisible!=='false';
  }
  function engaged(scene) {
    return scene.host.matches(':hover,:focus-visible') &&
      !scene.closest('[hidden],[inert],[data-royal-covered],dialog:not([open])');
  }
  function sync() {
    if (!active() || media.matches || ![...visible].some(engaged)) {
      if (frame) cancelAnimationFrame(frame);
      frame=last=0;
      if (media.matches && active()) for(const scene of visible) {
        scene.elapsed=scene.focus=0;
        scene.paint(0,0);
      }
    } else if (!frame) frame=requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!active() || !visible.size || media.matches) return sync();
    frame=requestAnimationFrame(tick);
    // start() already drew the resting pose. Show movement on the first
    // available frame, including when switching between two game cards.
    const dt=last?now-last:1000/30;
    if (last && dt<1000/30-1) return;
    last=now;
    const step=min(80,dt)/1000;
    let playing=false;
    for (const scene of visible) {
      if (!engaged(scene)) continue;
      playing=true;
      scene.elapsed+=step;
      scene.paint(scene.elapsed,step);
    }
    if(!playing)sync();
  }
  const intersection = new IntersectionObserver(items => {
    for (const item of items) {
      const scene=item.target;
      if (item.isIntersecting && scene.isConnected) {
        scene.inView=true;
        scene.start();
      } else {
        scene.inView=false;
        visible.delete(scene);
      }
    }
    sync();
  });
  const resize = new ResizeObserver(items => {
    for (const {target,contentRect} of items) {
      if(!contentRect.width || !contentRect.height) continue;
      target.resize(contentRect.width,contentRect.height);
    }
  });
  class GameScene extends HTMLElement {
    connectedCallback() {
      this.game=games.get(this.dataset.title);
      if(!this.game) return;
      // The profile transition can clone DOM including a canvas without its pixels.
      this.canvas=this.querySelector('canvas') || document.createElement('canvas');
      this.ctx=this.canvas.getContext('2d',{alpha:false});
      if(!this.ctx) return;
      this.host=this.closest('button,a,[role=button],.launcher-library-row') || this.parentElement;
      for(const event of ['pointerenter','pointerleave','pointercancel','focus','blur'])this.host.addEventListener(event,sync);
      this.library=this.parentElement.classList.contains('launcher-library-art');
      if(this.library && this.game.library) this.game=this.game.library;
      this.focus=this.elapsed=0;
      intersection.observe(this);
      resize.observe(this);
    }
    disconnectedCallback() {
      for(const event of ['pointerenter','pointerleave','pointercancel','focus','blur'])this.host?.removeEventListener(event,sync);
      intersection.unobserve(this);
      resize.unobserve(this);
      this.inView=false;
      visible.delete(this);
      sync();
    }
    async start() {
      if (this.loading) return;
      if (!this.images) {
        this.loading=true;
        try { this.images=await load(this.game); }
        catch {
          // Keep existing Library art when an image cannot decode. Other
          // surfaces always have a separate, legible game wordmark.
          if(this.library && this.isConnected && this.dataset.fallback) {
            const still=new Image();
            still.className='launcher-library-art';
            still.alt='';
            still.src=this.dataset.fallback;
            this.parentElement.replaceWith(still);
          }
          return;
        }
        finally { this.loading=false; }
      }
      if(!this.inView || !this.isConnected) return;
      if (!this.width) this.resize(this.clientWidth,this.clientHeight);
      visible.add(this);
      this.paint(this.elapsed,0);
      if (this.canvas.parentElement!==this) this.prepend(this.canvas);
      if(this.library) this.parentElement.querySelector('img')?.remove();
      sync();
    }
    resize(w,h) {
      if(!w || !h) return;
      // Moderate supersampling keeps fine pixel-art details at 140–200 CSS px.
      const scale=min(1120/w,max(1.5,window.devicePixelRatio || 1));
      this.width=this.canvas.width=Math.round(w*scale);
      this.height=this.canvas.height=Math.round(h*scale);
      if(this.images && this.inView) this.paint(this.elapsed,0);
    }
    paint(t,dt) {
      if (!this.width || !this.height) return;
      const hot=this.host.matches(':hover,:focus-visible')?1:0;
      this.focus=media.matches?0:this.focus+(hot-this.focus)*(1-Math.exp(-dt*5));
      const c=this.ctx, h=this.game.height||300, z=max(this.width/900,this.height/h);
      c.save();
      c.imageSmoothingQuality='medium';
      let anchor=.46;
      if(this.library) anchor=this.game.height ? .5 : this.game.paint===velmoraTales ? .72 : .96;
      c.setTransform(z,0,0,z,(this.width-z*900)*anchor,(this.height-z*h)*.5);
      this.game.paint(c,this.images,t+2.65,this.focus);
      c.restore();
    }
  }
  customElements.define('rc-game-scene',GameScene);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('repo-launcher-portal-visibility',sync);
  window.addEventListener('repo-account-cover',sync);
  media.addEventListener('change',sync);
  // The installed 0.1.48 client owns this panel in an isolated world and
  // redraws its children during updates. Observe only the panel, never its
  // action buttons. New clients emit the scene element directly.
  function attachLibrary() {
    const menu=document.getElementById('account-menu');
    if (!menu || document.documentElement.dataset.repoLauncher!=='true') return;
    function connect() {
      const panel=document.getElementById('launcher-library-panel');
      if (!panel) return;
      waiting.disconnect();
      function upgrade() {
        for (const art of panel.querySelectorAll('.launcher-library-row > img.launcher-library-art')) {
          const id=art.parentElement.querySelector('[data-game-id]')?.dataset.gameId;
          if(!games.has(id)) continue;
          const holder=document.createElement('span');
          holder.className='launcher-library-art profile-game-banner rc-motion banner-'+id;
          holder.setAttribute('aria-hidden','true');
          const scene=document.createElement('rc-game-scene');
          scene.dataset.title=id;
          art.replaceWith(holder);
          holder.append(art,scene);
        }
      }
      new MutationObserver(upgrade).observe(panel,{childList:true});
      upgrade();
    }
    const waiting=new MutationObserver(connect);
    waiting.observe(menu,{childList:true});
    connect();
  }
  document.documentElement.dataset.repoBannerGames=[...games.keys()].join(' ');
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',attachLibrary,{once:true});
  else attachLibrary();
  window.repoGameBanners=Object.freeze({artwork});
})();
