// Sprout backgrounds for Design and new tabs. No external resources.

(() => {
  'use strict';
  const WIDTH = 1440;
  const HEIGHT = 804;
  const controllers = new WeakMap();
  const { sin, cos, PI } = Math;


  function* createAurora(w,h) {
   const {sin,cos,abs,exp,PI,min,max,pow}=Math;
   let seed=2469;
   function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
   const stars=Array.from({length:470},()=>[rand()*w,rand()*h,rand(),rand()*11]);
   const texture=typeof OffscreenCanvas==='function' ? new OffscreenCanvas(256,512) : document.createElement('canvas');
   texture.width=256;texture.height=512;
   // The launcher uses a small preview. Avoid float16 conversions for every
   // strip, especially on Windows systems rendering the UI in software.
   const g=texture.getContext('2d');
   for(let j=0;j<256;j++){
     let a=j/255,color=(i)=>'rgba('+[Math.round(162-148*a),Math.round(255-17*a),Math.round(80+143*a),i]+')';
     const c=g.createLinearGradient(0,0,0,512);
     for(const [y,b] of [[0,0],[.12,.002],[.33,.012],[.51,.045],[.64,.105],[.72,.24],[.785,.56],[.809,.97],[.822,.88],[.84,.43],[.87,.15],[.95,.016],[1,0]])c.addColorStop(y,color(b));
     g.fillStyle=c;g.fillRect(j,0,1,512);if(j%32===31)yield;
   }
   // This source is immutable. Drawing the same bitmap avoids consulting
   // another live canvas for each of the 1,025 strips in every frame.
   const tex=texture.transferToImageBitmap?.() || texture;
   const grain=Array.from({length:1400},()=>rand()*.45+.55);
   function halo(c,x,y,r,col,v){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.globalAlpha=v;c.fillRect(x-r,y-r,r*2,r*2)}
   // Static geometry is shared across the life of this scene.
   const layers=[450,350].map(N=>Array.from({length:N},(_,j)=>{
     const p=j/(N-1), x=-60+p*(w+120), dx=x-w*.5;
     return {
       q:p*6.283185, x, d:abs(dx/(w*.5)), edge:1-exp(-dx*dx/185000),
       bias:exp(-pow(dx/430,6))*.99
     }
   }))
   function curtain(c,t,layer){
     const l=layer, travel=t*.22, bend=.7*sin(t*.31+l);
     const trace=new Path2D(),tint=sin(travel*.67)*.45;
     const lines=layers[l];
     for(let j=0;j<lines.length;j++){
      const {q,x,d,edge,bias}=lines[j];
      let y=l ? h-62-195*d*d+85*cos(q*1.63+.32-bend*.62)+32*sin(q*3.6+travel*.6)+24*cos(travel*1.27+q)
              : h-113-349*d*d+60*sin(q*1.89-.95+bend*.72)+33*sin(4.15*q-.8+travel*.62)*d+20*sin(q*1.15+travel);
      y+=max(0,601-y)*bias;
      let focus=.62+.31*sin(q*3.8+travel+l)+.11*cos(10*q+.42*travel);
      let len=303+247*focus+58*sin(q*10+travel)+22*cos(q*24-travel*.5)+grain[j]*32;
      let col=Math.round(22+210*(.45+.34*sin(q*.98-3.2+tint)+.11*sin(q*3+travel*.3)));
      let intensity=(.044+.061*focus)*(.31+.98*edge)*(l?.55:1)*2.55;
      let width=6.8+3.2*focus;
      c.globalAlpha=intensity*grain[j];
      c.drawImage(tex,col,0,1,512,x-width/2,y-len*.81,width,len)
      if((j%2===0)&&!l){c.globalAlpha=intensity*.86*grain[j];c.drawImage(tex,col,0,1,512,x,y-len*.93,1.35,len*1.15)}
      j===0?trace.moveTo(x,y):trace.lineTo(x,y)
     }
     c.lineWidth=.85;c.globalAlpha=l?.045:.14;c.strokeStyle='#a6fcca';c.stroke(trace)
   }
   return function(ctx,t,top=0,bottom=h){
    ctx.save()
    const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#031715');bg.addColorStop(.65,'#062720');bg.addColorStop(1,'#041814');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
    halo(ctx,556+130*sin(.22*t),68,656,'#1d6141',.37)
    halo(ctx,1400,390,495,'#08615a',.28)
    ctx.globalCompositeOperation='lighter'
    ctx.save();ctx.transform(1,0,-.16,1,76,0);curtain(ctx,t,1);curtain(ctx,t,0);ctx.restore()
    for(let [x,y,a,ph] of stars){
     const py=y-5*cos(t*.17+a*11);
     if(py<top-10||py>bottom+10)continue;
     let lum=(.58+.4*sin(t*(a*.6+.42)+ph))*a,px=x+8*sin(t*.13+ph)
     const color=a>.81?'#aeffba':'#b4ffe1'
     if(a>.958)halo(ctx,px,py,9,a>.985?'#c9ff8a':'#86ecd1',lum*.2)
     ctx.globalAlpha=lum*.84;ctx.fillStyle=color;let s=1.1*a+.5;ctx.fillRect(px-s/2,py-s/2,s,s)
     if(a>.984){ctx.globalAlpha=.34*lum;ctx.fillRect(px-.45,py-4,.9,8);ctx.fillRect(px-3,py-.45,6,.9)}
    }
    ctx.restore()
   }
  }

  function* createFern(w,h){
   const {abs,PI,sin,cos,atan2,pow,min,max,exp}=Math, TAU=PI*2
   let seed=350091
   const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)*2.3283064365386963e-10
   const leafs=[], stems=[], swatch=(W,H,k=1)=>{
    const s=document.createElement('canvas');s.width=W*k;s.height=H*k
    const g=s.getContext('2d');g.scale(k,k);return g
   }
   const grad=(c,x,y,dx,dy,colors)=>{
    const g=c.createLinearGradient(x,y,dx,dy)
    colors.forEach((co,i)=>g.addColorStop(i/(colors.length-1),co));return g
   }
   const glow=(c,x,y,d,hue,al)=>{
    let g=c.createRadialGradient(x,y,0,x,y,d)
    g.addColorStop(0,hue);g.addColorStop(.5,hue+'52');g.addColorStop(1,hue+'00')
    c.save();c.fillStyle=g;c.globalAlpha*=al;c.fillRect(x-d,y-d,2*d,2*d);c.restore()
   }
   const bg=swatch(1440,804)
   bg.fillStyle=grad(bg,0,0,1200,770,['#0e3427','#09291e','#051c17','#082a22']);bg.fillRect(0,0,1440,804)
   for(let [x,y,d,col,a] of [[160,336,410,'#007960',.35],[1019,-20,460,'#047756',.23],[429,25,460,'#36742f',.24],[193,680,340,'#5cf42b',.12],[1440,79,380,'#229d88',.26],[900,773,786,'#00110e',.77],[1360,756,425,'#007357',.2]])glow(bg,x,y,d,col,a)
   for(let i=0;i<90;i++){
    const x=random()*1500,y=random()*900
    if(x>355&&x<1067)continue
    glow(bg,x,y,random()*90+5,random()<.54?'#73ee83':'#3ab47b',.06*random())
   }
   for(let j=0;j<100;j++){
    let x=70+random()*1450,dy=80+random()*630,width=90*random()+7
    bg.beginPath();bg.moveTo(x,0);bg.lineTo(x+width,0);bg.lineTo(x-360+width,dy);bg.lineTo(x-360,dy)
    bg.fillStyle=grad(bg,0,0,0,dy,['#87ffb108','#8cff9f00'])
    bg.globalAlpha=.28;bg.fill()
   }
   bg.globalAlpha=1
   function blade(cool,curvature,variant,side){
    // Cache individual shaded, lobed pinnae for articulated movement.
    const g=swatch(188,86,1.35)
    g.translate(7,45)
    const W=167,bend=curvature*14
    const shape=t=>14.3*pow(max(0,sin(PI*pow(t,.78))),.71)*(1.28-.59*t)
    const spine=t=>bend*t+sin(t*PI)*curvature*14 - (t>.77?12*variant*pow((t-.77)/.23,2):0)
    const main=new Path2D()
    main.moveTo(-4,0)
    for(let a of [-1,1]){
     for(let j=0;j<=170;j++){
      const t=a<0?j/170:1-j/170
      const serr=1-pow(abs(cos(t*PI*12+a*.52)),5)*.116
      let width=shape(t)*(a<0?1.04:.86)*serr*(1+.06*sin(t*15+side))
      main.lineTo(t*W+sin(t*PI)*.84*sin((t*PI*12+a*.52)*2),spine(t)+width*a)
     }
    }
    main.closePath()
    g.save();g.clip(main)
    g.fillStyle=grad(g,0,0,W,0,cool?['#085e47','#067251','#0b8062','#2bbe8a']:['#186833','#368134','#67b232','#bcf84c']);g.fillRect(-6,-43,188,86)
    const lower=new Path2D();lower.moveTo(-4,0)
    for(let j=0;j<=60;j++){let t=j/60; lower.lineTo(W*t,spine(t))}
    lower.lineTo(W,50);lower.lineTo(-5,50);lower.closePath()
    g.fillStyle=grad(g,0,0,W,0,['#001f1aed','#0031249f','#06291841']);g.fill(lower)
    g.lineWidth=.68
    for(let j=0;j<12;j++){
     const t=.015+j*.075
     for(let a of [-1,1]){
      const b=min(1,t+.178+random()*.06)
      g.beginPath();g.moveTo(W*t,spine(t));g.quadraticCurveTo(W*t+10,spine(t)+a*shape(t)*.98,W*b,spine(b)+a*shape(b)*1.21)
      g.strokeStyle=a<0?'#eeffbf47':'#eaffb22f';g.stroke()
     }
    }
    g.strokeStyle=grad(g,0,0,W,0,['#f3ffae66','#edffbe33','#eaff9c00']);g.lineWidth=1.2;g.stroke(lower)
    g.fillStyle=grad(g,0,0,W,0,['#021f19ae','#02231c00','#001f1600']);g.fillRect(-6,-43,188,86)
    g.strokeStyle=grad(g,0,0,W,0,['#d3ff8322','#d3ff8354','#f5ffd7af']);g.lineWidth=1.65;g.stroke(main)
    g.globalAlpha=.55
    g.fillStyle=grad(g,18,-5,155,8,['#02221150','#89fad700','#fdffc139','#020d2200'])
    g.fillRect(-6,-43,188,86)
    g.restore()
    return g.canvas
   }
   for(let k=0;k<20;k++){leafs.push(blade(k>=10,(k%10-4.5)/5,random(),random()*6));yield;}
   const black=[];for(const leaf of leafs){
    let g=swatch(leaf.width,leaf.height)
    g.drawImage(leaf,0,0)
    g.globalCompositeOperation='source-in';g.fillStyle='#032017';g.fillRect(0,0,leaf.width,leaf.height);black.push(g.canvas);yield;
   }
   function stem(pts,n,width,col,a,phase,skew,pitch){
    const p=(j,k)=>pts[2*j+k]
    const get=(t,k)=>{
     const u=1-t
     return u*u*u*p(0,k)+3*u*u*t*p(1,k)+3*u*t*t*p(2,k)+t*t*t*p(3,k)
    }
    const seq=[],axisX=new Float64Array(71),axisY=new Float64Array(71);
    for(let j=0;j<n;j++){
     for(let sign of [-1,1]){
      let raw=(j+.12+random()*.27+(sign+1)*.14)/n,t=1-pow(1-raw,1.28)
      const len=(.94+random()*.12)*width*(j==0?.61:.87+.17*sin(4*t))*pow(1-t,.45)*(1+skew*sign*sin(4.3*t+1))
      seq.push({t,sign,len,angle:1.08-.48*t+.24*sin(PI*t)+random()*.12+pitch+sign*.1,aspect:.8+.36*random(),shade:(.47+.52*random())*(sign<0?.73:1),idx:10*col+Math.floor(random()*10)})
     }
    }
    stems.push((c,tm)=>{
     const wind=sin(tm*.61+phase)+.36*sin(tm*1.4+.71*phase)
     const sway=cos(tm*.87+phase)*width*.041;
     const position=t=>[get(t,0)+t*t*wind*width*.065+2*t*sin(6*t+tm),get(t,1)+t*t*sway]
     const tip=position(1),base=position(0)
     const sun=.5+.36*sin(tm*.44+phase)
     // Both passes trace the exact same stem in a frame.
     for(let j=0;j<=70;j++){
      const t=j/70;
      axisX[j]=get(t,0)+t*t*wind*width*.065+2*t*sin(6*t+tm);
      axisY[j]=get(t,1)+t*t*sway;
     }
     const drawaxis=()=>{for(let j=0;j<70;j++){
      c.beginPath();c.moveTo(axisX[j],axisY[j]);c.lineTo(axisX[j+1],axisY[j+1]);c.lineWidth=(.34+width*.017*(1-j/70));c.stroke()
     }}
     c.save()
     c.lineCap='round';c.globalAlpha=a*.54;c.strokeStyle=col?'#65dbad':'#b8f14d'
     drawaxis()
     for(let o of seq){
      let {t,sign,len,angle,aspect,shade,idx}=o
      let [x,y]=position(t),[xx,yy]=position(t+.002)
      c.save();c.translate(x,y)
      let v=sin(phase+t*10-tm*.91)+.35*cos(phase+t*20-tm*1.46)
      c.rotate(atan2(yy-y,xx-x)+sign*angle+.044*v*(.25+t))
      c.scale(1,sign)
      const swept=exp(-(((t-sun)*7)**2))
      c.globalAlpha=a*min(1,shade+.13*swept)
      const radiance=a>.62
  
      let dy=86*(len/167)*aspect*(1+.08*sin(t*8-tm*.73+phase))
      const pic=leafs[idx]
      if(radiance){
       c.globalAlpha=min(1,a*.72)
       c.drawImage(black[idx],-7*len/167,-45*dy/86,188*len/167,dy)
       c.globalAlpha=min(1,a*(shade+.16+.17*swept))
      }
      c.drawImage(pic,-7*len/167,-45*dy/86,188*len/167,dy)
      if(len>82&&radiance&&idx%5===3&&sign>0){
       const ix=len*.51,iy=(idx%10-4.5)*dy/20
       const bead=1.75+.007*len
       c.globalAlpha=.6
       let reflection=c.createRadialGradient(ix+.38*bead,iy+.46*bead,0,ix,iy,bead)
       reflection.addColorStop(0,'#deffd7');reflection.addColorStop(.54,'#79bf9459');reflection.addColorStop(.85,'#052e20');reflection.addColorStop(1,'#113b24')
       c.fillStyle=reflection;c.beginPath();c.arc(ix,iy,bead,0,TAU);c.fill()
       c.globalAlpha=.57+.41*sin(tm*1.2+idx+5*t);c.fillStyle='#e8ffde';c.beginPath();c.arc(ix-.32*bead,iy-.25*bead,.3*bead,0,TAU);c.fill()
      }
      c.restore()
     }
     c.globalAlpha=a*.69;c.strokeStyle=grad(c,...base,...tip,col?['#095743','#56be91','#a4ffb4']:['#15502d','#8cca3a','#cff699'])
     drawaxis()
     if(a>.61){
      for(let k=0;k<2;k++){
       let spot=(1-tm/13+phase+k*.5)%1;if(spot<0)spot+=1;
       let [x,y]=position(spot),pulse=sin(spot*PI)
       glow(c,x,y,34, col?'#2bfda9':'#bcf871',pulse*.28)
       c.globalAlpha=pulse*.92;c.fillStyle=col?'#baffe6':'#efff71'
       c.beginPath();c.arc(x,y,2.1-spot*.85,0,TAU);c.fill()
      }
     }
     c.restore()
    })
   }
   stem([-170,656,118,349,32,155,256,-89],23,170,1,.22,1,.27,0)
   stem([1600,292,1180,580,1325,685,983,870],22,171,1,.31,2,.17,-.12)
   stem([488,990,458,800,329,794,630,643],16,121,1,.29,3,.24,.11)
   stem([1175,-150,1030,23,1021,59,839,150],14,94,0,.29,3.3,.08,-.07)
   stem([13,921,69,469,431,423,240,129],26,206,0,.9,1.5,.175,-.11)
   stem([1660,189,1446,-54,1088,146,1145,483],24,207,1,1,4.2,.16,-.09)
   stem([388,965,211,730,86,813,-121,516],18,158,1,.78,4.1,.06,0)
   stem([1540,375,1362,475,1454,620,1279,710],15,117,0,.75,6,.2,-.1)
   const particles=Array.from({length:222},()=>[random()*1440,random()*890,random()*TAU,random(),random()])
   return function paintFern(ctx,t){
    ctx.save();ctx.scale(w/1440,h/804)
    ctx.drawImage(bg.canvas,0,0)
    for(let stem of stems)stem(ctx,t)
    glow(ctx,289,319+171*cos(t*.45),215,'#aff253',.075)
    glow(ctx,1170,214+129*sin(t*.42),188,'#33ffd0',.074)
    for(let [x0,y0,phi,g,r] of particles){
     const x=x0+12*sin(t*.33+phi)+8*sin(t*.71+phi),y=(y0-(3+7*r)*t%890+890)%890-42,u=(sin(t*(.7+r*.7)+phi)+1)/2
     let a=u*(g*.77+.19)*(.45+.55*min(1,max(0,(abs(x-720)-265)/144)))
     if(g>.71)glow(ctx,x,y,8+12*g,g<.82?'#71ffa3':'#deff67',a*.48)
     ctx.globalAlpha=a;ctx.fillStyle=g<.82?'#bbffaf':'#e4fa84';ctx.beginPath();ctx.arc(x,y,.42+1.36*g,0,TAU);ctx.fill()
     ctx.globalAlpha=1
    }
    glow(ctx,68,784,208,'#031813',.92)
    glow(ctx,1403,26,183,'#041c13',.84)
    glow(ctx,1389,784,127,'#011b14',.8)
    glow(ctx,55,41,168,'#041e17',.62)
    ctx.restore()
   }
  }

  function* createRidge(w,h,resolution) {
   const {abs,cos,sin,exp,PI,min,max,pow,floor}=Math
   let seed=884;function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
   const rands=Array.from({length:15120},rand)
   const specks=Array.from({length:190},()=>[rand()*w,rand(),rand(),rand()*19])
   const oct=(n)=>{let f=n-floor(n),j=3000+floor(n);return rands[j]*(1-f)+rands[j+1]*f}
   function noise(x,k){return x<0?noise(x+120,k):oct(x/159+k)*44+oct(x/71+k*11)*26+oct(x/27+k*41)*17+oct(x/6+k*22)*5+oct(x/2+k*57)*3-46}
   function ridge(x,j){
    let pp=x/w,base=[525,581,629,683,740,816][j],e=abs(pp-.51)*2;
    return base-(236+26*sin(j*2.2))*pow(e,1.67)+34*sin(x*.006+j*2.55)+18*sin(x*.011+j*1.4)+noise(x,j*4+1)*(1-j*.052)
   }
   function circle(ctx,x,y,s,c,alpha){ctx.fillStyle=c;ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(x,y,s,0,PI*2);ctx.fill()}
   function halo(ctx,x,y,r,c,v){let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c+'00');ctx.globalAlpha=v;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
   function layer(width,height,scale=resolution){let cv=document.createElement('canvas');cv.width=width*scale;cv.height=height*scale;let p=cv.getContext('2d');p.scale(scale,scale);return [cv,p]}
   function tree(path,x,y,s,n){
    const q=1.85+rands[n]*2.2
    path.moveTo(x,y-s)
    for(let sign of [-1,1]){
     path.lineTo(x,y-s);let px=x,py=y-s;
     for(let j=1;j<11;j++){
      let f=j*.089,dist=sign*s*.165*f,dy=y-s*(1-f);
      path.lineTo(x+dist*(.7+.5*rands[n+j]),dy+s*.032);
      path.lineTo(x+dist*.41,dy-s*.016);
     }
     path.lineTo(x+sign*s*.025,y+3);path.lineTo(x,y+7)
    }
    path.closePath()
   }
   const screens=[]
   const colors=['#1d5946','#194638','#0e392e','#092e27','#05241e','#031814']
   for(let j=0;j<6;j++){
    // Crop the transparent upper portion of each cached mountain layer.
    const top=150+j*34;
    const [cv,p]=layer(w,h-top);
    p.translate(0,-top);
    const path=new Path2D();path.moveTo(-2,h);
    for(let x=-2;x<=w+3;x+=2)path.lineTo(x,ridge(x,j))
    path.lineTo(w+4,h+4);path.closePath()
    const gradient=p.createLinearGradient(0,240+j*50,0,h);
    gradient.addColorStop(0,colors[j]);gradient.addColorStop(1,j<3?'#08231d':'#021913');p.fillStyle=gradient;p.fill(path)
    p.save();p.clip(path)
    // The same terrain samples describe all 24 contours on this layer.
    const rows=[];
    for(let x=-4;x<w+8;x+=4){const y=ridge(x,j);rows.push([x,y,ridge(x*.87+61,j)-y])}
    yield;
    for(let k=1;k<25;k++){
     if(k%4===0)yield;
     const mix=(1-exp(-k*.068))*.96;
     const contour=new Path2D();for(const [x,R,delta] of rows){let y=R+k*(5.5+j*.2)+delta*mix;
      if(x===-4)contour.moveTo(x,y);else contour.lineTo(x,y)}
     p.strokeStyle='#a8ffad';p.lineWidth=.72;p.globalAlpha=.096*exp(-k*.125);p.stroke(contour)
    }
    p.restore()
    if(j>1){
     let fir=new Path2D(),trees=0;
     p.fillStyle=colors[j];
     for(let x=-6;x<w+30;){
      if(trees++===48){p.fill(fir);fir=new Path2D();trees=1;yield;}
      const sz=(j===2?12:j===3?28:j===4?55:100)*(.19+rand()*.79)*(.62+.38*cos(.02*x+6*j)**2)*(.81+abs(x/w-.5))
      tree(fir,x,ridge(x,j)+1,sz,floor(rand()*12000));x+=sz*(.08+.14*rand())
     }
     p.fill(fir)
    }else{
     p.lineWidth=.85;p.strokeStyle='#8feaab58';p.stroke(path)
    }
    screens.push({cv,top});yield;
   }
   const [sky,p]=layer(w,h)
   let grad=p.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#031715');grad.addColorStop(.24,'#0d352e');grad.addColorStop(.7,'#175240');grad.addColorStop(1,'#032018')
   p.fillStyle=grad;p.fillRect(0,0,w,h);halo(p,608,244,535,'#041c18',.8);halo(p,1150,280,292,'#4bae83',.28)
   for(let i=0;i<700;i++){circle(p,rand()*w,rand()*450,.22+rand()*.71,'#d0ffe7',rand()*.44)}
   const x0=1148,y0=175
   halo(p,x0,y0,93,'#c4ffb5',.095)
   for(let rad of [40,49,71,95]){
    p.strokeStyle='#c6ffc59e';p.lineWidth=.8;p.globalAlpha=(110-rad)*.0042;p.beginPath();p.arc(x0,y0,rad,0,PI*2);p.stroke()
   }
   p.globalAlpha=.92;p.beginPath()
   p.arc(x0,y0,29,.17*PI,1.45*PI)
   p.bezierCurveTo(x0-24,y0-8,x0-8,y0+20,x0+25,y0+14.8)
   p.closePath();p.fillStyle='#d4ffd3';p.fill()
   const [mist,mc]=layer(720,94,1)
   for(let q=0;q<67;q++){
    mc.save();mc.translate(72+rand()*570,40+rand()*20);mc.scale(1,.06+rand()*.18);
    halo(mc,0,0,30+rand()*86,'#b0ffda',.2);mc.restore()
   }
   return (ctx,t)=>{
    ctx.save();ctx.drawImage(sky,0,0,w,h)
    for(let j=0;j<6;j++){
     ctx.globalAlpha=1;const {cv,top}=screens[j];ctx.drawImage(cv,0,top,w,h-top);
     if(j>3)continue
     for(let k=0;k<4;k++){
       let d=sin(t*.15+j*2+k)*78,px=640*k-590-j*33+d,py=ridge(px+360,j+1)-97+11*sin(t*.24+k)
       ctx.globalAlpha=.19+j*.021;ctx.drawImage(mist,px,py,859,126)
     }
    }
    const middle=ctx.createRadialGradient(720,380,40,720,380,522);middle.addColorStop(0,'#031d19cc');middle.addColorStop(.45,'#031b178a');middle.addColorStop(1,'#031b1700');ctx.fillStyle=middle;ctx.globalAlpha=1;ctx.fillRect(0,0,w,h)
    for(let i=0;i<5;i++){
     let x=((t*10+258+i*39)%1810)-116,y=242-63*sin((x+78)*.004)+30*sin(.7*i)+8*cos(i*1.3+t*.46);
     const flap=sin(4.1*t+i*3.6),size=[.7,1.05,.69,.91,.52][i]
     ctx.save();ctx.translate(x,y);ctx.rotate(-.14);ctx.scale(size,size);
     ctx.strokeStyle='#aefacd';ctx.globalAlpha=.56;ctx.lineWidth=1.2
     ctx.beginPath();ctx.moveTo(-7,-2.9-flap*3);ctx.quadraticCurveTo(-1.8,-3.6-flap*2,0,0);ctx.quadraticCurveTo(3,-3-flap*2,7,-1-flap*3);ctx.stroke();ctx.restore()
    }
    for(let [x,y,r,p] of specks){
     let pos=(y+.014*t)%1,u=x+18*cos(t*.23+p),v=h+42-pos*344;
     let f=pow(.5+.5*sin(p+t*.86+r),1.8)*r*sin(pos*PI)
     if(r>.75)halo(ctx,u,v,13*r,'#a7fc70',.41*f)
     circle(ctx,u,v,r+.52,r>.5?'#cafc91':'#9afddb',.92*f)
    }
    ctx.restore()
   }
  }

  function* createPond(w,h) {
   const {PI,sin,cos,hypot,atan2,abs,pow,sqrt,max,min}=Math,T=PI*2;
   let seed=8256;const R=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const motes=Array.from({length:188},()=>[1440*R(),804*R(),R(),R()*T]);
   const pads=[[15,184,57,.61],[114,13,76,1.8],[50,93,51,.5],[172,90,36,2.5],[116,158,32,1.5],[239,35,29,2.4],[209,142,19,2.8],[1409,625,67,3.5],[1263,796,84,4.4],[1362,736,86,3.7],[1283,676,38,3.1],[1192,722,29,5],[1163,797,31,3.8],[1379,546,21,2.7],[44,273,15,1.8]];
   const rings=[[153,102,168],[1311,724,205],[255,631,125],[1135,144,97],[490,102,72],[922,718,92]];
   const fish=[
     [220,393,126,224,3.72,.125,1,1.04],
     [249,396,44,131,3.13,.125,0,.69],
     [1218,391,121,228,.72,.132,0,1.18]
   ];
   let c,t;
   const v=(x,y)=>[x,y];
   function path(p,closed=true){c.beginPath();c.moveTo(p[0][0],p[0][1]);for(let k=1;k<p.length;k++)c.lineTo(p[k][0],p[k][1]);if(closed)c.closePath()}
   function line(p,col,al,sw=.8){path(p,false);stroke(col,al,sw)}
   function fill(col,al){c.fillStyle=col;c.globalAlpha=al;c.fill()}
   function stroke(col,al,sw=.8){c.strokeStyle=col;c.globalAlpha=al;c.lineWidth=sw;c.stroke()}
   function gradient(g,cols){cols.forEach((s,i)=>{if(Array.isArray(s))g.addColorStop(...s);else g.addColorStop(i/(cols.length-1),s)});return g}
   function spot(x,y,r,col,a){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.globalAlpha=a;c.fillRect(x-r,y-r,2*r,2*r)}
   function circle(x,y,r,f,a){c.beginPath();c.arc(x,y,r,0,T);fill(f,a)}
   const seq=(n,f)=>{const points=new Array(n+1);for(let i=0;i<=n;i++)points[i]=f(i/n);return points};
   const sample=(arr,u)=>{
    let f=u*(arr.length-1),i=max(0,min(arr.length-2,Math.floor(f))),k=f-i;
    let a=arr[max(i-1,0)],b=arr[i],d=arr[i+1],e=arr[min(arr.length-1,i+2)];
    return b+(d-b)*k*k*(3-2*k)+.5*k*(1-k)*((d-a)*(1-k)-(e-b)*k);
   }
   // Fish are painted sequentially. Reuse one spine and its tangent basis
   // across all of the markings, fins, scales and fish in a frame.
   const spine=seq(90,u=>u*135);
   const girth=[0,12.5,16.4,18.1,19.7,18.8,17.7,15.6,13.9,11,8.2,6.2,4.9,4.1];
   const half=s=>s<10?12.3*sqrt(s/10):sample(girth,s/135);
   const xs=new Float64Array(251),ys=new Float64Array(251),ang=new Float64Array(250);
   const cs=new Float64Array(250),sn=new Float64Array(250);
   function koi([ox,oy,rx,ry,phase,rate,green,size],id){
    let a=phase+t*rate,head=v(ox+rx*cos(a),oy+ry*sin(a)),q=t*1.95+phase*2.4,dir=id===1?-1:1;
    const color=green?'#d1fa8a':'#94ffe0',glass=green?'#58d582':'#43dcbd',deep=green?'#26945e':'#199885',rim=green?'#ebffb7':'#c2ffea';
    xs[0]=head[0];ys[0]=head[1];
    for(let j=0;j<250;j++){
     let f=j/135,u=a-j*.0039*size,
      r=atan2(-ry*cos(u),rx*sin(u))+.055*sin(q+.8)+min(.73,pow(f,1.97)*.30)*sin(q-3.65*f)+.16*sin(f*3.35+phase*.3);
     ang[j]=r;cs[j]=cos(r);sn[j]=sin(r);
     xs[j+1]=xs[j]+size*cs[j];ys[j+1]=ys[j]+size*sn[j];
    }
    function p(s,d=0){s=min(249,max(0,s));let k=s|0,j=s-k;return [xs[k]+(j*cs[k]-d*sn[k])*size,ys[k]+(j*sn[k]+d*cs[k])*size]}
    const body=[...spine.map(s=>p(s,half(s))),...spine.slice().reverse().map(s=>p(s,-half(s)))];
    spot(...p(66),155*size,deep,.105);
    c.save();c.translate(6*size,11*size);path(body);fill('#001710',.24);c.restore();
    // Articulate the veil tail along the spine, then splay each fin ray.
    for(let sign of [-1,1]){
     let length=sign===1?93:81;
     function ray(u,v){
      const f=u*(.36+.68*v+.29*sin(v*PI)-.02*sin(5*v*PI+q));
      const x=130+length*f;
      const y=sign*(v*(4+f*(33+5*sin(q-.5)))+3.5*f*f)+f*6*sin(4*f-q);
      return p(x,y)
     }
     let edge=[...seq(26,u=>ray(u,1)),...seq(25,v=>ray(1,1-v)),...seq(26,u=>ray(1-u,0))];
     path(edge);fill(gradient(c.createLinearGradient(...p(128),...p(224)),[deep,glass,color]),.24);stroke(color,.38,.66);
     for(let k=0;k<17;k++)line(seq(24,u=>ray(u,k/16)),rim,.14+.14*pow(sin(k*1.6),2),k%5?.57:1)
    }
    // Paired translucent pectoral and pelvic fins.
    for(let sign of [-1,1])for(let rear of [false,true]){
     let anchor=rear?76:29,base=rear?11:16,len=rear?26:48;
     function f(u,v){
      let x=anchor+(u*len*(.98-.29*v+.12*sin(v*PI)))+(1-v)*8;
      let y=(base+len*u*(-.13+.53*v)+len*.15*sin(u*PI)*v)*(1+u*.09*sin(q+sign+u*2+v*.6));
      return p(x,y*sign)
     }
     path([...seq(21,u=>f(u,1)),...seq(16,v=>f(1,1-v)),...seq(21,u=>f(1-u,0))]);
      fill(gradient(c.createLinearGradient(...p(anchor),...p(anchor+len,sign*(base+.35*len))),[deep,color]),.27);stroke(color,.37);
     for(let j=0;j<=12;j++)line(seq(9,u=>f(u,j/12)),rim,.2,.6)
    }
    path(body);fill(gradient(c.createLinearGradient(...p(2),...p(139)),[color,glass,deep]),.85);
    c.save();c.clip();
    const inner=[...spine.map(s=>p(s,half(s)*.69)),...spine.slice().reverse().map(s=>p(s,-half(s)*.68))];
    path(inner);fill(gradient(c.createLinearGradient(...p(13),...p(100)),[rim,color,glass]),.35);
    // Flowing pigment markings on the back.
    for(const [s,d,rw,rh] of [[11,3,8,7],[32,-11,13,12],[48,7,13,13],[63,-4,11,11],[89,7,17,10],[113,-6,9,10]]){
     const poly=seq(40,u=>{const theta=T*u,sk=1+.13*sin(3*theta+id)+.12*cos(theta*5+s)+.055*sin(theta*7-s);return p(s+rw*sk*cos(theta),dir*d+rh*sk*sin(theta))})
     path(poly);fill('#00583f',.34+.19*sin(s));
    }
    for(let j=0;j<14;j++){
     let s=32+j*6.75;
     for(let k=-3;k<=3;k++){
      let dp=(k+(j%2)*.5)*.26, y=half(s)*dp;
      line(seq(6,u=>p(s+2.9*sin(PI*u),y+(u-.5)*.278*half(s))),rim,.21,.68)
     }
    }
    // Dorsal fin and gill plates.
    for(let sign of [-1,1]){
     let cheek=seq(14,u=>p(18+10*sin(u*PI*.74),sign*(5+14*u)));
     line(cheek,deep,.6,.92);line(cheek.map(([x,y])=>[x+1,y]),rim,.47,.75)
     line(seq(50,u=>p(8+121*u,sign*half(8+121*u)*.86)),color,.34,.78)
    }
    path([...seq(45,u=>p(42+64*u,1+5*sin(u*3))),...seq(45,u=>p(106-64*u,-.6))]);fill(rim,.3);stroke(rim,.38,.52);
    c.restore();
    for(let sign of [-1,1]){
     const [x,y]=p(12,13.1*sign);c.save();c.translate(x,y);c.rotate(ang[12]);c.beginPath();c.ellipse(0,0,2.4*size,1.2*size,0,0,T);fill('#064334',.96);c.restore();
     line(seq(12,u=>p(5+13*u*u,sign*(8+12*u))),color,.65,.62)
    }
    line(body,rim,.44,.65)
   }
   // Keep each pad's fine veins and shading in a local sprite. The
   // animated drift and rotation below still use the original time curves.
   function lilypad(r,i){
    c.save();c.scale(r,r*.94);
    function edge(u,k=1){let b=.102+u*(T-.19),d=(1+.026*sin(5*b+i)+.031*sin(3*b-i)+.012*sin(15*b))*k;return [d*cos(b),d*sin(b)]}
    const face=[[-.02,0],...seq(96,u=>edge(u))];path(face);c.save();c.translate(0,.15);fill('#02170f',.92);c.restore();
    const intensity=.45+.2*cos(i*2.8);
    const tint=gradient(c.createLinearGradient(-.7,-.7,.8,.75),i%3?['#0a482f','#137250','#084434']:['#144c31','#497d39','#12643c']);
    path(face);fill('#062e24',1);fill(tint,intensity);stroke('#65e095',.31,.7/r);
    for(let j=0;j<=14;j++){
     let u=j/14;
     const pt=v=>edge(u+.018*sin(v*PI)*sin(j*2),v);
     line(seq(12,v=>pt(.06+.9*v)),'#a2ff9d',.17,.59/r)
     if(r>32)for(let k=1;k<5;k++)for(let dir of [-1,1]){
      let v=.12+.15*k;line([pt(v),edge(u+dir*.035+.018*sin(v*PI)*sin(j*2),v+.105)],'#a3fba5',.112,.53/r)
     }
    }
    line(seq(35,v=>edge(.51+v*.34)),'#aafa90',.4,.76/r);c.restore()
   }
   const padSprites=[];for(let i=0;i<pads.length;i++){
     const r=pads[i][2];
     const canvas=document.createElement('canvas'), half=Math.ceil((r+4)*1.47);
     canvas.width=canvas.height=half*2;
     c=canvas.getContext('2d');
     c.lineJoin='round';c.lineCap='round';c.translate(half,half);c.scale(1.2,1.2);
     lilypad(r,i)
     c=null
     padSprites.push({canvas,size:half/1.2});yield;
   }
   function drawPad([x,y,r,a],i){
    const {canvas,size}=padSprites[i]
    c.save();c.translate(x+sin(t*.35+i*6)*2.6,y+sin(t*.45+i*7.3)*1.9)
    c.rotate(a+.045*sin(t*.34+i));c.globalAlpha=1
    c.drawImage(canvas,-size,-size,2*size,2*size);c.restore()
   }
   function flower(x,y,s){
    c.save();c.translate(x+sin(.34*t)*1.9,y+cos(.38*t)*1.8);c.rotate(.035*sin(.8*t));c.scale(s,s);
    spot(0,0,69,'#8dd568',.16);
    for(let k=0;k<3;k++){
     let len=[28,22,14][k];
     for(let j=0;j<8;j++){
      c.save();c.rotate(j*T/8+.34*k+.1*sin(j*7));c.beginPath();c.moveTo(0,0);c.bezierCurveTo(5,12,9,18,1,len);c.bezierCurveTo(-7,len*.61,-7,len*.43,0,0);
      fill(gradient(c.createLinearGradient(0,0,0,len),['#0e7249','#68b56b','#ccffac']),.9);stroke('#ceffd5',.37,.5);c.restore()
     }
    }
    circle(0,0,3.3,'#d5f190',.85);c.restore()
   }
   return (ctx,time)=>{
    c=ctx;t=time;
    c.save();c.scale(w/1440,h/804);c.lineJoin='round';c.lineCap='round';
    spot(55,366,584,'#056445',.28);spot(1442,300,521,'#056857',.33);spot(1025,710,656,'#008857',.055);
    koi(fish[1],1);koi(fish[0],0);koi(fish[2],2);
    for(let j=0;j<rings.length;j++){
     const [x,y,R]=rings[j];
     for(let k=0;k<6;k++){
      let v=((k+j*.93+t*.41)%6)/6,strokeAlpha=pow(sin(v*PI),2)*.35;
      let r=v*R;
      c.beginPath();c.ellipse(x,y,r,r*.81,0,0,T);stroke('#4eceab',strokeAlpha*.46,.8);
      const turn=j*2.4+k*2+.16*t;c.beginPath();c.ellipse(x,y,r,r*.81,0,turn,turn+1.21);stroke('#7edaae',strokeAlpha,.7)
     }
    }
    pads.forEach(drawPad);
    flower(103,110,.94);flower(1342,672,1.3);
    for(let [x,y,z,q] of motes){
      let a=(.4+.6*(.5+.5*cos(q+.8*t)))*min(.65,abs(x-720)/1100);x+=sin(t*.24+q)*11;y+=cos(t*.28+q)*7;
      if(z>.87)spot(x,y,8,'#abff84',.18*a);circle(x,y,.35+z*z*1.3,'#abffc3',a)
    }
    c.restore()
   }
  }

  // Sprout Vein lifecycle v1
  // The shader computes ribbon geometry itself. Allocate the equivalent JS
  // objects only if Vein actually paints with Canvas 2D, including recovery.
  let veins, particles;
  function forEachDot(visit) {
    let seed = 1127;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 420; i++) {
      const x = random() * WIDTH, y = random() * HEIGHT;
      const size = random() * 2.6, angle = random() * PI * 2;
      if (size < 1.3) continue;
      visit(x - size / 2, y - size / 2, size, cos(angle), sin(angle));
    }
  }

  function ensureCPUScene() {
    if (particles) return;
    veins = Array.from({ length: 66 }, (_, j) => {
      const p = j / 65;
      return {
        start: -150 + 790 * p,
        x1: 110 + 780 * p,
        y1: 546 + 250 * p,
        x2: 535 - 405 * p,
        y2: 365 + 410 * p + 90 * sin(PI * p),
        end: 75 + 185 * p,
        opacity: .1 + .19 * (1 - p) ** 3,
        phaseCos: cos(p * 8.6),
        phaseSin: sin(p * 8.6),
        bright: j % 9 === 0,
        dashed: j % 10 === 0
      };
    });
    particles = [];
    forEachDot((x, y, size, c, s) => particles.push({ x, y, size, c, s }));
  }

  function uploadDots(gl) {
    // One temporary allocation. No per-dot arrays, objects or flatMap pass.
    const data = new Float32Array(420 * 5);
    let n = 0;
    forEachDot((x, y, size, c, s) => {
      data[n++] = x; data[n++] = y; data[n++] = size;
      data[n++] = c; data[n++] = s;
    });
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.STATIC_DRAW);
    return n / 5;
  }

  function ellipse(ctx, x, y, rx, ry, stops) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // These four soft gradients never move. Bake them once at quarter scale,
  // under 290 KiB for the complete artboard, instead of rasterising millions
  // of gradient samples on every frame.
  function makeBackdrop(preview, intensity, plain = false) {
    const tile = document.createElement('canvas');
    tile.width = WIDTH / 4;
    tile.height = HEIGHT / 4;
    const ctx = tile.getContext('2d', { alpha: false });
    ctx.setTransform(.25, 0, 0, .25, 0, 0);
    if (preview) {
      ctx.fillStyle = '#06211b';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    } else {
      ellipse(ctx, WIDTH * .57, HEIGHT * .8, WIDTH * .9 * 1.23, HEIGHT * 1.1 * 1.23,
        [[.25 / 1.23, '#041915'], [.6 / 1.23, '#06211b'], [1, '#064238']]);
      ellipse(ctx, WIDTH * .5, HEIGHT * .1, WIDTH * .8 * .58, HEIGHT * .95 * .58,
        [[0, '#103c2e'], [1, '#103c2e00']]);
    }
    if (plain) return tile;
    ellipse(ctx, 80, 730, 560, 560, [[0, '#24884130'], [1, '#24884100']]);
    ellipse(ctx, 1340, 110, 530, 530, [[0, '#18b78026'], [1, '#18b78000']]);
    if (intensity < 1) {
      ctx.globalAlpha = 1 - intensity;
      ctx.fillStyle = '#01100d';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    } else if (intensity > 1) {
      ctx.globalAlpha = intensity - 1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(tile, 0, 0, WIDTH, HEIGHT);
    }
    return tile;
  }

  function palette(v) {
    // Adjust colour once on input rather than blending another full-size
    // canvas into the artwork each frame.
    const ink = (r, g, b) => {
      const lift = Math.max(0, 1 - v);
      return 'rgb(' + (r * v + lift) + ',' + (g * v + 16 * lift) + ',' + (b * v + 13 * lift) + ')';
    };
    return {
      left: [ink(103, 213, 68), ink(196, 255, 99)],
      right: [ink(0, 182, 149), ink(88, 246, 194)],
      dust: ink(170, 255, 146),
      boost: 1 + .5 * Math.max(0, v - 1)
    };
  }

  const dash = [2, 260], solid = [];
  function ribbons(ctx, t, side, colors, boost) {
    const bend = 40 * sin(t * .266 + side * 2.5);
    const phase = t * .47 + side * 1.9;
    const cp = cos(phase), sp = sin(phase);
    let current = '';
    for (let j = 0; j < veins.length; j++) {
      const v = veins[j];
      const sweep = cp * v.phaseCos - sp * v.phaseSin;
      const x = .5 + .5 * sweep, x2 = x * x, x4 = x2 * x2;
      const signal = x4 * x4 * x4 * x;
      const stroke = colors[v.bright ? 1 : 0];
      if (current !== stroke) ctx.strokeStyle = current = stroke;
      ctx.globalAlpha = (v.opacity + .24 * signal) * boost;
      ctx.lineWidth = .64 + .46 * signal;
      ctx.beginPath();
      ctx.moveTo(v.start, HEIGHT + 185);
      ctx.bezierCurveTo(v.x1, v.y1 + bend, v.x2, v.y2 + bend, -22, v.end + sweep * 5);
      ctx.stroke();
      if (v.dashed) {
        ctx.setLineDash(dash);
        ctx.lineDashOffset = t * 25 - 42 * j;
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = current = colors[1];
        ctx.globalAlpha = Math.min(1, .86 * boost);
        ctx.stroke();
        ctx.setLineDash(solid);
      }
    }
  }

  function dust(ctx, t, inks) {
    const cx = 3 * cos(t * .45), sx = 3 * sin(t * .45);
    const cy = 5 * cos(t * .32), sy = 5 * sin(t * .32);
    const ca = .25 * cos(t * .71), sa = .25 * sin(t * .71);
    ctx.fillStyle = inks.dust;
    for (let i = 0; i < particles.length; i++) {
      const dot = particles[i];
      const alpha = .25 + dot.c * sa + dot.s * ca;
      if (alpha < .004) continue;
      ctx.globalAlpha = alpha * inks.boost;
      ctx.fillRect(dot.x + dot.c * cx - dot.s * sx, dot.y - dot.c * sy - dot.s * cy, dot.size, dot.size);
    }
  }

  // One static texture, one draw for all 132 cubic strokes and one for the
  // particles. The shaders evaluate the same time functions as Canvas 2D.
  // No arrays, pixel transfers or GPU readbacks are needed during animation.
  function gpuRenderer(gl) {
    const resources = [];
    const keep = (resource, remove) => {
      resources.push(() => remove.call(gl, resource));
      return resource;
    };
    function dispose() {
      gl.useProgram(null);
      for (const release of resources.splice(0)) release();
    }
    function shader(type, source) {
      const obj = gl.createShader(type);
      gl.shaderSource(obj, '#version 300 es\nprecision highp float;\n' + source);
      gl.compileShader(obj);
      return obj;
    }
    function link(vertex, fragment) {
      const program = keep(gl.createProgram(), gl.deleteProgram);
      const vs = shader(gl.VERTEX_SHADER, vertex);
      const fs = shader(gl.FRAGMENT_SHADER, fragment);
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return program;
    }

    const paper = link(`
      out vec2 uv;
      void main() {
        vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
        gl_Position = vec4(p * 2.0 - 1.0, 0, 1);
        uv = vec2(p.x, 1.0 - p.y);
      }`, `
      in vec2 uv;
      uniform sampler2D backdrop;
      out vec4 result;
      void main() { result = texture(backdrop, uv); }`);

    const sharedVertex = `
      uniform vec2 scale;
      uniform vec2 clipScale;
      uniform float clockSeconds;
      uniform float intensity;
      const vec2 artboard = vec2(1440, 804);
      vec3 ink(vec3 rgb) {
        return min(vec3(1), (intensity * rgb + max(0.0,1.0-intensity)*vec3(1,16,13))/255.0);
      }
      float gain() { return 1.0 + 0.5 * max(0.0, intensity - 1.0); }
    `;
    const ribbonsProgram = link(sharedVertex + `
      out vec4 strokeColor;
      out vec4 dashColor;
      out vec4 distanceInfo;
      float speedAt(float u, vec2 a, vec2 b, vec2 c) {
        return length((a*u+b)*u+c);
      }
      // Five-point Gaussian quadrature keeps the little lights equally
      // spaced along each bending curve. Only 14 strands carry lights.
      float arc(float u, vec2 a, vec2 b, vec2 c) {
        float h = 0.5*u;
        float l = 0.53846931*h, r = 0.90617985*h;
        return h*(0.56888889*speedAt(h,a,b,c) +
          0.47862867*(speedAt(h-l,a,b,c)+speedAt(h+l,a,b,c)) +
          0.23692689*(speedAt(h-r,a,b,c)+speedAt(h+r,a,b,c)));
      }
      void main() {
        float side = gl_InstanceID < 66 ? 0.0 : 1.0;
        int index = gl_InstanceID % 66;
        float j = float(index), p = j / 65.0, t = clockSeconds;
        float u = float(gl_VertexID >> 1) / 80.0;
        float signSide = (gl_VertexID & 1)==0 ? -1.0 : 1.0;
        float bend = 40.0*sin(t*0.266 + side*2.5);
        float sweep = cos(p*8.6 + t*0.47 + side*1.9);
        float sig = pow(max(0.0, 0.5 + 0.5*sweep), 13.0);
        vec2 P = vec2(-150.0+790.0*p, 989.0);
        vec2 Q = vec2(110.0+780.0*p, 546.0+250.0*p+bend);
        vec2 R = vec2(535.0-405.0*p, 365.0+410.0*p+90.0*sin(3.14159265*p)+bend);
        vec2 S = vec2(-22.0, 75.0+185.0*p+sweep*5.0);
        vec2 A = S-P+3.0*(Q-R), B = 3.0*(P-2.0*Q+R), C = 3.0*(Q-P);
        vec2 center = ((A*u+B)*u+C)*u+P;
        vec2 tangent = normalize((3.0*A*u+2.0*B)*u+C);
        vec2 normal = vec2(-tangent.y, tangent.x);
        float ratio = 1.0 / length(normal / scale);
        bool dashed = index % 10 == 0;
        float radius = (0.32 + 0.23*sig)*ratio;
        float outer = (dashed ? 1.3*ratio : radius) + 0.65;
        vec2 pixelNormal = normalize(normal / scale);
        vec2 point = mix(center,artboard-center,side)*scale + pixelNormal*(signSide*outer);
        gl_Position = vec4(point*clipScale + vec2(-1,1),0,1);
        float offset = dashed ? arc(u,3.0*A,2.0*B,C)+25.0*t-42.0*j : 0.0;
        distanceInfo = vec4(signSide*outer,radius,offset,ratio);
        vec3 muted = mix(vec3(103,213,68),vec3(0,182,149),side);
        vec3 bright = mix(vec3(196,255,99),vec3(88,246,194),side);
        float inv=1.0-p;
        strokeColor=vec4(ink(index%9==0?bright:muted),
          gain()*(0.1+0.19*inv*inv*inv+0.24*sig));
        dashColor=vec4(ink(bright),dashed?min(1.0,0.86*gain()):0.0);
      }`, `
      in vec4 strokeColor;
      in vec4 dashColor;
      in vec4 distanceInfo;
      out vec4 result;
      void main() {
        float d=abs(distanceInfo.x), r=distanceInfo.y;
        float a=strokeColor.a*clamp(r+0.5-d,0.0,min(1.0,2.0*r));
        float b=0.0;
        if (dashColor.a>0.0) {
          float along=max(0.0,abs(mod(distanceInfo.z+130.0,262.0)-131.0)-1.0);
          float ratio=distanceInfo.w;
          b=dashColor.a*clamp(1.3*ratio+0.5-length(vec2(along*ratio,d)),0.0,1.0);
        }
        a*=1.0-b;
        result=vec4(strokeColor.rgb*a+dashColor.rgb*b,a+b);
      }`);

    const specks = link(sharedVertex + `
      layout(location=0) in vec3 data;
      layout(location=1) in vec2 rotation;
      out vec2 edge;
      flat out vec2 halfSize;
      flat out vec4 color;
      void main() {
        float t=clockSeconds;
        vec2 delta=vec2(3.0*dot(rotation,vec2(cos(t*0.45),-sin(t*0.45))),
                        -5.0*dot(rotation,vec2(sin(t*0.32),cos(t*0.32))));
        float opacity=0.25+0.25*dot(rotation,vec2(sin(t*0.71),cos(t*0.71)));
        color=vec4(ink(vec3(170,255,146)),opacity*gain());
        halfSize=0.5*data.z*scale;
        edge=(vec2(gl_VertexID & 1,gl_VertexID >> 1)*2.0-1.0)*(halfSize+0.5);
        vec2 point=(data.xy+delta)*scale+halfSize+edge;
        gl_Position=vec4(point*clipScale+vec2(-1,1),0,1);
      }`, `
      in vec2 edge;
      flat in vec2 halfSize;
      flat in vec4 color;
      out vec4 result;
      void main() {
        vec2 coverage=clamp(halfSize+0.5-abs(edge),vec2(0.0),min(vec2(1),2.0*halfSize));
        float a=coverage.x*coverage.y*color.a;
        result=vec4(a*color.rgb,a);
      }`);

    for (const program of [paper, ribbonsProgram, specks]) {
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
        const message=gl.getProgramInfoLog(program);
        dispose();
        throw new Error('Vein program failed to link. '+message);
      }
    }
    const texture=keep(gl.createTexture(),gl.deleteTexture);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const dots=keep(gl.createVertexArray(),gl.deleteVertexArray);
    gl.bindVertexArray(dots);
    gl.bindBuffer(gl.ARRAY_BUFFER,keep(gl.createBuffer(),gl.deleteBuffer));
    const dotCount = uploadDots(gl);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
    gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
    for(const i of [0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1);}
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const ribbonTime=gl.getUniformLocation(ribbonsProgram,'clockSeconds');
    const dotTime=gl.getUniformLocation(specks,'clockSeconds');
    let lastWidth=0, lastHeight=0, lastIntensity=0;
    function configure(width,height,intensity) {
      if(lastIntensity!==intensity){
        const tile=makeBackdrop(false,intensity);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tile);
      }
      gl.viewport(0,0,width,height);
      for(const program of [ribbonsProgram,specks]){
        gl.useProgram(program);
        gl.uniform2f(gl.getUniformLocation(program,'scale'),width/WIDTH,height/HEIGHT);
        gl.uniform2f(gl.getUniformLocation(program,'clipScale'),2/width,-2/height);
        gl.uniform1f(gl.getUniformLocation(program,'intensity'),intensity);
      }
      lastWidth=width; lastHeight=height; lastIntensity=intensity;
    }
    return {
      dispose,
      draw(width,height,t,intensity){
        if(width!==lastWidth || height!==lastHeight || intensity!==lastIntensity) configure(width,height,intensity);
        gl.useProgram(paper);
        gl.drawArrays(gl.TRIANGLES,0,3);
        gl.useProgram(ribbonsProgram);
        gl.uniform1f(ribbonTime,t);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,162,132);
        gl.bindVertexArray(dots);
        gl.useProgram(specks);
        gl.uniform1f(dotTime,t);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,dotCount);
        gl.bindVertexArray(null);
      }
    };
  }



  // Source rectangles on the approved 1440 × 804 artboard. Preview keeps
  // the focal point of each scene visible in the shallow Settings header.
  const scenes = Object.freeze({
    aurora: { create: createAurora, top: 228, height: 566 },
    fern:   { create: createFern,   top:  65, height: 630 },
    ridge:  { create: createRidge,  top:  25, height: 600 },
    koi:    { create: createPond,   top:  86, height: 596 },
    vein:   { create: null,         top:  48, height: 688 }
  });
  const limit = (n, max) => Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 1;
  function normalize(value) {
    return {
      scene: typeof value.scene === 'string' && Object.hasOwn(scenes, value.scene) ? value.scene : 'vein',
      motion: value.motion !== false,
      pauseIdle: value.pauseIdle !== false,
      speed: limit(value.speed, 2),
      intensity: limit(value.intensity, 1.5),
      preview: value.preview === true
    };
  }

  function mount(canvas, initial = {}) {
    controllers.get(canvas)?.destroy();
    if (document.hidden) {
      let pending = normalize(initial), live = null, stopped = false, suspended = false;
      function detach() {
        document.removeEventListener('visibilitychange', start);
        if (controllers.get(canvas) === deferred) controllers.delete(canvas);
      }
      function start() {
        if (stopped || suspended || document.hidden) return;
        detach();
        try { live = mount(canvas, pending); }
        catch { stopped = true; canvas.hidden = true; }
      }
      const deferred = Object.freeze({
        suspend(value) {
          if (stopped) return;
          suspended = value;
          if (live) live.suspend(value);
          else if (!suspended) start();
        },
        update(patch = {}) {
          if (stopped) return;
          if (live) live.update(patch);
          else pending = normalize({ ...pending, ...patch });
        },
        destroy() {
          if (stopped) return;
          stopped = true;
          detach();
          live?.destroy();
          live = null;
        }
      });
      controllers.set(canvas, deferred);
      document.addEventListener('visibilitychange', start);
      return deferred;
    }
    const original = canvas;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let prefs = normalize(initial);
    let disposed = false, inView = true, hasSize = false, dirty = true, suspended = false;
    let targetWidth = 0, targetHeight = 0, pendingSize = false, released = false;
    let elapsed = .2, last = 0, deadline = 0;
    let wakeup = 0, frame = 0, cleanup = 0;
    let idle = false, listening = false, lastActivity = 0;
    let art = null, backdrop = null, inks = null, corners = null;
    let building = null, previewRidge = null;
    let gl = null, gpu = null, ctx = null;
    const visible = () => !disposed && !suspended && inView && hasSize && !document.hidden;
    const moving = () => prefs.motion && !reduced.matches && prefs.speed > 0 && prefs.intensity > 0;
    const activity = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];

    // Keep the original WebGL fast path for an animated Vein new tab.
    // All Settings previews and other scenes share one reusable 2D surface.
    if (!prefs.preview && prefs.scene === 'vein' && moving() && window.WebGL2RenderingContext) {
      try {
        gl = canvas.getContext('webgl2', {
          alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false,
          failIfMajorPerformanceCaveat: true, powerPreference: 'low-power'
        });
        if (gl) gpu = gpuRenderer(gl);
      } catch { /* A failed or disabled GPU uses the equivalent Canvas path. */ }
    }
    if (!gl) {
      ctx = canvas.getContext('2d', { alpha: false });
      // A previous, destroyed Vein mount may have left a WebGL surface.
      if (!ctx) {
        const fresh = canvas.cloneNode(false);
        ctx = fresh.getContext('2d', { alpha: false });
        if (ctx) {
          canvas.replaceWith(fresh);
          canvas = fresh;
        }
      }
      if (!ctx) throw new Error('Sprout needs a drawing context.');
    }

    function clearArt(keepRidge = false) {
      building = art = backdrop = inks = corners = null;
      if (!keepRidge) previewRidge = null;
    }

    // Leave the selected thumbnail visible while preparing its sprites.
    // A new selection, a hidden tab or an offscreen preview cancels this
    // same RAF via refresh(). Only the size-dependent Ridge layers survive
    // switching scenes, and only until resize, idle, release or disposal.
    function prepare() {
      frame = 0;
      if (!visible()) return;
      try {
        const until = performance.now() + 4;
        do {
          const step = building.next();
          if (step.done) {
            building = null;
            art = step.value;
            if (prefs.scene === 'ridge') previewRidge = art;
            refresh();
            return;
          }
        } while (performance.now() < until);
        frame = requestAnimationFrame(prepare);
      } catch {
        destroy();
        canvas.hidden = true;
      }
    }

    function cornerShade() {
      // The wordmark, clock and corner actions sit over these two scenes.
      const tile = document.createElement('canvas');
      tile.width = WIDTH / 4;
      tile.height = HEIGHT / 4;
      const c = tile.getContext('2d');
      c.scale(tile.width, tile.height);
      for (const [x, y, rx, ry, alpha] of [
        [.05,.04,.16,.12,'af'], [.97,.95,.14,.11,'99'],
        [.05,.95,.14,.11,'bf'], [.95,.03,.15,.13,'99']
      ]) ellipse(c, x, y, rx, ry, [[0, '#001c15' + alpha], [1, '#001c1500']]);
      return tile;
    }

    function paint() {
      const { scene, preview, intensity } = prefs;
      if (gpu) {
        gpu.draw(canvas.width, canvas.height, elapsed, intensity);
        dirty = false;
        return;
      }
      const config = scenes[scene];
      ctx.save();
      ctx.scale(canvas.width / WIDTH, canvas.height / (preview ? config.height : HEIGHT));
      if (preview) ctx.translate(0, -config.top);
      if (scene === 'vein') {
        ensureCPUScene();
        if (!backdrop) backdrop = makeBackdrop(preview, intensity);
        if (!inks) inks = palette(intensity);
        ctx.drawImage(backdrop, 0, 0, WIDTH, HEIGHT);
        ctx.lineCap = 'round';
        ribbons(ctx, elapsed, 0, inks.left, inks.boost);
        ctx.save();
        ctx.translate(WIDTH, HEIGHT);
        ctx.rotate(PI);
        ribbons(ctx, elapsed, 1, inks.right, inks.boost);
        ctx.restore();
        dust(ctx, elapsed, inks);
      } else if (intensity > 0) {
        // Full-size tabs render immediately. Previews arrive already built.
        if (!art) {
          const res = Math.min(1.125, Math.max(.5, canvas.width / WIDTH));
          const maker = config.create(WIDTH, HEIGHT, res);
          let step;
          do { step = maker.next(); } while (!step.done);
          art = step.value;
        }
        if (scene === 'koi') {
          if (!backdrop) backdrop = makeBackdrop(preview, 1, true);
          ctx.drawImage(backdrop, 0, 0, WIDTH, HEIGHT);
        }
        if (preview) art(ctx, elapsed, config.top, config.top+config.height);
        else art(ctx, elapsed);
        if (!preview && (scene === 'fern' || scene === 'koi')) {
          if (!corners) corners = cornerShade();
          ctx.drawImage(corners, 0, 0, WIDTH, HEIGHT);
        }
      }
      ctx.restore();
      if (scene !== 'vein' && intensity !== 1) {
        ctx.save();
        if (intensity < 1) {
          ctx.globalAlpha = 1 - intensity;
          ctx.fillStyle = preview ? '#06211b' : '#01100d';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = intensity - 1;
          ctx.drawImage(canvas, 0, 0);
        }
        ctx.restore();
      }
      dirty = false;
      if (canvas.style.visibility === 'hidden') {
        canvas.style.visibility = '';
        if (moving()) canvas.animate([{ opacity: .08 }, { opacity: 1 }], {duration: 440, easing: 'ease-out'});
      }
    }

    function cancel() {
      clearTimeout(wakeup);
      cancelAnimationFrame(frame);
      wakeup = frame = 0;
    }
    function active() {
      lastActivity = performance.now();
      if (!idle) return;
      idle = false;
      refresh();
    }
    function listen(enabled) {
      if (listening === enabled) return;
      listening = enabled;
      idle = false;
      lastActivity = performance.now();
      for (const event of activity) {
        if (enabled) window.addEventListener(event, active, {passive: true});
        else window.removeEventListener(event, active);
      }
    }
    function release() {
      cleanup = 0;
      if (disposed) return;
      // Keep the final still on-screen when idle. Hidden tabs also drop
      // their drawing buffers and repaint at the same phase on return.
      if (visible() && moving() && !idle) return;
      clearArt();
      if (!visible()) {
        canvas.width = canvas.height = 1;
        released = true;
        dirty = true;
      }
    }
    function schedule() {
      const interval = 1000 / (prefs.preview ? 15 : 30);
      deadline = Math.max(deadline + interval, last + 1);
      const wait = Math.max(0, deadline - performance.now() - 8);
      wakeup = setTimeout(() => {
        wakeup = 0;
        frame = requestAnimationFrame(tick);
      }, wait);
    }
    function tick(now) {
      frame = 0;
      if (!visible() || !moving()) return;
      if (listening && now - lastActivity >= 30000) {
        idle = true;
        refresh();
        return;
      }
      if (now + 1 < deadline) {
        frame = requestAnimationFrame(tick);
        return;
      }
      elapsed += Math.min(.1, Math.max(0, now - last) / 1000) * prefs.speed;
      last = now;
      paint();
      schedule();
    }

    function refresh() {
      cancel();
      if (disposed) return;
      listen(visible() && moving() && prefs.pauseIdle);
      if (visible()) {
        released = false;
        if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          previewRidge = null;
          if (prefs.scene === 'ridge') building = art = null;
          dirty = true;
        }
        if (prefs.preview && prefs.scene !== 'vein' && prefs.intensity > 0 && !art) {
          if (prefs.scene === 'ridge') art = previewRidge;
          if (!art) {
            // A paused still can be resumed after its sprites were released.
            clearTimeout(cleanup);
            cleanup = 0;
            if (!building) {
              const res = Math.min(1.125, Math.max(.5, canvas.width / WIDTH));
              building = scenes[prefs.scene].create(WIDTH, HEIGHT, res);
              if (dirty) canvas.style.visibility = 'hidden';
            }
            frame = requestAnimationFrame(prepare);
            return;
          }
        }
        if (dirty) paint();
        if (moving() && !idle) {
          clearTimeout(cleanup);
          cleanup = 0;
          last = deadline = performance.now();
          schedule();
          return;
        }
      }
      if (!cleanup && !released) cleanup = setTimeout(release, 4000);
    }

    function visibility() {
      if (!document.hidden && pendingSize) resize(true);
      else refresh();
    }

    function resize(force = false) {
      if (disposed) return;
      if (document.hidden) { pendingSize = true; return; }
      pendingSize = false;
      const before = hasSize, w = targetWidth, h = targetHeight;
      const { width, height } = canvas.getBoundingClientRect();
      hasSize = width > 0 && height > 0;
      if (hasSize) {
        const pixels = prefs.preview ? 500000 : 1440000;
        const ratio = Math.min(devicePixelRatio || 1, Math.sqrt(pixels / (width * height)));
        targetWidth = Math.max(1, Math.round(width * ratio));
        targetHeight = Math.max(1, Math.round(height * ratio));
      }
      // A window resize and ResizeObserver can describe the same pixels.
      // Do not replace a live timer / RAF or reset animation progress twice.
      if (force !== true && !dirty && before === hasSize &&
          w === targetWidth && h === targetHeight) return;
      refresh();
    }

    function update(patch = {}) {
      if (disposed) return;
      const next = normalize({ ...prefs, ...patch });
      const previewChanged = next.preview !== prefs.preview;
      const sceneChanged = next.scene !== prefs.scene;
      if (previewChanged || sceneChanged) {
        clearArt(!previewChanged && next.preview);
        if (next.preview) {
          for (const animation of canvas.getAnimations()) animation.cancel();
          canvas.style.visibility = 'hidden';
        }
        dirty = true;
        elapsed = .2;
      } else if (next.intensity !== prefs.intensity) {
        if (next.scene === 'vein') backdrop = inks = null;
        dirty = true;
      } else if (next.speed === prefs.speed && next.motion === prefs.motion &&
                 next.pauseIdle === prefs.pauseIdle) return;
      prefs = next;
      lastActivity = performance.now();
      idle = false;
      if (gl && (sceneChanged || previewChanged)) useCanvas2D();
      else if (previewChanged) resize();
      else refresh();
    }

    function watch() {
      controllers.set(canvas, controller);
      sizeObserver.observe(canvas);
      visibilityObserver.observe(canvas);
      canvas.addEventListener('contextrestored', restored);
      canvas.addEventListener('webglcontextlost', useCanvas2D);
    }
    function unwatch() {
      sizeObserver.disconnect();
      visibilityObserver.disconnect();
      canvas.removeEventListener('contextrestored', restored);
      canvas.removeEventListener('webglcontextlost', useCanvas2D);
    }
    function useCanvas2D() {
      // Once a canvas acquires WebGL it can't switch context types. A lost
      // GPU, or switching away from a GPU Vein tab, replaces it once.
      if (disposed || !gl) return;
      const fresh = canvas.cloneNode(false);
      const freshContext = fresh.getContext('2d', { alpha: false });
      if (!freshContext) throw new Error('Sprout needs a drawing context.');
      unwatch();
      gpu?.dispose();
      gpu = gl = null;
      canvas.replaceWith(fresh);
      canvas = fresh;
      ctx = freshContext;
      dirty = true;
      watch();
      resize();
    }
    function restored() {
      clearArt();
      dirty = true;
      refresh();
    }
    function destroy() {
      if (disposed) return;
      disposed = true;
      cancel();
      clearTimeout(cleanup);
      listen(false);
      unwatch();
      reduced.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('resize', resize);
      gpu?.dispose();
      gpu = gl = ctx = null;
      clearArt();
      controllers.delete(canvas);
      controllers.delete(original);
    }

    const sizeObserver = new ResizeObserver(resize);
    const visibilityObserver = new IntersectionObserver(entries => {
      const state = entries[entries.length - 1].isIntersecting;
      if (state === inView) return;
      inView = state;
      refresh();
    });
    const controller = Object.freeze({ update, destroy, suspend(value) {
      if (disposed || suspended === value) return;
      suspended = value;
      refresh();
    } });
    watch();
    document.addEventListener('visibilitychange', visibility);
    reduced.addEventListener('change', refresh);
    window.addEventListener('resize', resize);
    try {
      if (gl && !gpu) useCanvas2D();
      else resize();
    } catch (error) {
      destroy();
      throw error;
    }
    return controller;
  }

  window.SproutScene = Object.freeze({ mount });
})();
