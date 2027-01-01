// The rail, headers and Settings fabric share seven Bézier control points.
// Only this background canvas travels. Account controls stay in front of it.
window.RoyalSilk=class RoyalSilk{
 constructor(field){
 const surface=field.closest('#account-menu');
 const reduceMotion=window.RoyalMixer?.motion||matchMedia('(prefers-reduced-motion: reduce)');
 const W=1210,H=822;const FLOW_LENGTH=960;
 const {sin,cos,PI,min,max}=Math;
 const clamp01=v=>min(1,max(0,v)),blend=(a,b,p)=>a+(b-a)*p;
 const smooth=v=>{const p=clamp01(v);return p*p*p*(10+p*(6*p-15))};
 const step=(a,b,u)=>[blend(a[0],b[0],u),blend(a[1],b[1],u)];
 const amount=()=>window.RoyalMixer?.level?.()??.8;
 const part=()=>window.RoyalMixer?.tab?.()??3;
 const season=()=>window.repoWinter?.theme||'standard';
 let panel=null,band=250,rail=658,seat=300,forge=340,gap=[355,802,0,0],effect,readHeader,scrollY=0;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=1;canvas.setAttribute('aria-hidden','true');field.append(canvas);
 const ctx=canvas.getContext('2d');
 const covered=()=>surface.hasAttribute('data-royal-covered')||!!document.querySelector('#sprout-preview[open]:not([data-leaving])');
 let obscured=covered();
 const paused=()=>obscured||document.hidden||!surface.open||!panel||document.documentElement.dataset.repoPortalVisible==='false';
 function measure(){
   if(!panel||!field.offsetHeight)return;
   const box=field.getBoundingClientRect(),sx=W/box.width,sy=H/box.height;
   scrollY=max(0,panel.scrollTop)*sy;
   function area(selector){
    const el=panel.querySelector(selector);
    if(!el?.offsetWidth)return;
    const b=el.getBoundingClientRect();
    return [(b.left+b.width/2-box.left)*sx,(b.top+b.height/2-box.top)*sy,b.height*sy];
   }
   band=(readHeader?.()||145)*sy;
   const strip=area('.pa-fold'),tile=area('.pan-volume[aria-pressed=true]'),gauge=area('.rt-gauge');
   if(strip)rail=strip[1]+strip[2]/2;
   if(tile)seat=max(165,min(1060,tile[0]));
   if(gauge)forge=gauge[1]+gauge[2]*.35;
   // Measure the unused part of the title row, including localized counts.
   // Neither the selected tile nor the game artwork affects this position.
   const title=panel.querySelector('.a-top h2'),score=panel.querySelector('.a-top .a-total');
   if(title&&score){
     const left=title.getBoundingClientRect().right,right=score.getBoundingClientRect().left;
     const row=title.parentNode;
     gap=[(left-box.left)*sx,(right-box.left)*sx,(row.offsetTop+row.offsetHeight/2)*sy,
       smooth((right-left-80)/200)];
   }else gap=[355,802,band*.33,0];
 }
 function samplePose(a,u){
   const i=u<=.5?0:3,k=2*u-i/3,q=1-k;
   const point=r=>a[i][r]*q**3+3*a[i+1][r]*q*q*k+3*a[i+2][r]*q*k*k+a[i+3][r]*k**3;
   return [point(0),point(1)];
 }

 function background(i,t){
  const a=sin(t*.91+.27),b=cos(t*.76-.44),d=sin(t*.68+2.71),e=cos(t*1.16+1.3);
  const q=amount();
  function curve(start,incoming,before,knot,after,end){
    return [start,incoming,before,knot,[2*knot[0]-before[0],2*knot[1]-before[1]],after,end];
  }
  if(i===0)return curve([-123,309+39*a],[221,136+45*b],[386,342+123*q*d],[610,268+22*e],[1058,432-41*a],[1338,228-14*d]);
  if(i===1)return curve([-102,568+44*d],[280,219+52*a],[212,736+49*b],[643,752+21*d],[916,295+54*e],[1360,421+72*b]);
  if(i===2)return curve([-95,202+42*a],[186,336+60*d],[159,694+52*a],[589,637+25*b],[955,567+64*e],[1324,245+60*d]);
  return curve([-88,288+64*a],[246+49*a,394-65*b],[30+37*b,782+56*e],[522+44*d,774+16*b],[966+58*d,154+96*e],[1368,279+61*a]);
 }
 // Each page owns a rest curve and a light profile. Geometry and lighting
 // are both interpolated so a second click has no brightness or shape cut.
 function destination(key,t,center){
   const a=sin(.88*t+.44),b=cos(.74*t),d=sin(.56*t+2.73);
   function cloth(shape,width,light,fade,mask=0,back=0,inset=0){
     const theme=season();
     return {shape,values:[width,light,fade,mask,back,inset,Number(theme==='christmas'),Number(theme==='newyear')]};
   }
   if(key==='settings'){
     const sub=part();
     return cloth(background(sub,t),sub===0?53+28*amount():124,sub===0?.45:.92,0,0,sub===0?0:1);
   }
   if(key==='toolshed'){
     const mid=forge-148+12*a;
     return cloth([[-110,forge-47],[121,forge+139],[350,mid-18],[562,mid],[774,mid+18],[964,forge+54],[1334,forge-94]],62,.59,0);
   }
   if(key==='library'){
     const y=rail+6+6*a;
     return cloth([[-64,rail-15],[center*.29,rail+65+9*b],[center-167,y-55],[center,y],[center+167,y+55],[1071,rail+37+10*d],[1284,rail-19]],45,.54,0);
   }
   if(key==='achievements'){
     // A single shallow fold floats between the title and totals. Constrain
     // its amplitude on short windows and let the glow recede on narrow ones.
     const [l,r,mid,room]=gap,span=max(1,r-l),h=min(band*.185,span*.096);
     const p=(f,v)=>[l+f*span,mid+h*v];
     const crown=-.12+.18*a,rise=.96+.23*b;
     return cloth([p(0,.4),p(.18,.82+.29*d),p(.32,crown+rise),p(.51,crown),
       p(.70,crown-rise),p(.82,-.7+.26*b),p(1,.36)],h*.89,.87*room,1,band,0,1);
   }
   if(key==='friends'){
     const y=band/127;
     return cloth([[-55,111],[276,118],[399,-32+17*d],[645,53+10*a],[891,138+20*a-17*d],[1093,14+b*11],[1306,-11]].map(([x,h])=>[x,h*y]),65*y,.62,1,band);
   }
   const y=band/251;
   if(key==='player'){
     // Let the fold rise beyond the controls, then fall behind the crest.
     return cloth([[-88,213],[270,303+16*d],[460,254+18*a],[690,107+13*b],[920,-40+26*b-18*a],[1050,188+10*d],[1310,110]].map(([x,h])=>[x,h*y]),93*y,.73,1,band);
   }
   return cloth([[-88,230],[337,331+16*a],[562,-62+21*d],[809,53+14*b],[1056,168+28*b-21*d],[1138,221],[1300,-23]].map(([x,h])=>[x,h*y]),121*y,.72,1,band);
 }

 function interpolate(path,end,u){
   if(u<=0)return {shape:path.start,values:path.values};
   if(u>=1)return end;
   const shape=[],p=smooth(u);
   // A single travelling fold, with a short delay between the two ends.
   // The handles at the join share a phase, keeping the tangent continuous.
   const wave=sin(PI*u)**2,phase=[0,.035,.065,.065,.065,.10,.13];
   // Preserve the incoming tangent on quick redirects. The residual
   // velocity falls smoothly to zero over the first 170 ms.
   const ms=u*path.duration,carry=ms*(1-smooth(ms/170));
   for(let i=0;i<7;i++){
     const f=phase[i],v=smooth((u-f)/.87);
     const pt=step(path.start[i],end.shape[i],v);
     if(path.velocity){
       pt[0]+=carry*path.velocity[i][0];
       pt[1]+=carry*path.velocity[i][1];
     }
     const surge=wave*path.depth;
     pt[0]+=surge*[0,.34,.58,.58,.58,.2,0][i];
     pt[1]+=surge*[.26,.75,-.12,-.51,-.9,.82,.16][i];
     shape.push(pt);
   }
   return {shape,values:path.values.map((a,i)=>blend(a,end.values[i],p))};
 }

 // Solid layer textures with a feathered falloff avoid a new blurred
 // shadow on every strand and every frame.
 const glow=document.createElement('canvas');
 glow.width=glow.height=160;
 const gc=glow.getContext('2d');
 const haze=(x,y,r,h,v)=>{ctx.globalAlpha=v;ctx.drawImage(glow,x-r,y-h,r*2,h*2)};
 // The two seasonal weights move with the same curve as the thread. Only
 // rebuild the lighting maps when the launcher palette actually changes.
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const base=['#19231c','#382f20','#222218','#eda554','#c68d4c','#ffd995','#ffefc2','#de9b50'];
 const palettes=window.RoyalMixer?.palettes;
 const [normal,ice,fire]=[base,palettes?.christmas||base,palettes?.newyear||base].map(colors=>colors.map(rgb));
 let lighting;
 function illuminate(snow,eve){
   if(lighting&&lighting.snow===snow&&lighting.eve===eve)return lighting;
   const colors=normal.map((v,j)=>v.map((n,i)=>Math.round(n+(ice[j][i]-n)*snow+(fire[j][i]-n)*eve)));
   const ink=(index,a=1)=>'rgba('+colors[index].join(',')+','+a+')';
   const bloom=gc.createRadialGradient(80,80,0,80,80,80);
   for(const [x,c] of [[0,ink(6)],[.19,ink(5,.6)],[.55,ink(7,.165)],[1,ink(7,0)]])bloom.addColorStop(x,c);
   gc.clearRect(0,0,160,160);gc.fillStyle=bloom;gc.fillRect(0,0,160,160);
   const outline=ctx.createLinearGradient(0,0,W,0);
   for(const [f,c] of [[0,ink(0)],[.72,ink(1)],[1,ink(2)]])outline.addColorStop(f,c);
   const ambient=ctx.createRadialGradient(788,83,0,788,83,417);
   ambient.addColorStop(0,ink(3,.14));ambient.addColorStop(1,ink(3,0));
   return lighting={snow,eve,outline,ambient,low:colors[4],high:colors[6],spark:ink(5)};
 }
 let dirtyHeight=0;
 function paint(shape,values,t,u){
   const [width,light,fade,height,back,inset,snow,eve]=values;
   const {outline,ambient,low,high,spark}=illuminate(snow,eve);
   // Once the ribbon settles in a header, the rest of the canvas is blank.
   // The previous extent must also be cleared on the last travelling frame.
   const extent=height>1&&fade===1?Math.ceil(height)+1:H;
   ctx.clearRect(0,0,W,max(extent,dirtyHeight));
   dirtyHeight=extent;
   if(!light)return;
   ctx.save();
   if(height>1){
     ctx.globalAlpha=min(1,fade);ctx.fillStyle=outline;ctx.fillRect(0,0,W,height);
     ctx.fillStyle=ambient;ctx.fillRect(360,0,850,height);
     // Expand the clipping window as the ribbon leaves an inset header.
     ctx.beginPath();ctx.rect(0,0,W,blend(H,height*(1-inset*.36),fade**5));ctx.clip();
   }
   const path=shape,grad=ctx.createLinearGradient(0,0,W,0);
   const moving=smooth((u-.07)/.88);
   const range=max(1,shape[6][0]-shape[0][0]);
   const stops=inset>0?72:30;
   for(let i=0;i<=stops;i++){
     const f=i/stops,lit=(.5+.5*cos(14*f-.88*t+sin(5*f+t*.52)))**3;
     const sheen=sin(PI*u)**2*Math.exp(-38*(f-moving)**2);
     const k=min(1,.16+.62*lit+.49*sheen);
     const within=(f*W-shape[0][0])/range;
     const feather=smooth(within/.29)*smooth((1-within)/.32);
     const factor=blend(1-fade+fade*smooth((f-.14)/.4),feather,inset)*(.67+.3*k);
     const r=Math.round(blend(low[0],high[0],k)),g=Math.round(blend(low[1],high[1],k)),b=Math.round(blend(low[2],high[2],k));
     grad.addColorStop(f,'rgba('+r+','+g+','+b+','+factor+')');
   }
   ctx.lineCap='round';ctx.strokeStyle=grad;
   function lane(points,weight,alpha){
     ctx.globalAlpha=alpha*light;ctx.lineWidth=weight;
     ctx.beginPath();ctx.moveTo(points[0],points[1]);
     ctx.bezierCurveTo(points[2],points[3],points[4],points[5],points[6],points[7]);
     ctx.bezierCurveTo(points[8],points[9],points[10],points[11],points[12],points[13]);
     ctx.stroke();
   }
   const guide=path.flat(),fold=new Float64Array(14),pale=new Float64Array(14);
   const twist=.62+.31*sin(t*.78),turn=cos(t*.58),crest=sin(.62*t+2);
   const rise=[.25,-1.47,.87+.42*turn,.56+.35*twist,.25+.7*twist-.42*turn,-1.22-.5*crest,.11];
   const warp=[-.02,.48,-.64,-.1,.44,.85,.19];
   // A deeper, slow counterfold belongs to the Settings background.
   if(back>.001){
     const m=710+37*turn;
     for(let j=18;j>=0;j--){
       const f=j/18;
       lane([-81,465+f*132+53*turn,235,269+106*f,266,760+f*80,551,m+77*f,
         836,2*m-760+74*f,1004,289+143*crest-121*f,1300,351-150*f+34*turn],.92,back*(.04+.21*(1-f)**2));
     }
   }
   const [hx,hy]=samplePose(path,.595+.17*sin(t*.61));
   haze(hx,hy,blend(396,range*.53,inset),blend(218,86,inset),.17*light);
   const [gx,gy]=samplePose(path,.25+.49*moving);
   if(u<1)haze(gx,gy,246,99,.145*sin(PI*u)**2);
   for(const [w,a] of [[33,.028],[14,.049],[5,.093]])lane(guide,w,a);
   // Draw both faces of the weave as long cubic strokes. The two middle
   // handles are mirrored. No frame-by-frame polyline or trail buffer.
   const count=28;
   for(let j=count;j>0;j--){
     const v=j/count,s=1-v,depth=width*v;
     const sweep=.72*sin(t*.71+v*2.32),kink=depth*turn;
     for(let i=0;i<7;i++){
       const k=i*2,dx=kink*warp[i],dy=depth*(rise[i]+sweep*warp[i]);
       fold[k]=guide[k]+dx;fold[k+1]=guide[k+1]+dy;
       pale[k]=guide[k]-dx*.72;
       pale[k+1]=guide[k+1]-.8*dy+depth*.25*(i-3)*crest;
     }
     const shine=(.5+.5*cos(v*11+t*.93))**3;
     lane(fold,.86,(.078+.38*s*s+.11*shine)*(1-v**4));
     if(j%2===0)lane(pale,.83,(.045+.26*s*s+.076*shine)*(1-v*v));
   }
   lane(guide,1.24,.91);
   const seeds=36;
   ctx.fillStyle=spark;
   for(let j=1;inset<1&&j<seeds;j++){
     const f=(j*.618034+t*.003)%1;
     const [x,y]=samplePose(shape,f),k=.5+.5*cos(t*.82+j*13.168);
     const yy=y+sin(j*62.13+.39*t)*(45+width*.89);
     const opacity=k*k*light*(1-fade+fade*smooth(f*3))*(1-inset);
     if(opacity<.11)continue;
     if(j%5===0)haze(x,yy,7,7,opacity*.28);
     ctx.globalAlpha=.54*opacity;ctx.fillRect(x,yy,1.32,1.32);
   }
   ctx.restore();
 }

 // A wide, feathered wave hands the travelling ribbon to the profile's
 // own cloth. Retarget from the last *composited* frame even if it was
 // partway through a previous handoff. No stacked animation loops or DOM.
 function portraitFrame(layer,t,time){
   const u=layer.changing&&!reduceMotion.matches?clamp01((t-layer.start)/layer.duration):1;
   const entering=!!layer.card;
   if(!entering&&u===1)return null;
   if(entering&&!layer.render){
     layer.render=window.RoyalFriends.portrait(layer.card);
     layer.origin=time;
   }
   const next=entering?layer.render((time-layer.origin)/.54,0):null;
   if(u===1){
     layer.changing=false;layer.opaque=true;layer.from=layer.mix=null;
     layer.frame=next;layer.height=band;
     return layer;
   }
   const p=smooth(u),progress=entering?p:1-p;
   // Redirects can briefly start an exit while player data is loading.
   // Until the leading edge of the mask actually reaches the frame, the
   // composited layer still fully covers the launcher underneath.
   if(!entering&&progress<.99)layer.opaque=false;
   layer.height=entering?blend(layer.firstHeight,band,p):layer.firstHeight;
   if(!layer.mix){
     layer.mix=document.createElement('canvas');
     layer.mix.width=W;layer.mix.height=320;
   }
   const c=layer.mix.getContext('2d'),h=layer.mix.height;
   // Let the folds settle into place at a different speed from the light.
   const bleed=.048*(1-progress),offset=entering?.74:.27;
   c.clearRect(0,0,W,h);
   c.drawImage(next||layer.from,-W*bleed*offset,-h*bleed*.38,W*(1+bleed),h*(1+bleed));
   const x=W*(-.54+2.08*progress);
   const wash=c.createLinearGradient(x-W*.45,0,x+W*.45,h*.48);
   wash.addColorStop(0,'#fff');wash.addColorStop(.5,'#ffffff84');wash.addColorStop(1,'#fff0');
   c.globalCompositeOperation='destination-in';c.fillStyle=wash;c.fillRect(0,0,W,h);
   if(entering&&layer.from){
     c.globalCompositeOperation='destination-over';
     c.drawImage(layer.from,0,0,W,h);
   }
   c.globalCompositeOperation='source-over';
   layer.frame=layer.mix;
   return layer;
 }

 const thread={
   key:null,shape:null,values:null,route:null,portrait:null,raf:0,alarm:0,time:0,last:0,seat:300,sub:3,
   moving(){return this.route||this.portrait?.changing},
   personalise(card,travel){
     const key=card?card.colour.toUpperCase()+card.flow:'';
     if(key===(this.portrait?.key||''))return;
     if(card){
       canvas.dataset.colour=card.colour;canvas.dataset.flow=card.flow;
     }else{
       delete canvas.dataset.colour;delete canvas.dataset.flow;
     }
     const from=this.portrait?.frame,changing=travel&&!reduceMotion.matches;
     this.portrait=card||changing&&from?{
       key,card,changing,from,frame:from,opaque:!!this.portrait?.opaque,firstHeight:this.portrait?.height||band,
       start:performance.now(),duration:card?860:680
     }:null;
     this.wake();
   },
   wake(){
     if(this.alarm){clearTimeout(this.alarm);this.alarm=0}
     if(!this.raf&&!paused())this.raf=requestAnimationFrame(this.draw);
   },
   sleep(){
     if(this.alarm)clearTimeout(this.alarm);
     if(this.raf)cancelAnimationFrame(this.raf);
     this.alarm=this.raf=0;
   },
   next(){
     // Travel at display rate. At rest, skip callbacks between 30 Hz paints
     // instead of waking on every refresh of a high refresh-rate display.
     if(this.moving()){this.wake();return}
     const wait=28-(performance.now()-this.last);
     if(wait>1)this.alarm=setTimeout(()=>{this.alarm=0;this.wake()},wait);
     else this.wake();
   },
   begin(key,travel,duration=FLOW_LENGTH){
     const changing=this.key!==key;
     if(changing)this.seat=seat;
     this.key=key;this.sub=part();
     const to=destination(key,this.time,this.seat);
     if(travel&&this.shape&&!reduceMotion.matches){
       // Keep the last painted control points, even during a redirect.
       const start=this.shape;
       const delta=to.shape[3][1]-start[3][1];
       const depth=delta*.105;
       const now=performance.now();
       const velocity=now-this.last<80?this.velocity:null;
       this.route={start:now,duration,path:{start,values:this.values,depth,duration,velocity}};
     }else{
       this.route=null;this.shape=to.shape;this.values=to.values;
     }
     if(!this.route){this.velocity=null;this.last=0}
     this.wake();
   },
   draw(t){
     this.raf=0;
     if(paused()||!this.key)return;
     // The account canvas scrolls with the content. Stop once the entire
     // field or its settled header leaves view. Scroll and resize wake it.
     if(scrollY>=H||(!this.moving()&&this.values[2]===1&&scrollY>this.values[3]+1))return;
     const dt=this.last?max(0,t-this.last):0;
     if(!this.moving()&&!reduceMotion.matches&&this.last&&dt<30){this.wake();return}
     if(!reduceMotion.matches)this.time+=min(85,dt)*.00054;
     this.last=t;
     if(this.key==='library')this.seat=reduceMotion.matches?seat:blend(this.seat,seat,1-Math.exp(-dt/116));
     const target=destination(this.key,this.time,this.seat);
     const u=this.route?clamp01((t-this.route.start)/this.route.duration):1;
     const pose=this.route?interpolate(this.route.path,target,u):target;
     if(this.route&&dt>0&&dt<80){
       this.velocity=pose.shape.map((pt,i)=>pt.map((v,d)=>max(-1.45,min(1.45,(v-this.shape[i][d])/dt))));
     }else this.velocity=null;
     this.shape=pose.shape;this.values=pose.values;
     this.tip=samplePose(this.shape,.5);
     if(this.portrait)this.portrait=portraitFrame(this.portrait,t,this.time);
     // Do not draw an entire launcher ribbon beneath an opaque portrait.
     if(!this.portrait?.opaque||(this.portrait.changing&&
       (this.values[2]<1||this.values[3]>this.portrait.height+.5)))paint(this.shape,this.values,this.time,u);
     else{
       ctx.clearRect(0,0,W,dirtyHeight);
       dirtyHeight=0;
     }
     if(this.portrait){
       const {frame,height}=this.portrait;
       ctx.drawImage(frame,0,0,W,height);
       dirtyHeight=max(dirtyHeight,Math.ceil(height)+1);
     }
     if(u>=1){
       this.route=null;
       if(!this.values[1]&&!this.portrait)return;
     }
     if(!reduceMotion.matches)this.next();
   }
 };
 thread.draw=thread.draw.bind(thread);
 function align(){
   if(!panel)return;
   measure();
   if(thread.key==='settings'&&part()!==thread.sub)thread.begin('settings',true,740);
   canvas.style.transform='translateY(-'+max(0,panel.scrollTop)+'px)';
   thread.wake();
 }
 const resize=new ResizeObserver(align);
 const changes=new MutationObserver(records=>{
   if(thread.key==='achievements'){
     // The catalogue can arrive after navigation or be replaced by Search.
     if(records.some(r=>r.target.matches('.ach-mosaic'))){observe();align()}
     return;
   }
   const current=panel?.querySelector('.pan-volume[aria-pressed=true]');
   if(current){resize.disconnect();resize.observe(field);resize.observe(panel);resize.observe(current)}
   align();
 });
 function observe(){
   changes.disconnect();resize.disconnect();
   resize.observe(field);resize.observe(panel);
   for(const e of panel.querySelectorAll('.pa-fold,.profile-identity,.a-top,.a-top h2,.a-total,.rf-head,.rt-gauge,.pan-volume[aria-pressed=true]'))resize.observe(e);
   const awards=panel.querySelector('.ach-mosaic');
   if(awards)changes.observe(awards,{childList:true});
   else changes.observe(panel,{subtree:true,attributes:true,attributeFilter:['aria-pressed','data-mix-tab']});
 }
 this.setCard=card=>{
   if(panel&&['profile','player'].includes(thread.key))thread.personalise(card,!paused());
 };
 this.show=(key,next,getHeader,card=null)=>{
   if(canvas.width!==W){canvas.width=W;canvas.height=H}
   const changed=thread.key!==key||next!==panel,travel=!!panel&&!reduceMotion.matches&&!paused();
   if(panel!==next){
     panel?.removeEventListener('scroll',align);
     next.addEventListener('scroll',align,{passive:true});
   }
   panel=next;readHeader=getHeader;measure();observe();
   thread.personalise(card,travel);
   if(changed){
     effect?.cancel();
     thread.begin(key,travel);
     // One short composited reveal replaces per-element delays. The UI stays
     // interactive from frame one and the ribbon can take its time to settle.
     if(travel){
       effect=next.animate([{opacity:.39,translate:'0 3px'},{opacity:1,translate:'0 0'}],
         {duration:320,easing:'cubic-bezier(.23,.73,.22,1)'});
     }
   }
   align();
 };
 this.stop=()=>{
   resize.disconnect();changes.disconnect();effect?.cancel();
   panel?.removeEventListener('scroll',align);
   panel=null;thread.key=thread.shape=thread.values=thread.route=thread.portrait=null;
   delete canvas.dataset.colour;delete canvas.dataset.flow;
   thread.sleep();thread.last=0;
   if(canvas.width!==1)canvas.width=canvas.height=1;
 };
 const visibility=()=>{
   if(paused())thread.sleep();
   else{thread.last=0;align()}
 };
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('repo-launcher-portal-visibility',visibility);
 const syncCover=()=>{
   obscured=covered();
   visibility();
 };
 window.addEventListener('repo-sprout-visibility',syncCover);
 window.addEventListener('repo-account-cover',syncCover);
 window.addEventListener('repo-winter-change',()=>{
   if(panel)thread.begin(thread.key,!paused(),700);
 });
 reduceMotion.addEventListener('change',()=>{
   if(reduceMotion.matches){thread.route=null;effect?.cancel()}
   thread.last=0;thread.wake();
 });
 this.journey=thread;
 }
};
