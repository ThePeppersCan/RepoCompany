(() => {
  'use strict';
  const panSources = {
    "morogue": "/account-assets/panorama/morogue.webp",
    "uncrowned": "/account-assets/panorama/uncrowned.webp",
    "abovelands": "/account-assets/game-banners/abovelands.webp",
    "thirteenth": "/account-assets/panorama/full-flight.webp",
    "velmora-tales": "/account-assets/panorama/velmora-tales.webp",
    "kure": "/account-assets/panorama/kure.webp",
    "comp-run": "/account-assets/panorama/comp-run.webp",
    "manager": "/account-assets/panorama/manager.webp",
    "player": "/account-assets/game-banners/player.webp",
    "rival": "/account-assets/game-banners/rival.webp",
    "quaffle": "/account-assets/panorama/quaffle.webp",
    "bernard": "/account-assets/game-banners/bernard.webp",
    "duck": "/account-assets/panorama/duck.webp",
    "moratales": "/account-assets/panorama/moratales-cover.webp"
  };


  // Panorama uses cropped views of the full scene artwork. Wordmarks are independent of camera motion.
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

  // Morogue • The Uncrowned. Original 1536 × 1024 atlas, pivoted at the joints.
  function morogue(c,[vortex,rig],t,focus) {
    const frame=t%8.4;
    const breathe=sin(t*1.56), nod=sin(t*1.56-.65);
    const lift=cue(frame,.8,3.15,7.24), reach=cue(frame,1.26,3.95,6.9);
    const power=cue(frame,1.68,4.05,6.22), cast=cue(frame,3.82,4.58,6.23);
    const flare=power*(.91+.055*sin(t*6)+.035*cos(t*9));
    const scale=rig.naturalWidth/1536;
    const cx=627+3*sin(t*.79)-10*reach, cy=221-4*breathe-4*lift;
    const armX=cx-87-8*lift,armY=cy-40-4*lift;
    const wx=armX+12-27*lift+9*cast, wy=cy+39-51*lift-18*cast+4*nod;
    const fx=wx-25+14*cast,fy=wy-93-22*power-36*cast+4*sin(3.1*t);
    function joint(x,y,u,v,w,h,p,q,k,s,rot,flip=1){
      c.save();c.translate(x,y);c.rotate(rot);c.scale(k*flip,s);
      c.drawImage(rig,u*scale,v*scale,w*scale,h*scale,u-p,v-q,w,h);c.restore();
    }
    c.save();
    c.fillStyle='#150711';c.fillRect(0,-20,900,450);
    sprite(c,vortex,619,147,831,.13*t);
    const sky=c.createLinearGradient(0,0,0,400);
    sky.addColorStop(0,'#100712ae');sky.addColorStop(.6,'#34051044');sky.addColorStop(1,'#10070fda');
    c.fillStyle=sky;c.fillRect(0,0,900,400);

    // A sliver of light catches the eclipse behind the crown.
    light(c,638,144,223,'#fb3d12',.7);
    light(c,701,83,121,'#ffaf44',.72);
    const moon=c.createRadialGradient(625,165,36,635,144,132);
    moon.addColorStop(0,'#140710');moon.addColorStop(.87,'#290918f0');moon.addColorStop(1,'#570c16d9');
    disc(c,635,144,128,moon);
    c.save();c.globalCompositeOperation='lighter';
    const arc=c.createLinearGradient(538,165,708,53);
    arc.addColorStop(0,'#ff361300');arc.addColorStop(.65,'#fc471b88');arc.addColorStop(1,'#ffd583');
    c.beginPath();c.arc(635,144,128,-2.6,1.68);c.strokeStyle=arc;
    for(let j=0;j<3;j++){
      c.globalAlpha=[.15,.34,.97][j];c.lineWidth=[10,4,1.3][j];c.stroke();
    }
    c.restore();
    // The elbow follows the upper arm. The gauntlet aims at the wrist.
    joint(cx,cy,15,2,407,506,221,167,.63,.64+.01*breathe,-.018-.045*reach);

    joint(cx+87,cy-43,830,3,330,503,961,92,.53,.49,.03*breathe-.26,-1);
    const farX=cx+102-5*breathe,farY=cy+131;
    joint(farX,farY,1225,3,285,505,1370,55,.50,.48,.14-.07*breathe,-1);
    joint(farX,farY,1213,584,298,308,1360,737,.176,.176,-.13);
    const angle=.18+.11*lift+.06*nod;
    const ex=armX+15*cos(angle)-129*sin(angle),ey=armY+129*cos(angle)+15*sin(angle);
    joint(armX,armY,830,3,330,503,961,92,.5+.034*lift,.36,angle);
    const handAngle=2.12+.65*lift+.14*cast+.055*nod;
    const forearm=Math.atan2(wy-ey,wx-ex)-PI/2;
    joint(ex,ey,1225,3,285,365,1370,56,.49+.055*reach,Math.hypot(wx-ex,wy-ey)/291,forearm);

    joint(ex,ey,1213,584,298,308,1360,737,.199,.199,angle*.4);

    // The neck stays fixed as the mask turns towards the summoning hand.
    const tilt=-.025+.062*nod-.14*lift+.07*cast, skull=.35+.023*reach;
    const neckY=cy-34+2*nod;
    joint(cx,neckY,448,3,351,503,624,454,skull,skull,tilt);
    c.save();c.globalCompositeOperation='lighter';
    const heartbeat=.48+.21*sin(t*3.12)+.18*power;
    light(c,cx,cy,77,'#ff2103',heartbeat);
    light(c,cx,cy,26,'#ff7b13',heartbeat+.14);
    light(c,cx,cy,7,'#ffdfa1',heartbeat+.21);
    c.translate(cx,neckY);c.rotate(tilt);c.scale(skull,skull);
    for(const side of [-1,1]){
      light(c,side*32,-177,44,'#ff4209',.22+.52*lift);
      light(c,side*32,-177,12,'#ffbd63',.42+.54*lift,.62);
    }
    c.restore();

    // A rotating ember gathers over the fingertips and sheds sparks as it rises.
    if(power>.001){
      c.save();c.globalCompositeOperation='lighter';
      light(c,fx,fy,99,'#f31b05',.95*flare);
      light(c,fx,fy,45,'#ff4e08',flare);
      c.translate(fx,fy);c.scale(.18+.82*flare,.18+.82*flare);
      for(let j=0;j<12;j++){
        const a=j*2.4+t*(j%2?2.23:-1.87),r=17+9*sin(j*4+t*2.3);
        c.save();c.rotate(a);c.scale(1,.48+.4*cos(t+j));
        c.globalAlpha=power*(.23+.34*(.5+.5*sin(j+t*3)));
        c.strokeStyle=j%2?'#ff8224':'#ff410d';c.lineWidth=1.3;
        c.beginPath();c.arc(0,0,r,.02,3.5);c.stroke();c.restore();
      }
      for(let i=0;i<26;i++){
        const u=phase(i*.618+t*(.7+i%5*.043));
        const a=t*3.6+2.4*i+3*u,r=10+22*u;
        c.globalAlpha=power*sin(u*PI);
        line(c,r*cos(a),r*sin(a)-u*u*36,-3*sin(a),cos(a)*3-6*u,'#ffa44a',1.5);
      }
      c.globalAlpha=power;
      light(c,0,0,17,'#ffeb99',.95);
      light(c,0,0,61,'#ff7823',.7,.052);
      c.restore();
    }

    light(c,wx-9,wy-34,76,'#1c0712',.68);
    // The fingers separate at y=758. Keep the knuckle web intact.
    c.save();c.translate(wx,wy);c.rotate(handAngle);
    const handSize=.23+.064*reach+.02*focus;
    c.scale(handSize,handSize);c.translate(-205,-542);
    function palm(u,v,w,h){
      c.drawImage(rig,u*scale,v*scale,w*scale,h*scale,u,v,w,h);
    }
    palm(20,514,390,249);
    const joints=[[90,31,122,31,90,866],[153,119,186,92,181,955],[215,187,244,189,249,1009],[272,245,306,272,345,949],[344,306,397,348,397,862]];
    for(let i=0;i<5;i++){
      const [pivot,left,right,tipLeft,tipRight,end]=joints[i];
      c.save();c.translate(pivot,758);
      const curl=.22+.13*sin(t*2.15-i*.53)-.14*lift+.11*cast;
      c.rotate((2-i)*.16*curl);
      c.scale(1,1-.55*curl);c.translate(-pivot,-758);
      c.beginPath();c.moveTo(left,758);c.lineTo(right,758);
      c.lineTo(tipRight,end);c.lineTo(tipLeft,end);c.closePath();c.clip();
      palm(20,758,390,251);c.restore();
    }
    c.restore();
    c.save();c.globalCompositeOperation='lighter';
    light(c,wx-26,wy-49,75,'#fc3906',.51*flare);
    for(let i=0;i<51;i++){
      const u=phase(i*.619+t*(.11+.017*(i%5))), a=387+i*137%492-72*u+14*sin(6*u+i),b=416-u*443;
      const s=.62+(i%4)*.31;
      c.globalAlpha=sin(PI*u)*(.46+.29*sin(37*i));
      line(c,a,b,s*1.9,s*3.2,'#ff7b27',s);
      if(i%3===1)disc(c,a,b,s*.93,'#ffd18a');
    }
    c.restore();c.restore();
  }




  // Craftydd • The Abovelands. The waterfall, wind and flock each have a
  // different speed. The near leaves tumble around two axes as they pass.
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
    const cols=far?30:15, w=flight.width/cols, h=w*8/9;
    const x=452-181*sin(a)/depth, y=162+47*near-16*cos(2*a)+14*sin(2*a)+3*sin(turn*10);
    const span=164/depth;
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
    const u=phase((t+6)/20), duckX=641-u*209;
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
    const x=returning?730-165*distance:565+165*distance;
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

  // COMP-RUN • The Final Curtain. The rig uses the theatre plate's 900 × 507 coordinates.
  // The runner pivots at the hips, knees, shoulder sockets, and back of the neck.
  const crFace=new Path2D('M630 119 Q639 89 675 80 Q718 57 752 81 Q786 98 775 143 L764 161 742 173 715 208 Q691 233 674 212 L662 185 650 163 Z');
  const crParts=[
    'M557 339 L566 333 567 344 554 340 536 353 527 359 541 355 535 368 550 357 549 361 569 351 581 347 581 338Z',
    'M578 322 L565 320 555 323 549 322 546 327 537 331 531 332 525 340 532 338 528 344 535 341 546 334 554 333 556 330 575 333Z',
    'M574 367 L560 362 551 367 546 374 539 376 538 382 532 385 539 398 549 391 557 387 568 380 575 375Z',
    'M549 385 L541 379 532 382 521 389 516 395 508 397 504 398 503 406 499 414 500 426 509 427 513 412 519 406 527 401 536 398 543 393Z',
    'M566 356 L582 359 591 360 604 365 611 372 613 376 606 385 593 384 588 378 575 378 567 373Z',
    'M600 374 L590 382 586 384 581 385 578 385 571 386 571 401 574 408 580 408 581 398 590 391 596 391 606 384 609 377Z',
    'M559 343 574 338 591 346 590 363 580 372 565 373 555 367 552 360Z',
    'M570 321 580 318 593 320 603 324 609 330 607 342 596 347 589 360 575 353 566 351 557 353 561 341 569 335 566 330Z',
    'M591 321 596 316 600 317 Q609 303 618 316 L619 325 616 324 613 330 603 330Z',
    'M600 330 Q604 324 612 331 L616 337 622 338 632 345 639 350 646 348 643 351 649 355 646 356 648 360 642 357 639 361 632 355 623 354 608 345 600 343Z'
  ].map(d=>new Path2D(d));
  function compRun(c,[theatre],t,focus) {
    const beat=phase((t-2.07)/6.6)*6.6;
    const lunge=cue(beat,.2,1.04,2.27)*.39+cue(beat,2.21,3.8,6.39);
    const look=sin(1.7*t), swing=sin(.96*t);
    const impact=cue(beat,2.75,3.01,3.54);
    c.fillStyle='#100207'; c.fillRect(430,-15,550,440);
    c.save();
    c.translate(171-7*swing-7*focus,-38+3*cos(t*.78)-2*impact);
    c.scale(.814,.814);
    const drawPlate=()=>c.drawImage(theatre,0,0,900,507);
    drawPlate();
    c.fillStyle='#190403'; c.fill(crFace);
    light(c,709,161,142,'#100205',.94);

    // Reconstruct the open span of the bridge behind the leaping silhouette.
    c.save();c.translate(574,363);c.rotate(-.3);c.scale(1,.62);
    const haze=c.createRadialGradient(0,0,0,0,0,136);
    haze.addColorStop(0,'#b21104');haze.addColorStop(.65,'#851005');
    haze.addColorStop(.78,'#840a06bf');haze.addColorStop(1,'#ba0d0300');
    c.fillStyle=haze;c.fillRect(-137,-137,274,274);c.restore();
    // Continue the balcony's gilded rail through the smoke.
    c.save();c.translate(561,336);c.rotate(.187);
    for(let i=0;i<3;i++){
      c.globalAlpha=.29;
      c.drawImage(theatre,theatre.naturalWidth*.722,theatre.naturalHeight*.575,
        theatre.naturalWidth*.064,theatre.naturalHeight*.252,-90+i*59,-59,60,127);
    }
    c.restore();
    light(c,605+21*swing,355,150,'#ee1505',.55,.8);
    for(let i=0;i<18;i++){
      const x=471+12*i,y=325+i*2.6;
      c.globalAlpha=.97*sin(PI*i/18);
      line(c,x,y+9,0,54,'#47070963',1.8);
      light(c,x,y,9,'#ff4c13',1);
      disc(c,x,y,1.6,'#ffa16a');
      line(c,x,y+5,13,2.6,'#ff3a23',1.8);
    }
    c.globalAlpha=1;
    // Sweep the mask forward and let the crown restrain the swing.
    const mx=718+11*look-25*lunge, my=146+6*swing+32*lunge-9*cue(beat,.63,1.39,1.95);
    c.save();c.translate(mx,my);
    c.rotate(-.094+.097*look-.235*lunge+.035*sin(t*4.27));
    const zoom=1.136+.041*focus+.336*lunge;
    c.scale(zoom,zoom);c.translate(-705,-146);
    c.save();c.clip(crFace);drawPlate();c.restore();
    c.globalCompositeOperation='lighter';
    light(c,743,146,44,'#ff2009',.24+.49*lunge);
    light(c,743,146,15,'#ff0804',.75);
    light(c,743,146,22+50*lunge,'#ff3211',.24+.42*lunge,.042);
    disc(c,743,146,2.35+lunge,'#ffefc6');
    c.restore();

    for(let i=0;i<35;i++){
      const u=phase(t*(.13+.012*(i%5))+i*.618);
      c.globalAlpha=sin(PI*u)*.66;
      const x=483+i*57%420-52*u+13*sin(t*.76+i);
      line(c,x,452-342*u,3,4+i%5,i%3?'#f73308':'#ffad64',1+i%2);
    }
    c.globalAlpha=1;
    for(let i=0;i<70;i++) {
      const u=phase(t*(.108+(i%3)*.066)+i*.3791);
      c.globalAlpha=sin(PI*u)*.65;
      const x0=524+(i*97%196-60)*(.4+u);
      const y0=423-u*(127+sin(i*11)*42);
      disc(c,x0,y0,.8+(i%3)*.5,i%4===0?'#ffb976':'#3b0206');
    }
    c.globalAlpha=1;
    light(c,501,409,127,'#f41404',.76);
    light(c,505,409,93,'#ff6428',.93);
    light(c,504,418,39,'#ffdf8b',.94);
    light(c,505,419,16,'#fff1bd',.94);
    light(c,763,416,92,'#ff5006',impact*.78);

    // A slow arc over the gap, then a compressed touchdown and a running exit.
    const elapsed=beat>4.8?beat-6.6:beat;
    const a=clamp(elapsed/2.9);
    const stride=elapsed<0?elapsed:max(0,elapsed-2.9);
    const x=554+189*a+stride*173;
    const compress=cue(beat,2.82,3.04,3.34);
    const flight=4*a*(1-a);
    const y=357-42*flight+15*compress-7*abs(sin(stride*6));
    if(x>298 && x<985){
      light(c,x+16,y-23,106,'#ff350b',.63,.71);
      light(c,x+26,y-41,57,'#ff621a',.5,.3);
      const angle=.115*sin(a*tau)+.11*compress;
      const run=sin(stride*6.3), step=sin(stride*6.3-.6)*min(1,abs(stride)*6);
      const plant=ease((a-.5)/.5), exit=ease(stride/.53);
      c.save();c.translate(x,y);c.scale(1.125,1.125);c.translate(-571,-363);
      function joint(px,py,turn){
        c.translate(px,py); c.rotate(turn); c.translate(-px,-py);
      }
      function limb(part){
        c.save();c.clip(crParts[part]);drawPlate();c.restore();
      }
      c.save();joint(569,365,-.47*flight-.43*plant+.55*run);
      limb(2);joint(540,387,.31*flight+.24*step);limb(3);c.restore();
      c.save();joint(571,364,-.40*flight+.47*plant-.63*run);
      limb(4);joint(604,376,.44*flight-1.39*plant+.86*exit+.28*step);limb(5);c.restore();
      limb(6);
      c.save();joint(571,358,angle);
      c.save();joint(574,327,.18*flight-.16*plant+.47*step);limb(1);c.restore();
      c.save();joint(573,344,.15*sin(5.2*t)+.09*flight);limb(0);c.restore();
      limb(7);
      c.save();joint(599,323,-.18*flight+.12*plant);limb(8);
      c.strokeStyle='#ffab86'; c.lineWidth=1.2;
      c.beginPath();c.moveTo(600,317);c.quadraticCurveTo(612,302,619,320);c.stroke();c.restore();
      c.save();joint(605,335,-.53*flight+.31*plant-.59*step);limb(9);c.restore();
      c.restore();c.restore();
    }
    // Two short fans of burning masonry follow the takeoff and landing.
    for(let i=0;i<80;i++){
      const fromRight=i>55;
      const u=phase((beat-(fromRight?2.68:-.18)-i*.193%1.27)/6.6)*6.6/1.84;
      if(u>=1)continue;
      c.globalAlpha=.92*(1-u*u);
      const x0=(fromRight?773:503)+u*(i*139%271-125);
      const y0=424-u*(158+i*91%290)+305*u*u;
      line(c,x0,y0,(x0-(fromRight?773:503))*.047,(610*u-158-i*91%290)*.021,i%3?'#ff9431':'#ffed98',1+i%3*.75);
    }
    c.globalAlpha=1;
    for(let i=0;i<4;i++){
      const x0=[410,441,826,860][i], lean=16*sin(t*.86+i*.95)-14;
      line(c,x0,0,lean,530,'#090203ce',i===2?6:3);
      line(c,x0-2,0,lean,530,'#fd572437',1);
    }
    const shadow=c.createLinearGradient(0,388,0,505);
    shadow.addColorStop(0,'#10020700'); shadow.addColorStop(1,'#100207');
    c.fillStyle=shadow; c.fillRect(335,355,600,153);
    c.restore();
  }

  // KURE • After hours at the mill. The van's parallax, lamps, rain and
  // distant mill windows all live in different depth planes.
  const van = new Path2D('M351 509 L355 482 365 466 373 431 370 417 379 405 386 376 517 327 624 346 625 424 611 438 618 452 609 470 555 529 536 556 421 556 Z');
  function kure(c,[mill],t,focus) {
    const swing=sin(t*.73);
    const power=1-.68*cue(t%10,3.1,3.35,3.85)-.38*cue(t%10,4,4.13,4.48);
    c.fillStyle='#140f0c'; c.fillRect(0,0,900,300);
    c.save(); c.translate(217+5*swing,-52); c.scale(.765,.765);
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
      line(c,x,p*432-33,-3-i%4,11+3*(i%5),i%4?'#e4dec326':'#fee5c355',i%4?1.2:2);
    }
  }

  // Velmora Manager • An interception at Bellacosta. Fly in a banked arc
  // around the match ball, while the opposing rider trails behind.
  function manager(c,[field,player,rival,ball],t,focus) {
    const bank=sin(t*1.31), dive=sin(t*.89-.85);
    c.drawImage(field,-48+13*sin(t*.65),-120-9*dive,1000,562);
    light(c,673,105,328,'#f6c273',.18);
    const mainX=711+21*dive-8*focus, mainY=153-19*bank+4*cos(2.6*t);
    c.save();
    c.globalAlpha=.87;
    sprite(c,rival,801-36*sin(.87*t),108+39*sin(t*1.06+.32),111,-.17*cos(t*1.06));
    c.restore();
    for (let i=0;i<8;i++){
      const u=phase(t*.72+i*.618);
      line(c,mainX+81+230*u,mainY+25+(i*47)%64,49+73*u,-6+4*bank,'#f0f7ffd1',1+i%3);
    }
    light(c,mainX+16,mainY+28,170,'#032250',.5,.72);
    sprite(c,player,mainX,mainY,214+9*bank+17*focus,.095*cos(1.31*t)+.055*dive);
    const p=t*1.31-.49;
    const size=69+12*dive+5*focus;
    const bx=mainX-137-12*cos(p), by=174-49*sin(p);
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
      const x=247+710*p-25*i, y=103-64*p+12*sin(t*.55+i)+9*i;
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

  const directions={
    morogue: [morogue, ['morogue','uncrowned'],598,393,1.5],
    craftydd:[abovelands,['abovelands','thirteenth'],450,505,2.88],
    kure:[kure,['kure'],568,371,1.45],
    'velmora-tales':[velmoraTales,['velmora-tales'],611,342,4.3],
    moratales:[moratales,['moratales','bernard','duck'],610,299,13.45],
    manager:[manager,['manager','player','rival','quaffle'],679,384,1.38],
    'comp-run':[compRun,['comp-run'],683,385,2.07]
  };
  const media=window.RoyalMixer?.motion || matchMedia('(prefers-reduced-motion: reduce)');
  const bank=new Map();
  function prepare(key){
    if(!bank.has(key)){
      const loaded=Promise.all(directions[key][1].map(async name=>{
        // Drawing this very large WebP from an Image can synchronously decode
        // it again on first use. Decode the original bytes off the UI thread.
        if(name==='thirteenth'&&window.createImageBitmap){
          try{
            const response=await fetch(panSources[name]);
            if(response.ok)return await createImageBitmap(await response.blob());
          }catch{/* Fall back to the normal same-origin image path. */}
        }
        const image=new Image();
        image.src=panSources[name];
        await image.decode();
        return image;
      })).catch(error=>{
        // A failed decode from a previous visit must not evict a newer one.
        if(bank.get(key)===loaded)bank.delete(key);
        throw error;
      });
      bank.set(key,loaded);
    }
    return bank.get(key);
  }
  const active=()=>!media.matches&&!document.hidden&&document.documentElement.dataset.repoPortalVisible!=='false'&&
    !document.getElementById('account-menu')?.hasAttribute('data-royal-covered');
  const visible=button=>active()&&button.isConnected&&!button.closest('[inert],[hidden],dialog:not([open])')&&button.matches(':hover');
  let warming=null;
  async function warmShelf(){
    const fold=document.querySelector('#launcher-library-panel:not([hidden]) .pa-fold');
    if(!active()||!fold||fold.closest('dialog:not([open])')||warming?.fold===fold)return;
    const visit={fold};
    warming=visit;
    // Decode at most two normal scenes at a time. Craftydd's 128 MiB flight
    // sheet is only needed on actual hover, during the initial foil glint.
    const queue=[...fold.querySelectorAll('.pan-volume')].map(b=>b.dataset.title)
      .filter(key=>key!=='craftydd'&&Object.hasOwn(directions,key));
    while(queue.length&&warming===visit&&active()&&fold.isConnected){
      await Promise.allSettled(queue.splice(0,2).map(prepare));
      // Let the first pair and the opening shelf paint before warming more.
      // A real hover calls prepare directly, even if this queue is waiting.
      if(queue.length&&window.requestIdleCallback&&warming===visit){
        await new Promise(resolve=>requestIdleCallback(resolve,{timeout:150}));
      }
    }
  }
  let hovered, target, frameId=0, generation=0;
  function stop(){
    ++generation;
    cancelAnimationFrame(frameId);
    frameId=0;
    target?.classList.remove('is-playing','is-glinting');
    target=null;
  }
  async function play(button) {
    if(!button||target===button||!visible(button))return;
    const key=button.dataset.title;
    const playable=()=>key==='craftydd'||button.getAttribute('aria-pressed')==='true';
    if(!Object.hasOwn(directions,key)||!playable())return;
    stop();
    target=button;
    const flight=key==='craftydd';
    const reveal=performance.now()+(flight?1000:0);
    if(flight)button.classList.add('is-glinting');
    const token=generation,[painter,,cx,h,cue]=directions[key];
    const ready=()=>token===generation&&visible(button)&&playable();
    let images;
    try{images=await prepare(key);}catch{if(token===generation)stop();return;}
    if(!ready()){if(token===generation)stop();return;}
    const canvas=button.querySelector('canvas'),ctx=canvas?.getContext('2d',{alpha:false});
    if(!ctx){stop();return;}
    const dpr=Math.min(2,Math.max(1.5,devicePixelRatio||1));
    const width=Math.round(504*dpr),height=Math.round(500*dpr);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    const start=performance.now();
    let last=-100;
    function frame(t){
      if(!ready()){if(token===generation)stop();return;}
      frameId=requestAnimationFrame(frame);
      if(t-last<1000/36-1||(last>=0&&t<reveal))return;
      last=t;
      // Give the embroidery or the side print one second of reflected light.
      const elapsed=max(0,(t-max(start,reveal))*.001);
      const focus=ease(elapsed/.98),depth=key==='craftydd'?1:1+.028*focus+.008*sin(elapsed*.83);
      const dx=key==='craftydd'?0:5*sin(elapsed*.66);
      const scale=canvas.height/h*depth;
      ctx.save();
      ctx.setTransform(scale,0,0,scale,canvas.width*.5-(cx+dx)*scale,canvas.height*.5-h*.5*scale);
      ctx.imageSmoothingQuality='high';
      painter(ctx,images,elapsed+cue,focus);
      ctx.restore();
      if(!button.classList.contains('is-playing')){
        if(flight)button.style.setProperty('--glint-left',max(0,reveal-performance.now())+'ms');
        button.classList.add('is-playing');
      }
    }
    frame(start);
  }
  function leave(){hovered=null;stop();}
  function syncShelf(){
    if(active()&&document.querySelector('#launcher-library-panel:not([hidden]) .pa-fold')){
      warmShelf();
      return;
    }
    leave();
    warming=null;
    bank.get('craftydd')?.then(([,sheet])=>sheet.close?.(),()=>{});
    bank.clear();
    valley=vapour=null;
    for(const canvas of document.querySelectorAll('#launcher-library-panel .pan-volume canvas')){
      if(canvas.width!==1||canvas.height!==1)canvas.width=canvas.height=1;
    }
  }
  function updateDetails(){
    const bar=document.querySelector('#launcher-library-panel .pa-bar');
    if(!bar?.dataset.game)return;
    const id=bar.dataset.game;
    const played=window.repoAccount?.state?.social?.activity?.find(row=>row.game===id)?.played_ms;
    const activity=bar.querySelector('.pa-activity'),awards=bar.querySelector('.pa-achievements');
    if(activity){
      activity.hidden=played==null||!Number.isFinite(Number(played));
      if(!activity.hidden)activity.textContent=(Number(played)/3600000).toFixed(1)+' hrs';
    }
    if(awards){
      const summary=window.repoAchievementState?.summary(id);
      awards.hidden=!summary?.loaded||!summary.total;
      if(!awards.hidden){
        awards.textContent=summary.unlocked+' / '+summary.total;
        awards.setAttribute('aria-label',summary.unlocked+' of '+summary.total+' achievements unlocked');
      }
    }
  }
  document.addEventListener('pointerover',event=>{
    const button=event.target.closest?.('#launcher-library-panel .pan-volume');
    if(!button||button===hovered||event.pointerType==='touch'||!visible(button))return;
    hovered=button;
    play(button);
  });
  document.addEventListener('pointerout',event=>{
    if(hovered&&hovered.contains(event.target)&&!hovered.contains(event.relatedTarget))leave();
  });
  document.addEventListener('pointercancel',leave);
  window.addEventListener('repo-library-selection',()=>{
    updateDetails();
    if(hovered)play(hovered);
    warmShelf();
  });
  for(const event of ['repo-account-state','repo-achievement-state'])window.addEventListener(event,updateDetails);
  media.addEventListener('change',syncShelf);
  window.addEventListener('blur',leave);
  document.addEventListener('visibilitychange',syncShelf);
  window.addEventListener('repo-library-visibility',syncShelf);
  window.addEventListener('repo-account-cover',syncShelf);
  window.addEventListener('repo-launcher-portal-visibility',syncShelf);
  document.documentElement.dataset.repoPanorama='1';
  dispatchEvent(new Event('repo-panorama-ready'));
})();
