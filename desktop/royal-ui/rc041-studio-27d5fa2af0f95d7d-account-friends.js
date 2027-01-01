(()=>{
'use strict';
const escapeText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('en-GB');
const state=()=>window.repoAccount.state;
const motion=window.RoyalMixer?.motion||matchMedia('(prefers-reduced-motion: reduce)');
const letters=s=>[...String(s||'?')].slice(0,2).join('').toUpperCase();
const names=['crest','loop','drift','braid'];
const palette={Gold:'#EAC37B','Sea glass':'#61BFBD',Glacier:'#70AFE8',Iris:'#9E88F6',Orchid:'#DF8AD2',Rose:'#F47C83',Amber:'#FB9B51',Sage:'#9FC981'};
const valid=c=>typeof c==='string'&&/^#[a-f\d]{6}$/i.test(c);
const preset={colour:palette.Gold,flow:'crest'};
const account=()=>state().user?.id;
const username=()=>String(state().social?.username||state().character?.username||'').toLowerCase();
const key=()=> 'repo:royal:card:'+account();
let cacheOwner='',cards=new Map(),loaded=0,inflight=null,active='',term='',revision=0;
function reset(){
 if(cacheOwner===account())return;
 cacheOwner=account();cards.clear();loaded=0;inflight=null;active='';term='';revision++;
}
function mine(){
 reset();let saved;
 try{saved=JSON.parse(localStorage.getItem(key()))}catch{}
 const prefs=saved?.pending?saved:cards.get(username())||saved;
 return valid(prefs?.colour)&&names.includes(prefs.flow)?prefs:preset
}
async function load(){
 reset();
 if(!account()||Date.now()-loaded<60000)return;
 if(inflight)return inflight;
 const user=account(),r=revision;
 const request=window.repoAccount.api('friend-card').then(data=>{
   if(!Array.isArray(data.cards)||account()!==user||revision!==r)return;
   cards=new Map(data.cards.filter(c=>valid(c.colour)&&names.includes(c.flow)).map(c=>[String(c.username).toLowerCase(),c]));
   loaded=Date.now();
 }).catch(()=>{}).finally(()=>{if(inflight===request)inflight=null});
 inflight=request;
 return inflight
}
function styleOf(f){
 const name=f.username.toLowerCase(),pref=name===username()?mine():cards.get(name);
 if(pref)return pref;
 return fallback(name)
}
function fallback(name){
 let seed=0;for(const ch of name)seed=(Math.imul(31,seed)+ch.codePointAt(0))>>>0;
 const j=name==='covidpanda'?0:name==='emlux'?1:seed%4;
 return {colour:['#6dbec4','#ed837f','#a292db','#88b88b'][j],flow:names[j]}
}
// A public profile needn't be in the visitor's Friends list. Keep exact
// lookups out of the list cache and discard replies after an account switch.
async function visit(name){
 reset();
 const user=account(),target=name.toLowerCase();
 if(!user||!target)return null;
 if(target===username())return mine();
 if(cards.has(target)&&Date.now()-loaded<60000)return cards.get(target);
 try{
   const data=await window.repoAccount.api('friend-card',{lookup:target});
   if(user!==account())return null;
   const card=data.cards?.find(c=>String(c.username).toLowerCase()===target);
   if(valid(card?.colour)&&names.includes(card.flow))return card;
 }catch{
   if(user===account()&&cards.has(target))return cards.get(target);
 }
 return user===account()?fallback(target):null;
}
function dress(el,p){
 el.dataset.flow=p.flow;el.dataset.colour=p.colour;
 el.style.setProperty('--rf',p.colour)
}
function face(f){
 const display=f.display_name||f.username;
 return `<span class="rf-photo profile-initials">${escapeText(letters(display))}${window.repoAvatar?.markup(f.avatar,display)||''}${window.repoProfilePhotos?.markup(f.username,f.photo_version)||''}</span>`
}
function identity(f,presence){
 return `<div class="rf-person">${face(f)}<div><strong>${escapeText(f.display_name||f.username)}</strong><div class="rf-by"><span>@${escapeText(f.username)}</span><span class="rf-status ${f.online?'online':''}">${escapeText(presence)}</span></div></div></div>`
}
function rank(f){return `<div class="rf-rank"><img src="/rc041-studio-e8c0e0c9420dbc31-royal-wibs.svg" alt=""><b>${fmt(f.repo_score)}</b><small>RepoScore</small></div>`}
const icons={add:'M16 21v-3c0-6-13-6-13 0v3M13 7a3.8 3.8 0 1 0-7.6 0A3.8 3.8 0 1 0 13 7ZM19 6v6m-3-3h6',arrow:'M4 12h16m-6-6 6 6-6 6',more:'m6 9 6 6 6-6',search:'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0Zm-2 5 6 6',chat:'M3 6q0-2 2-2h14q2 0 2 2v10q0 2-2 2H8l-5 3ZM8 11h.1m4 0h.1m4 0h.1',game:'M3 10c.6-3 2-4 5-4h8c3 0 4.4 1 5 4l1 7c0 2-2 3-4 1l-3-3H9l-3 3c-2 2-4 1-4-1Zm3 .8h4m-2-2v4m8-2h.1m2-1h.1',cup:'M6 3h12v7a6 6 0 0 1-12 0ZM6 5H2q0 8 6 8m10-8h4q0 8-6 8m-4 3v5m-5 0h10',wmWave:'M4 14 2 9q1-2 3 0l4 4-4-8q0-3 3-1l4 7-2-8q2-2 3 0l3 8-1-6q2-2 3 1l2 8c0 8-9 10-13 5L3 15q0-3 3-1l2 1'};
const icon=(id,w=18)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;
function recent(f,games){
 const s=state().social||{},a=(s.friend_activity||[]).filter(a=>a.username===f.username).sort((a,b)=>Number(b.last_played)-Number(a.last_played))[0];
 const g=games.find(g=>g.id===(f.online&&f.current_game||a?.game));
 if(!g)return `<span class="rf-none">${icon('game')} No recent games</span>`;
 const date=new Date(Number(a?.last_played));
 const meta=f.online&&f.current_game?'Playing now':[(a.played_ms/3600000).toFixed(1)+' hrs',isNaN(+date)?'':date.toLocaleDateString('en-GB',{day:'numeric',month:'short'})].filter(Boolean).join(' · ');
 return `<button type="button" class="rf-recent" data-rf-game="${escapeText(g.id)}"><span class="rf-game">${window.repoGameBanners?.artwork(g.id)||icon('game',28)}</span><span><small>${f.online&&f.current_game?'Now playing':'Last played'}</small><b>${escapeText(g.name)}</b><em>${escapeText(meta)}</em></span>${icon('arrow',15)}</button>`
}
function selectGame(btn){
 const menu=document.querySelector('#account-menu'),lib=menu.querySelector('#launcher-library-tab');
 if(lib){
  lib.click();
  const find=()=>[...menu.querySelectorAll('button.pan-volume')].find(el=>el.dataset.title===btn.dataset.rfGame);
  const select=()=>{const tile=find();if(!tile)return false;tile.click();tile.focus({preventScroll:true});return true};
  if(select())return;
  const o=new MutationObserver(()=>{if(select())o.disconnect()});
  o.observe(menu,{childList:true,subtree:true});setTimeout(()=>o.disconnect(),1250)
 }else{btn.dataset.game=btn.dataset.rfGame}
}
function mount(host,{state:s,games,filter,route}){
 reset();const social=s.social||{},list=social.friends||[],friends=list.filter(f=>f.status==='accepted'),groups={all:friends,online:friends.filter(f=>f.online),requests:list.filter(f=>f.status==='pending'),blocked:social.blocks||[]};
 const labels={all:'All friends',online:'Online',requests:'Requests',blocked:'Blocked'};
 // A failed refresh leaves the last successful snapshot in the account service.
 // Never turn an unavailable list into four reported zero counts.
 const failed=!!s.socialError,unavailable=failed&&!Array.isArray(s.social?.friends);
 const notice=failed?`<div class="rf-retry"><span role="status">${unavailable?'Couldn’t load your friends.':'Couldn’t refresh your friends. Showing the last saved list.'}</span><button type="button" class="rf-link" data-refresh>Try again</button></div>`:'';
 if(!Object.hasOwn(groups,filter))filter='all';
 const rows=groups[filter],empty={all:'No friends yet',online:'No friends online',requests:'No pending requests',blocked:'No blocked players'};
 const was=host.querySelector('.rf-page'),searching=was?.querySelector('input')===document.activeElement;
 if(route||!was)term='';
 const pos=searching?document.activeElement.selectionStart:0;
 function line(f){
   const u=escapeText(f.username),g=games.find(g=>g.id===f.current_game);
   const incoming=f.requester?.toLowerCase()!==username();
   const pending=filter==='requests',blocked=filter==='blocked';
   const status=blocked?'Blocked':pending?(incoming?'Wants to be your friend':'Request sent'):f.online?(g?'Playing '+g.name:'Online'):'Offline';
   const act=(k,v)=>`<button type="button" class="rf-btn" data-friend-action="${k}" data-player="${u}">${v}</button>`;
   if(pending||blocked)return `<article class="rf-entry" data-player-id="${u}">${identity(f,status)}<div>${blocked?act('unblock','Unblock'):incoming?act('accept','Accept')+act('decline','Decline'):act('cancel','Cancel request')}${blocked?'':`<button data-friend-profile="${u}">View profile</button>`}</div></article>`;
   return `<article class="rf-card" data-player-id="${u}">
    <canvas class="st-cloth" aria-hidden="true"></canvas>
    <button class="rf-select" aria-label="Show ${u}’s actions">${icon('more')}</button>
    ${identity(f,status)}${rank(f)}
    <div class="rf-actions"><button class="rf-btn" data-message-player="${u}">${icon('chat')}Message</button>
     <button class="rf-link" data-friend-profile="${u}">View profile ${icon('arrow',16)}</button>
     ${recent(f,games)}
    </div>
   </article>`
 }
 host.innerHTML=`<div class="rf-page"><header class="rf-head"><h2>Friends</h2><button type="button" class="rf-btn" data-add-friend>${icon('add')}Add friend</button></header>
 <div class="rf-body"><div class="rf-tools"><nav aria-label="Friends filters">${Object.keys(groups).map(k=>`<button data-filter="${k}" aria-pressed="${filter===k}">${labels[k]} <small>${unavailable?'—':groups[k].length}</small></button>`).join('')}</nav><label>${icon('search')}<input type="search" placeholder="Search friends" aria-label="Search friends" autocomplete="off"></label></div>
 ${notice}
 <div class="rf-list">${rows.map(line).join('')}</div><div class="rf-empty" role="status" hidden></div></div></div>`;
 const page=host.firstElementChild,search=page.querySelector('input'),items=[...page.querySelectorAll('[data-player-id]')],note=page.querySelector('.rf-empty');
 const current=()=>items.filter(el=>!el.hidden);
 function select(el){
   if(el)active=el.dataset.playerId;
   for(const card of items){
     if(!card.matches('.rf-card'))continue;
     const on=card===el;card.dataset.open=on;
     card.querySelector('.rf-select').setAttribute('aria-expanded',on);
     card.querySelector('.rf-actions').inert=!on;
   }
 }
 function apply(){
   term=search.value;const q=term.trim().toLowerCase().replace(/^@/,'');
   items.forEach((el,i)=>el.hidden=!!q&&!((rows[i].display_name||'')+' '+rows[i].username).toLowerCase().includes(q));
   const visible=current();note.hidden=!!visible.length||failed;
   note.textContent=rows.length?'No matching friends':empty[filter];
   select(visible.find(x=>x.dataset.playerId===active)||visible[0])
 }
 search.value=term;search.oninput=apply;apply();
 if(searching){search.focus({preventScroll:true});search.setSelectionRange(pos,pos)}
 page.onclick=e=>{
   const b=e.target.closest('.rf-select');if(b)select(b.closest('article'));
   const game=e.target.closest('[data-rf-game]');if(game)selectGame(game)
 };
 page.onkeydown=e=>{
   const b=e.target.closest('.rf-select');if(!b||!['ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();const els=current(),to=els[(els.indexOf(b.closest('article'))+(e.key==='ArrowDown'?1:-1)+els.length)%els.length];
   select(to);to.querySelector('.rf-select').focus()
 };
 let stop;
 function paint(){
   if(!page.isConnected)return;
   let changed=false;
   items.forEach((el,i)=>{
     const pref=styleOf(rows[i]);
     if(el.dataset.flow===pref.flow&&el.dataset.colour===pref.colour)return;
     dress(el,pref);changed=true;
   });
   if(!changed&&stop)return;
   stop?.();stop=mountSatin(page)
 }
 if(items.some(el=>el.matches('.rf-card'))){paint();if(Date.now()-loaded>=60000)load().then(paint)}
}

function editor(){
 const host=document.createElement('section'),s=state(),user=account(),f={...s.social?.profile,username:s.character?.username||username()};
 f.online=!f.invisible;
 host.className='rf-editor';let saved=mine(),value=saved.colour,flow=saved.flow,stop,busy=false,loading=true;
 host.setAttribute('aria-label','Friends card colour & flow');
 let changedColour=false,changedFlow=false,preview='',frame=0;
 host.innerHTML=`
 <div class="rf-card rf-demo"><canvas class="st-cloth" aria-hidden="true"></canvas>${identity(f,f.invisible?'Offline':'Online')}${rank(f)}</div>
 <div class="rf-palette"><div><h3>Friends card colour</h3><div class="rf-swatches" role="group" aria-label="Friends card colour">${Object.entries(palette).map(([label,c])=>`<button type="button" style="--sw:${c}" aria-label="${label}" title="${label}" data-shade="${c}"></button>`).join('')}</div></div>
 <div><h3>Custom colour</h3><div class="rf-colour"><input type="color" aria-label="Custom colour"><input aria-label="Hex colour" type="text" maxlength="7" spellcheck="false"></div></div></div>
 <h3>Flow pattern</h3><div class="rf-patterns" role="group" aria-label="Flow pattern">${names.map(n=>`<button type="button" data-flow-pick="${n}">${flowGlyph(n)}${n.charAt(0).toUpperCase()+n.slice(1)}</button>`).join('')}</div>
 <footer><button type="button" class="rf-link rf-reset">Restore defaults</button><span role="status"></span><button type="button" class="rf-cancel">Undo</button><button type="button" class="rf-btn rf-save">Save card</button></footer>`;
 const get=k=>host.querySelector(k),card=get('.rf-card'),hex=get('[type=text]'),picker=get('[type=color]'),save=get('.rf-save'),status=get('[role=status]');
 function show(typing=false){
   const bad=!valid(value);
   const same=value===saved.colour&&flow===saved.flow;
   save.disabled=loading||busy||bad||(!saved.pending&&same);
   get('.rf-cancel').hidden=same;
   hex.setAttribute('aria-invalid',String(bad));
   status.textContent=bad?'Use six hex digits.':same&&saved.pending?'Saved on this device. Retry to sync.':'';
   save.textContent=same&&saved.pending?'Retry sync':'Save card';
   if(bad)return;
   if(!typing)hex.value=value;
   picker.value=value;
   host.style.setProperty('--rf',value);
   host.querySelectorAll('[data-shade]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.shade===value.toUpperCase()));
   host.querySelectorAll('[data-flow-pick]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.flowPick===flow));
   dress(card,{colour:value,flow});
   if(host.isConnected&&preview!==value+flow&&!frame)frame=requestAnimationFrame(()=>{
     frame=0;
     if(!host.isConnected||!valid(value)||preview===value+flow)return;
     // Keep the last lit frame until the replacement fabric is ready.
     const cloth=get('.st-cloth');
     if(preview&&!motion.matches&&cloth.width>1&&cloth.offsetWidth){
       card.querySelector('.rf-afterglow')?.remove();
       const still=document.createElement('canvas');
       still.className='rf-afterglow';still.setAttribute('aria-hidden','true');
       still.width=cloth.width;still.height=cloth.height;
       still.getContext('2d').drawImage(cloth,0,0);
       card.append(still);
       const fade=still.animate([{opacity:1},{opacity:0}],{duration:390,easing:'cubic-bezier(.24,.7,.2,1)'});
       fade.onfinish=fade.oncancel=()=>still.remove();
     }
     preview=value+flow;stop?.();stop=mountSatin(host)
   });
 }
 get('.rf-cancel').onclick=()=>{changedColour=changedFlow=false;value=saved.colour;flow=saved.flow;show()};
 host.querySelectorAll('[data-shade]').forEach(b=>b.onclick=()=>{changedColour=true;value=b.dataset.shade;show()});
 host.querySelectorAll('[data-flow-pick]').forEach(b=>b.onclick=()=>{changedFlow=true;flow=b.dataset.flowPick;show()});
 get('.rf-reset').onclick=()=>{changedColour=changedFlow=true;value=preset.colour;flow=preset.flow;show()};
 picker.oninput=()=>{changedColour=true;value=picker.value.toUpperCase();show()};
 hex.oninput=()=>{changedColour=true;value='#'+hex.value.trim().replace(/^#/,'').toUpperCase();show(true)};
 save.onclick=async()=>{
   if(save.disabled||user!==account())return;
   const item={colour:value,flow};busy=true;save.disabled=true;status.textContent='Saving…';revision++;
   let pending=true;
   try{pending=!(await window.repoAccount.api('friend-card',item)).ok}catch{}
   if(account()!==user)return;
   let stored=false;
   try{localStorage.setItem(key(),JSON.stringify({...item,pending}));stored=true}catch{}
   busy=false;
   if(stored||!pending){
     saved={...item,pending};cards.set(username(),item);
     window.dispatchEvent(new Event('repo-friend-cards'));
   }
   show();
   if(value===item.colour&&flow===item.flow)status.textContent=pending?(stored?'Saved on this device. Retry to sync.':'Couldn’t save. Try again.'):'Friends card saved.';
 };
 show();queueMicrotask(()=>{if(!host.isConnected)return;window.repoAvatar?.hydrate(host);if(!stop)show(changedColour&&document.activeElement===hex)});
 load().then(()=>{
   if(account()!==user||!host.isConnected)return;
   // A player can edit one field while the other is still arriving from the server.
   loading=false;saved=mine();
   if(!changedFlow)flow=saved.flow;
   if(!changedColour)value=saved.colour;
   show(document.activeElement===hex&&changedColour)
 });
 return host;
}


function flowGlyph(flow){
 const art={
  crest:'M0 26 C20 28 34 -3 51 5 S77 31 101 12',
  loop:'M1 24 C24 41 98 5 53 5 C9 5 68 41 101 13',
  drift:'M0 6 C24 3 28 37 55 18 S85 2 100 14',
  braid:'M0 9 Q13 -4 25 12 T50 15 T75 12 T100 15 M0 18 Q13 34 25 18 T50 14 T75 17 T100 14'
 };
 return '<svg width="93" height="34" viewBox="0 0 102 34" aria-hidden="true" fill="none" stroke="currentColor">'+[0,1,2,3,4].map(i=>'<path transform="translate(0 '+(i*1.65)+')" opacity="'+(1-i*.19)+'" d="'+art[flow]+'"/>').join('')+'</svg>'
}
// The profile and the Friends list share the exact same weave, cadence and
// lighting. RoyalSilk owns scheduling for a profile, even during navigation.
function fabric(el,index,profile){
  const W=1106,H=320,scale=profile?1.25:Math.min(1.5,Math.max(1,devicePixelRatio)),reduce=motion;
  const {sin,cos,PI,exp}=Math, tau=2*PI;
    const panel=el.parentElement;
    const settings=profile||panel.dataset;
    const secondCard=!profile&&(panel.classList.contains('st-p1')||settings.member==='1'||index===1);
    const flow=settings.flow||(secondCard?'loop':'crest'),rose=flow==='loop';
    const custom=valid(settings.colour);
    const tint=custom?settings.colour:secondCard?'#ed766d':'#6dbec4';
    const mix=(a,b,q)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-q)+parseInt(b.slice(i,i+2),16)*q).toString(16).padStart(2,'0')).join('');
    const pale=mix(tint,rose?'#fff5cd':'#ecffff',.67);
    const deep=custom?mix(tint,'#1f1827',.32):secondCard?'#c84953':'#2780a0';
    const gold=rose?'#ffdc9d':'#f5cd85';
    el.width=W*scale;el.height=H*scale;
    const screen=el.getContext('2d');
    screen.scale(scale,scale);
    // Cache each translucent fold independently for this card's colour and
    // pattern. Only visible cards hold textures and only the light, motion
    // and sparks need to be composited again on the following frames.
    const folds=[];
    let c=screen;
    // Keep the two fabrics independent of the user's colour selection.
    function thread(a,b){
      const g=c.createLinearGradient(220,0,W,0);
      for(const [position,col] of [[0,a+'00'],[.21,a+'77'],[.4,a+'fb'],[.51,b],[.61,a+'c0'],[.73,a+'60'],[.83,a+'28'],[1,a+'a2']])g.addColorStop(position,col);
      return g;
    }
    const silk=thread(tint,pale),light=thread(gold,'#fff0c4');
    function bloom(ink,size){
      const b=document.createElement('canvas');
      b.width=b.height=size;
      const bg=b.getContext('2d'),r=size/2,fill=bg.createRadialGradient(r,r,0,r,r,r);
      for(const [z,a] of [[0,'ff'],[.24,'b2'],[.58,'3e'],[.83,'09'],[1,'00']])fill.addColorStop(z,ink+a);
      bg.fillStyle=fill;bg.fillRect(0,0,size,size);return b;
    }
    const haze=bloom(deep,200),lit=bloom(gold,150),spark=bloom(pale,36),ember=bloom(gold,36);
    function halo(image,x,y,w,h,amount){
      c.globalAlpha=amount;c.drawImage(image,x-w,y-h,w*2,h*2);
    }
    let seed=rose?477:199;
    const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const dust=Array.from({length:rose?56:103},(_,i)=>({
      x:236+rand()*910,y:rand(),phase:rand()*tau,speed:rand()*.009+.005,
      radius:.35+rand()**3*(rose?1.65:.72),bright:i%7===0,warm:rand()<(rose?.6:.3)
    }));
    const open=()=>!profile&&panel.dataset.open==='false'?0:1;
    // Recreate the card's tinted backing and edge mask offscreen. Keeping
    // these on the frame lets a redirect blend out the last visible portrait.
    let mask,ground;
    if(profile){
      mask=screen.createLinearGradient(0,0,W,0);
      for(const [x,a] of [[.15,.05],[.3,.16],[.49,1],[.71,1],[.87,.3],[1,.62]])mask.addColorStop(x,'rgba(0,0,0,'+a+')');
      ground=screen.createLinearGradient(0,0,W,H*.5);
      ground.addColorStop(0,mix('#0b1111',tint,.10));
      ground.addColorStop(.63,mix('#091114',tint,.19));
      ground.addColorStop(1,mix('#0e1011',tint,.11));
    }
    let expanded=open();
    return (t,dt)=>{
      if(!profile&&(panel.hidden||!panel.offsetWidth))return;
      const ease=1-exp(-dt*5.5);
      expanded=reduce.matches?open():expanded+(open()-expanded)*ease;
      const a=sin(t*.47+.25),b=sin(t*.66+1.1),d=sin(t*.36-1.8);
      const push=13*a, lift=8*b, closed=1-expanded;
      const spread=.87+.13*expanded+.035*d;
      c.clearRect(0,0,W,H);
      c.globalCompositeOperation='source-over';
      halo(haze,632+push,91+lift,323,231,.41);
      halo(lit,rose?667+push:726+push,113+lift,194,168,.155);
      halo(haze,1080,248,232,153,.16);
      // The front weave rolls through two peaks, with a separate gold counterfold.
      const first=570+push+18*closed,top=40+lift+17*closed;
      const second=775+push*.65,valley=145+15*d+26*closed;
      function crest(layer,v){
        const f=v*spread,u=f*f;
        c.beginPath();
        if(layer===0){
          c.moveTo(-55,241);
          c.bezierCurveTo(252,363-143*f,first-181,top+u*170,first,top+151*f);
          c.bezierCurveTo(first+99,top+231*f,second-85,valley+63*f,second,valley+70*f);
          c.bezierCurveTo(second+146,valley+82*f,951,3+u*200,1167,63+f*87);
        }else if(layer===1){
          c.moveTo(10,217);
          c.bezierCurveTo(404,379-104*f,499+push,110+lift+u*144,678+push,109+lift+133*f);
          c.bezierCurveTo(857+push,108+lift+141*f,962,319-115*f,1170,144-68*f);
        }else{
          c.moveTo(-53,32);
          c.bezierCurveTo(331,325+f*86,476+push,268+124*f,683+push,149+8*a-59*f);
          c.bezierCurveTo(890+push,30+16*a-242*f,984,15+142*u,1192,284-256*f);
        }
      }
      // A long rolled hem folds inward, then sweeps up behind the score.
      const fold=628-18*b-15*closed,peak=45+8*d+12*closed;
      function curl(layer,v){
        const f=v*spread,u=f*f;
        c.beginPath();
        if(layer===0){
          c.moveTo(-44,35+80*f);
          c.bezierCurveTo(290,34+142*f,350,232+lift+63*f,536+push,176+lift+57*f);
          c.bezierCurveTo(722+2*push,120+lift+51*f,fold+225-48*f,peak+42+73*u,fold+35*f,peak+105*f);
          c.bezierCurveTo(fold-225+118*f,peak-42+210*f-73*u,655+push,186+49*f,807+push,192+15*d+47*f);
          c.bezierCurveTo(975,199+26*d+46*f,1002,60+116*u,1187,49+102*f);
        }else if(layer===1){
          c.moveTo(-30,260);
          c.bezierCurveTo(210,322-137*f,403,69+lift+29*f,549+push,88+lift+117*f);
          c.bezierCurveTo(695+push,107+lift+205*f,824,294-34*f,1165,77+109*f);
        }else{
          c.moveTo(-71,49);
          c.bezierCurveTo(212,124+11*f,410+push,287+99*f,673+push,146+lift-49*f);
          c.bezierCurveTo(936+push,5+lift*2-197*f,1007,22+214*u,1187,232-124*f);
        }
      }
      function drift(layer,v){
        const f=v*spread,r=sin(t*.35+layer*1.36),h=18*r;
        const x=682+72*r-64*layer, y=148+40*layer+f*73+h;
        c.beginPath();c.moveTo(-74,50+47*layer+122*f);
        c.bezierCurveTo(299,-85+layer*89+f*177, x-175,y+140-35*f, x,y);
        c.bezierCurveTo(x+175,y-140+35*f,963, -65+76*layer+f*128,1196,161+35*layer+48*f);
      }
      function braid(layer,v){
        const f=v*spread,phase=t*.48+layer*tau/3+f*.59;
        const step=100,k=tau/(step*5.6);
        const pos=x=>[x,155+(66-19*f)*sin((x-324)*k+phase)+f*31+11*sin(t*.27+x*.006)];
        const slope=x=>(66-19*f)*k*cos((x-324)*k+phase)+.066*cos(t*.27+x*.006);
        c.beginPath();c.moveTo(...pos(-50));
        for(let x=-50;x<1130;x+=step){
          const [,y]=pos(x),[nx,ny]=pos(x+step);
          c.bezierCurveTo(x+step/3,y+slope(x)*step/3,nx-step/3,ny-slope(nx)*step/3,nx,ny);
        }
      }
      const path=flow==='braid'?braid:flow==='drift'?drift:rose?curl:crest;
      function stroke(layer,v,width,opacity){
        c.lineWidth=width;c.globalAlpha=opacity;path(layer,v);c.stroke();
      }
      if(!folds.length)for(const layer of [1,0,2]){
        const texture=document.createElement('canvas');
        texture.width=el.width;texture.height=el.height;
        c=texture.getContext('2d');
        c.scale(scale,scale);
        c.strokeStyle='#fff';
        const weight=(layer===1?.5:layer===2?.8:1)*(.93+.07*expanded);
        stroke(layer,.08,58,.037*weight);
        stroke(layer,.038,26,.055*weight);
        stroke(layer,.015,11,.061*weight);
        stroke(layer,.006,4,.085*weight);
        const count=layer===2?21:layer===1?23:33;
        for(let j=count;j>0;j--){
          const v=j/count;
          const gloss=.5+.5*cos(v*11-t*.62+layer*.9);
          const alpha=(.095+.30*(1-v)**3+.117*gloss**3)*(1-v**2);
          stroke(layer,v,.84,alpha*weight);
        }
        stroke(layer,0,1.27,weight*.93);
        c.globalCompositeOperation='source-in';
        c.globalAlpha=1;c.fillStyle=layer===2?light:silk;c.fillRect(0,0,W,H);
        c.globalCompositeOperation='source-over';
        folds.push(texture);
      }
      c=screen;
      // Each pattern carries a separate cadence. Opposing layers pass at
      // different speeds. Vertical motion stays in the cropped bleed.
      const phase=t*({crest:.52,loop:.64,braid:.82,drift:.39}[flow]||.5);
      for(let j=0;j<folds.length;j++){
        const p=phase*(1+.21*j)+j*2.73+(rose?.6:0);
        const offset=(j===1?22:14)*sin(p);
        const driftY=(j===1?6:10)*cos(p*.83)+closed*(j===0?-4:6);
        c.globalAlpha=.93+.07*cos(p*1.38+1.3);
        c.drawImage(folds[j],-25+offset,-17+driftY,W+50,H+34);
      }
      const line=phase*.72;
      halo(spark,634+125*sin(line),125+55*cos(phase),156,109,.085+.045*cos(line));
      halo(lit,814+116*cos(phase*.9),141+30*sin(line+1.4),111,65,.081);
      for(const p of dust){
        const progress=(p.y+t*p.speed)%1;
        const x=p.x+(rose?16*sin(t*.42+p.phase):11*sin(t*.25+p.phase));
        const y=(rose?1-progress:progress)*H;
        const fade=sin(progress*PI)*(.61+.23*sin(p.phase+t*.96));
        const size=p.radius*(1+.09*sin(t*.7+p.phase));
        const star=p.warm?ember:spark;
        if(p.bright||size>1.1)halo(star,x,y,6*size,6*size,fade*.46);
        c.fillStyle=p.warm?gold:pale;c.globalAlpha=fade*(rose?.76:1);
        c.beginPath();c.arc(x,y,size,0,tau);c.fill();
        if(!rose&&p.bright){
          c.globalAlpha=fade*.46;c.fillRect(x-.42,y-4,.84,8);c.fillRect(x-2.75,y-.42,5.5,.84);
        }
      }
      if(profile){
        c.globalAlpha=1;
        c.globalCompositeOperation='destination-in';c.fillStyle=mask;c.fillRect(0,0,W,H);
        c.globalCompositeOperation='destination-over';c.fillStyle=ground;c.fillRect(0,0,W,H);
        c.globalCompositeOperation='source-over';
        return el;
      }
    };
}
function mountSatin(stack){
  const reduce=motion,listeners=new AbortController(),signal=listeners.signal;
  // Allocate the high-density buffers only for cards near the viewport.
  const panels=[...stack.querySelectorAll('canvas.st-cloth')];
  const pieces=new Map();
  let frame=0,timer=0,last=0,time=0,done=false;
  const ready=()=>pieces.size&&!document.hidden&&document.documentElement.dataset.repoPortalVisible!=='false'&&!!stack.closest('dialog[open]')&&!stack.closest('[hidden],[inert],[data-royal-covered]')&&!document.querySelector('#sprout-preview[open]:not([data-leaving])');
  function cancelPaint(){
    clearTimeout(timer);cancelAnimationFrame(frame);timer=frame=0
  }
  function nextFrame(){
    timer=0;
    if(!done&&ready()&&!reduce.matches)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!stack.isConnected){stop();return}
    if(!ready())return;
    if(!last||now-last>=31){
      const dt=last?Math.min(.075,(now-last)/1000):0;
      last=now;time+=dt;
      for(const paint of pieces.values())paint(time,dt);
    }
    // Sleep through most of the 30 fps interval, especially on 144–240 Hz displays.
    if(!reduce.matches){
      const wait=last+25-performance.now();
      if(wait>0)timer=setTimeout(nextFrame,wait);
      else nextFrame()
    }
  }
  function sync(){
    if(done)return;
    cancelPaint();last=0;
    tick(performance.now());
  }
  const watcher=new MutationObserver(sync);
  const sight=new IntersectionObserver(entries=>{
    if(done)return;
    for(const {target:el,isIntersecting} of entries){
      if(isIntersecting){
        if(!pieces.has(el))pieces.set(el,fabric(el,panels.indexOf(el)));
      }else if(pieces.delete(el))el.width=el.height=1;
    }
    sync();
  },{rootMargin:'90px 0px'});
  function stop(){
    done=true;cancelPaint();watcher.disconnect();sight.disconnect();listeners.abort();
  }
  for(let el=stack;el;el=el.parentElement)watcher.observe(el,{childList:true,attributes:true,attributeFilter:['hidden','inert','open']});
  for(const panel of stack.querySelectorAll('.rf-card'))watcher.observe(panel,{attributes:true,attributeFilter:['data-open']});
  for(const el of panels)sight.observe(el);
  document.addEventListener('visibilitychange',sync,{signal});window.addEventListener('repo-launcher-portal-visibility',sync,{signal});
  window.addEventListener('repo-sprout-visibility',sync,{signal});
  window.addEventListener('repo-account-cover',sync,{signal});
  reduce.addEventListener('change',sync,{signal});sync();
  return stop;
}


function wmFlight(){
 // A folded-metal paper plane. Narrow strands echo the header, then fade at the fold.
 const strands=Array.from({length:21},(_,n)=>{
   const f=n/20;
   return `<path d="M-8 ${98+13*f} C140 ${94-68*f} 196 ${180-18*f} 312 ${137+5*f} S479 ${154+12*f} 530 ${105+3*f} C567 ${66+11*f} 508 ${39-21*f} 496 ${84-f*27} C484 ${135-f*14} 547 ${139-f*23} 576 103" stroke="url(#wm-silk)" opacity="${n===0?.92:.42-f*.28}" stroke-width="${n===0?1.25:.66}"/>`
 }).join('');
 return `<svg aria-hidden="true" viewBox="0 0 1140 190" class="wm-flight" fill="none">
 <defs>
  <linearGradient id="wm-silk"><stop stop-color="var(--wm-tint)" stop-opacity="0"/><stop offset=".5" stop-color="var(--wm-tint)"/><stop offset=".91" stop-color="#e9b976"/><stop offset="1" stop-color="#fff5c0"/></linearGradient>
  <linearGradient id="wm-top" x2="1" y2=".4"><stop stop-color="#a56b2e"/><stop offset=".17" stop-color="#f5c783"/><stop offset=".5" stop-color="#ffefbd"/><stop offset=".86" stop-color="#d89f4f"/><stop offset="1" stop-color="#ffeab4"/></linearGradient>
  <linearGradient id="wm-sail" x1=".1" y1=".3" x2=".8" y2="1"><stop stop-color="#9e6028"/><stop offset=".34" stop-color="#e7aa58"/><stop offset=".78" stop-color="#ffe7aa"/><stop offset="1" stop-color="#a96927"/></linearGradient>
  <linearGradient id="wm-edge" x2=".1" y2="1"><stop stop-color="#ffdd91"/><stop offset=".47" stop-color="#74451a"/><stop offset="1" stop-color="#f6c677"/></linearGradient>
  <path id="wm-star" d="M0 -8Q1 -1 6 0Q1 1 0 8Q-1 1 -6 0Q-1 -1 0 -8Z" fill="#ffdb99"/>
 </defs>
 <g class="wm-lines">${strands}</g>
 <g class="wm-flight-sky">${[[461,107,.57],[517,38,.76],[633,103,.57],[668,77,1],[599,144,.6],[547,155,.44],[393,128,.46],[691,117,.45]].map(([x,y,s],n)=>`<use href="#wm-star" transform="translate(${x} ${y}) scale(${s})" style="animation-delay:-${.71*n}s"/>`).join('')}
 ${Array.from({length:47},(_,n)=>`<circle cx="${574+Math.sin(n*61)*(65+n*3.2)}" cy="${90+Math.sin(12*n)*(45+n*.88)}" r="${n%4===0?1.12:.76}" fill="#ffd585" opacity="${.22+n%6*.09}"/>`).join('')}</g>
 <g class="wm-plane">
  <path d="M564 93 640 31 558 139Z" fill="url(#wm-edge)" stroke="#e3ba76" stroke-width=".85"/>
  <path d="M580 98 558 139 596 115Z" fill="#996331"/><path d="M580 98 558 139 587 111Z" fill="#61411c"/>
  <path d="M512 74 640 31 564 93Z" fill="url(#wm-top)" stroke="#ffedbe" stroke-linejoin="round"/>
  <path d="M512 74 615 42 557 78Z" fill="#fff7d2" opacity=".34"/>
  <path d="M579 101 640 31 615 139Z" fill="url(#wm-sail)" stroke="#ffdc93" stroke-width="1.25" stroke-linejoin="round"/>
  <path d="M579 101 640 31 601 93Z" fill="#ffe9a6" opacity=".6"/>
  <path d="m581 101 34 37 24-104" stroke="#fff2c3" stroke-width="1.15"/>
  <path d="M558 139 578 101 640 31" stroke="#fff1aa" stroke-width="1.3"/>
  <use href="#wm-star" transform="translate(637 34) scale(.85)"/>
 </g></svg>`
}

// Reuse the live private conversation controls, including retries, receipts, calls,
// image drafts and Wibs emotes. The Messages hotbar continues to open the inbox.
function chat({button,drawer,conversation,history,input,composer,friend,close}){
 const menu=button.closest('#account-menu[open]');
 if(!menu||!friend||drawer.open)return null;
 const container=drawer.parentNode,next=drawer.nextSibling,stage=menu.querySelector('#account-content');
 const room=document.createElement('section');
 room.className='rf-room';room.setAttribute('aria-label','Messages with '+friend.username);
 const ctx=new AbortController(),opts={signal:ctx.signal};
 const panel=document.createElement('aside');panel.hidden=true;panel.className='rf-profile';
 const recentGames=(state().social?.friend_activity||[]).filter(a=>a.username===friend.username);
 const games=Object.entries({craftydd:'Craftydd',morogue:'Morogue',kure:'KURE',moratales:'MoraTales',manager:'Velmora Manager','comp-run':'COMP-RUN'}).map(([id,name])=>({id,name}));
 panel.innerHTML=rank(friend)+recent(friend,games)+`<button type="button" class="rf-full" data-friend-profile="${escapeText(friend.username)}">Full profile →</button>`;
 const header=conversation.querySelector('.repo-conversation-head');
 const status=header.querySelector('.repo-peer-info p');
 if(status)status.dataset.handle='@'+friend.username;
 const deco=document.createElement('div');deco.className='rf-thread';deco.innerHTML='<canvas class="st-cloth" aria-hidden="true"></canvas>';
 dress(deco,styleOf(friend));room.style.setProperty('--wm-tint',styleOf(friend).colour);
 const info=document.createElement('button');info.className='rf-info';info.type='button';info.textContent='View profile';
 info.setAttribute('aria-expanded','false');
 function details(value){
  info.textContent=value?'Hide profile':'View profile';info.setAttribute('aria-expanded',String(value));panel.hidden=!value;
  room.classList.toggle('rf-inspect',value);
  if(value&&!motion.matches)panel.animate([{opacity:0,translate:'13px 0'},{opacity:1,translate:'none'}],{duration:290,easing:'ease-out'})
 }
 info.onclick=()=>details(panel.hidden);header.prepend(deco);header.append(info);
 const back=header.querySelector('.repo-message-back');
 back.addEventListener('click',e=>{e.stopImmediatePropagation();close()},{capture:true,signal:ctx.signal});
 const placeholder=input.placeholder;
 input.placeholder='Message '+(friend.display_name||friend.username)+'…';
 const hint=conversation.querySelector('.repo-composer-hint');
 const detail=panel.querySelector('.rf-recent');
 if(detail)detail.onclick=()=>{close();selectGame(detail)};
 panel.querySelector('.rf-full').onclick=()=>close();
 menu.append(room);room.append(drawer,panel);
 const oldParent=conversation.parentNode,after=conversation.nextSibling;
 const wrap=document.createElement('div');wrap.className='repo-messages-body rf-private';
 drawer.append(wrap);wrap.append(conversation);
 drawer.classList.add('royal-dm');
 drawer.show();stage.inert=true;
 const release=mountSatin(deco);
 function upgrade(){
   const welcome=history.querySelector('.repo-thread-welcome:not(.rf-welcome)');
   if(!welcome)return;
   welcome.classList.add('rf-welcome');
   welcome.innerHTML=wmFlight()+`<h3>Say hello to ${escapeText(friend.display_name||friend.username)}</h3><div class="rf-quick">${[['wmWave','Hey!'],['game','Up for a game?'],['cup','GG!']].map(([k,label])=>`<button type="button" data-greeting="${label}">${icon(k)}${label}</button>`).join('')}</div>`;
   welcome.querySelectorAll('[data-greeting]').forEach(b=>b.onclick=()=>{
     input.value=(input.value+(input.value?' ':'')+b.dataset.greeting).slice(0,input.maxLength);
     input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()
   });
 }
 const watch=new MutationObserver(upgrade);watch.observe(history,{childList:true});upgrade();
 const openedFrom=menu.dataset.accountTab;
 const leave=new MutationObserver(()=>{if(!menu.open||menu.dataset.accountTab!==openedFrom||menu.dataset.launcherLibrary==='true'||!conversation.classList.contains('has-peer')||account()!==owner)close()});
 const owner=account();
 leave.observe(menu,{attributes:true,attributeFilter:['open','data-account-tab','data-launcher-library']});
 leave.observe(conversation,{attributes:true,attributeFilter:['class']});
 menu.addEventListener('cancel',e=>{
   if(!drawer.open||e.target!==menu)return;
   e.stopImmediatePropagation();e.preventDefault();
   if(!panel.hidden){details(false);input.focus()}else close()
 },{capture:true,signal:ctx.signal});
 window.addEventListener('keydown',e=>{
   if(!drawer.open||e.key!=='Escape'||e.isComposing||drawer.querySelector(':popover-open')||document.querySelector('dialog:modal:not(#account-menu)'))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(!panel.hidden){details(false);input.focus()}else close();
 },{capture:true,signal:ctx.signal});
 menu.addEventListener('click',e=>{
   if(!room.contains(e.target)&&e.target.closest('button,[role=tab]'))close()
 },{capture:true,signal:ctx.signal});
 if(!motion.matches){
   room.animate([{opacity:0},{opacity:1}],{duration:280,easing:'ease-out'});
   const origin=button.closest('.rf-card,.profile-identity'),box=origin?.getBoundingClientRect(),dest=header.getBoundingClientRect();
   if(box)deco.animate([{transform:'translateY('+(box.top-dest.top)+'px) scale(.91,'+box.height/Math.max(dest.height,1)+')'},{transform:'none'}],{duration:630,easing:'cubic-bezier(.19,.76,.19,1)'});
   composer.animate([{opacity:0,translate:'0 18px'},{opacity:1,translate:'none'}],{duration:425,delay:140,fill:'backwards',easing:'ease-out'})
 }
 return ()=>{
  ctx.abort();watch.disconnect();leave.disconnect();release();info.remove();deco.remove();stage.inert=false;
  input.placeholder=placeholder;drawer.classList.remove('royal-dm');
  if(status)delete status.dataset.handle;
  drawer.close();oldParent.insertBefore(conversation,after?.parentNode===oldParent?after:null);
  wrap.remove();container.insertBefore(drawer,next?.parentNode===container?next:null);
  room.remove();history.querySelector('.rf-welcome')?.remove();
  if(button.isConnected&&menu.open)button.focus({preventScroll:true});
  if(openedFrom==='profile'&&menu.open&&menu.dataset.accountTab===openedFrom&&!motion.matches)
   stage.animate([{opacity:.5,translate:'0 -4px'},{opacity:1,translate:'none'}],{duration:255,easing:'ease-out'});
 };
}


window.RoyalFriends=Object.freeze({mount,editor,mine,load,visit,colour:()=>mine().colour,
  portrait:card=>fabric(document.createElement('canvas'),0,card),chat:typeof chat==="function"?chat:null});
})();
