// avatar-studio.js
(() => {
 'use strict';
 const art=window.repoAvatar,sections=[['body','Body'],['face','Face & chin'],['eyes','Eyes'],['nose','Nose'],['mouth','Mouth'],['ears','Ears'],['hair','Hair'],['beard','Facial hair'],['clothing','Clothing']];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let dialog,opener,busy=false,session=0,controller;
 async function mount(root,{value,name='You',onSave,onCancel,saveLabel='Save avatar'}={}){
  root.innerHTML='<p class="avatar-feedback" role="status">Loading your avatar…</p>';
  await art.ready;const catalog=art.catalog,initial=art.normalize(value),draft={...initial};let active='body',destroyed=false,revision=0,rendering=false,saveInFlight=false,previewFrame=0,thumbnailTimer=0,thumbnailRevision=0,filter='all',query='',colorGesture='';const undo=[],redo=[];
  root.classList.add('avatar-studio');
  root.innerHTML=`<div class="avatar-atmosphere" aria-hidden="true">${Array.from({length:22},(_,i)=>`<i style="--x:${(i*37+7)%100}%;--y:${(i*23+11)%100}%;--delay:-${i*1.7}s"></i>`).join('')}</div><header class="avatar-header"><button type="button" class="avatar-brand" aria-label="Back to profile"></button><div><p>ACCOUNT</p><h1 id="avatar-studio-title">Your avatar</h1></div><button type="button" class="avatar-close" aria-label="Back to profile"><kbd>Esc</kbd><span>Back to profile</span></button></header><div class="avatar-workspace"><section class="avatar-preview"><div class="avatar-preview-art"><canvas width="640" height="640" class="avatar-main-canvas" role="img" aria-label="Your avatar preview"></canvas></div><div class="avatar-player-preview"><canvas width="128" height="128" role="img" aria-label="Friends list avatar preview"></canvas><span><b>${esc(name)}</b><small>Your Profile &amp; Friends avatar</small></span></div><div class="avatar-quick-colors">${[['skinColor','Skin'],['hairColor','Hair'],['beardColor','Beard'],['eyeColor','Eyes']].map(([key,label])=>`<label>${label}<input type="color" data-avatar-color="${key}" value="${draft[key]}" aria-label="${label} colour"></label>`).join('')}</div><div class="avatar-history"><button type="button" class="avatar-undo" disabled>↶ Undo</button><button type="button" class="avatar-redo" disabled>↷ Redo</button></div></section><section class="avatar-options"><nav class="avatar-tabs" role="tablist" aria-label="Avatar features">${sections.map(([id,label])=>`<button type="button" role="tab" id="avatar-tab-${id}" data-avatar-section="${id}" aria-controls="avatar-feature-panel" aria-selected="${id===active}" tabindex="${id===active?0:-1}">${label}</button>`).join('')}</nav><div id="avatar-feature-panel" class="avatar-feature-panel" role="tabpanel" aria-labelledby="avatar-tab-body"></div></section></div><footer class="avatar-footer"><p class="avatar-feedback" role="status" aria-live="polite"></p><div><button type="button" class="avatar-reset">Reset changes</button><button type="button" class="avatar-cancel">Cancel</button><button type="button" class="avatar-save">${esc(saveLabel)}</button></div></footer>`;
  const panel=root.querySelector('.avatar-feature-panel'),feedback=root.querySelector('.avatar-feedback'),save=root.querySelector('.avatar-save');
  function historyButtons(){root.querySelector('.avatar-undo').disabled=saveInFlight||!undo.length;root.querySelector('.avatar-redo').disabled=saveInFlight||!redo.length;}
  function remember(color=''){if(!color||colorGesture!==color){undo.push({...draft});if(undo.length>80)undo.shift();redo.length=0;}colorGesture=color;historyButtons();}
  function restore(from,to){if(!from.length)return;to.push({...draft});Object.assign(draft,from.pop());colorGesture='';show(active);preview();historyButtons();}
  function status(message,error=false){feedback.textContent=message;feedback.classList.toggle('is-error',error);}
  async function preview(){cancelAnimationFrame(previewFrame);previewFrame=0;const rev=++revision;rendering=true;save.disabled=true;try{const main=root.querySelector('.avatar-main-canvas'),ok=await art.draw(main,{...draft});if(rev!==revision||destroyed)return;if(ok){const small=root.querySelector('.avatar-player-preview canvas'),ctx=small.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,small.width,small.height);ctx.drawImage(main,0,0,small.width,small.height);status('');rendering=false;save.disabled=saveInFlight;}}catch{if(rev===revision&&!destroyed){status('This style could not load. Try selecting it again.',true);rendering=false;save.disabled=true;}}}
  function queuePreview(){revision++;rendering=true;save.disabled=true;cancelAnimationFrame(previewFrame);previewFrame=requestAnimationFrame(()=>preview());}
  function thumbnails(delay=0){
   clearTimeout(thumbnailTimer);const ticket=++thumbnailRevision,section=active,snapshot={...draft},canvases=[...panel.querySelectorAll('canvas[data-option-id]')].filter(c=>!c.closest('button').hidden);canvases.forEach(c=>delete c.dataset.thumbnailReady);
   thumbnailTimer=setTimeout(async()=>{for(const c of canvases){await new Promise(requestAnimationFrame);if(destroyed||ticket!==thumbnailRevision)return;try{if(c.closest('button').hidden)continue;const ok=await art.feature(c,section,c.dataset.optionId,snapshot);if(ok&&!destroyed&&ticket===thumbnailRevision)c.dataset.thumbnailReady='true';}catch{if(ticket===thumbnailRevision)c.closest('button')?.classList.add('avatar-option-error');}}},delay);
  }
  function colors(){root.querySelectorAll('[data-avatar-color]').forEach(input=>{input.value=draft[input.dataset.avatarColor];input.disabled=saveInFlight||(input.dataset.avatarColor==='beardColor'&&draft.linkHairBeard);});panel.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(draft[b.dataset.colorKey]===b.dataset.preset)));}
  function colourPanel(key,label,palette){return `<div class="avatar-palette"><span>${label}</span><div>${catalog.colors[palette].map((hex,i)=>`<button type="button" class="avatar-swatch" style="--swatch:${hex}" data-preset="${hex}" data-color-key="${key}" aria-label="${label} preset ${i+1}" aria-pressed="${draft[key]===hex}"></button>`).join('')}</div><label class="avatar-custom-color">Custom<input type="color" value="${draft[key]}" data-avatar-color="${key}" aria-label="Custom ${label.toLowerCase()}"></label></div>`;}
  function applyFilter(){let count=0;panel.querySelectorAll('[data-avatar-option]').forEach(b=>{b.hidden=!(b.dataset.search.includes(query)&&(filter==='all'||(filter==='new'?b.dataset.new==='true':b.dataset.group===filter)));if(!b.hidden)count++;});const empty=panel.querySelector('.avatar-no-results');if(empty)empty.hidden=count>0;const countText=panel.querySelector('.avatar-result-count');if(countText)countText.textContent=count+' choices';thumbnails();}
  function show(section,focus=false){if(active!==section){filter='all';query='';}active=section;colorGesture='';root.querySelectorAll('[data-avatar-section]').forEach(b=>{const on=b.dataset.avatarSection===active;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;if(on&&focus)b.focus();});panel.setAttribute('aria-labelledby','avatar-tab-'+active);const options=active==='body'?catalog.bodies:active==='clothing'?catalog.clothing:catalog.parts[active],browse=['hair','clothing'].includes(active);
   panel.innerHTML=`<div class="avatar-option-heading"><h2>${sections.find(s=>s[0]===active)[1]}</h2><span class="avatar-result-count">${options.length} choices</span></div>${active==='face'?'<p class="avatar-option-hint">Choose a jaw and chin. Thumbnails show each shape without hair or a beard.</p>':''}${browse?`<div class="avatar-browse"><input type="search" class="avatar-search" aria-label="Search ${active==='hair'?'hairstyles':'outfits'}" placeholder="Search ${active==='hair'?'hairstyles':'outfits'}…" value="${esc(query)}"><div class="avatar-filters" role="group" aria-label="Style collection">${[['all','All'],['new','New'],['everyday','Everyday'],['adventure','Fantasy']].map(([id,label])=>`<button type="button" data-avatar-filter="${id}" aria-pressed="${filter===id}">${label}</button>`).join('')}</div></div>`:''}<div class="avatar-choice-grid ${active==='body'?'avatar-body-grid':''}">${options.map(p=>`<button type="button" class="avatar-choice" data-avatar-option="${p.id}" data-search="${esc(p.name.toLowerCase())}" data-group="${p.group||'everyday'}" data-new="${Boolean(p.rect)}" aria-pressed="${draft[active]===p.id}" title="${esc(p.description||p.name)}"><canvas width="160" height="160" data-option-id="${p.id}" aria-hidden="true"></canvas><span>${esc(p.name)}</span></button>`).join('')}</div><p class="avatar-no-results" hidden>No styles match. Try another name or collection.</p>${['body','face'].includes(active)?colourPanel('skinColor','Skin tone','skin'):active==='eyes'?colourPanel('eyeColor','Eye colour','eyes'):active==='hair'?colourPanel('hairColor','Hair colour','hair'):active==='beard'?colourPanel('beardColor','Beard colour','hair'):active==='clothing'?colourPanel('clothingColor','Clothing colour','clothing'):''}${['hair','beard'].includes(active)?`<label class="avatar-link-colors"><input type="checkbox" data-link-hair ${draft.linkHairBeard?'checked':''}>Match hair and beard colours</label>`:''}`;
   applyFilter();colors();historyButtons();
  }
  function setColor(key,hex){if(saveInFlight||!/^#[a-f\d]{6}$/i.test(hex))return;if(draft[key]===hex.toLowerCase())return;remember(key);draft[key]=hex.toLowerCase();if(draft.linkHairBeard){if(key==='beardColor')draft.hairColor=draft.beardColor;else draft.beardColor=draft.hairColor;}colors();queuePreview();thumbnails(240);}
  function stopRendering(){destroyed=true;revision++;thumbnailRevision++;cancelAnimationFrame(previewFrame);clearTimeout(thumbnailTimer);}
  function cancel(){if(!saveInFlight){stopRendering();onCancel?.();}}
  root.onclick=async event=>{const b=event.target.closest('button');if(!b||saveInFlight)return;
   if(b.dataset.avatarSection){show(b.dataset.avatarSection);return;}
   if(b.dataset.avatarFilter){filter=b.dataset.avatarFilter;panel.querySelectorAll('[data-avatar-filter]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));applyFilter();return;}
   if(b.matches('.avatar-undo'))return restore(undo,redo);if(b.matches('.avatar-redo'))return restore(redo,undo);
   if(b.hasAttribute('data-avatar-option')){if(draft[active]!==b.dataset.avatarOption)remember();draft[active]=b.dataset.avatarOption;panel.querySelectorAll('[data-avatar-option]').forEach(option=>option.setAttribute('aria-pressed',String(option===b)));preview();return;}
   if(b.dataset.preset){setColor(b.dataset.colorKey,b.dataset.preset);return;}
   if(b.matches('.avatar-cancel,.avatar-close,.avatar-brand'))return cancel();
   if(b.matches('.avatar-reset')){remember();Object.assign(draft,initial);show(active);preview();return;}
   if(b.matches('.avatar-save')){if(rendering||b.disabled)return;saveInFlight=true;busy=true;root.setAttribute('aria-busy','true');root.querySelectorAll('button,input').forEach(el=>el.disabled=true);status('Saving your avatar…');try{await onSave?.(art.normalize(draft));status('Avatar saved.');}catch(error){status(error.message||'Your avatar could not be saved. Your changes are still here.',true);}finally{saveInFlight=false;busy=false;root.removeAttribute('aria-busy');root.querySelectorAll('button,input').forEach(el=>el.disabled=false);colors();historyButtons();}}
  };
  root.oninput=event=>{if(event.target.matches('.avatar-search')){query=event.target.value.toLowerCase().trim();applyFilter();return;}if(event.target.dataset.avatarColor)setColor(event.target.dataset.avatarColor,event.target.value);};
  root.onchange=event=>{colorGesture='';if(event.target.hasAttribute('data-link-hair')){remember();draft.linkHairBeard=event.target.checked;if(draft.linkHairBeard)draft.beardColor=draft.hairColor;colors();preview();thumbnails();}};
  root.querySelector('.avatar-tabs').onkeydown=event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const i=sections.findIndex(s=>s[0]===active),next=event.key==='Home'?0:event.key==='End'?sections.length-1:(i+(event.key==='ArrowRight'?1:-1)+sections.length)%sections.length;show(sections[next][0],true);};
  show(active);await preview();return {get value(){return {...draft};},get saving(){return saveInFlight;},destroy(){stopRendering();root.onclick=root.oninput=root.onchange=null;}};
 }
 async function open(){
  const service=window.repoAccount;if(!service?.state.user||!service.state.social)throw Error('Sign in and load your profile before creating an avatar.');
  if(dialog?.open)return;const id=++session,username=service.state.character?.username;
  opener=document.activeElement;
  if(!dialog){dialog=document.createElement('dialog');dialog.className='avatar-dialog';dialog.id='avatar-creator';dialog.setAttribute('aria-labelledby','avatar-studio-title');document.body.append(dialog);dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dialog.addEventListener('close',()=>{session++;controller?.destroy();controller=null;opener?.isConnected&&opener.focus({preventScroll:true});});}
  dialog.innerHTML='<div class="avatar-studio-host"></div>';dialog.showModal();
  try{const mounted=await mount(dialog.firstElementChild,{value:service.state.social.profile.avatar,name:service.state.social.profile.display_name||username,onCancel:()=>dialog.close(),onSave:async avatar=>{if(!service.state.user||service.state.character?.username!==username)throw Error('Your account changed. Close the creator and sign in again.');await service.setAvatar(avatar);if(dialog.open&&session===id)dialog.close();}});if(session===id)controller=mounted;else mounted.destroy();}catch(error){if(session!==id)return;dialog.innerHTML='<div class="avatar-loading-error"><h2 id="avatar-studio-title">Avatar creator unavailable</h2><p></p><button type="button">Close</button></div>';dialog.querySelector('p').textContent=error.message;dialog.querySelector('button').onclick=()=>dialog.close();}
 }
 window.repoAvatarStudio=Object.freeze({open,mount,get busy(){return busy;}});
})();

;
// achievement-service.js
(() => {
 'use strict';
 let owner=null,revision=0,busy=false,last=0,mine={},global={},repoScore=null,error='';
 const notify=()=>dispatchEvent(new CustomEvent('repo-achievement-state'));
 let publicRequest=null, publicUntil=0;
 function statistics(force){
  if(!force&&publicRequest&&Date.now()<publicUntil)return publicRequest;
  publicUntil=Date.now()+60000;
  publicRequest=fetch('/api/achievements/global').then(r=>{
   if(!r.ok)throw Error('Achievement statistics are temporarily unavailable.');
   return r.json();
  }).catch(error=>{publicUntil=0;throw error;});
  return publicRequest;
 }
 async function refresh(force=false){
  const account=window.repoAccount,id=account?.state.user?.id||null;
  if(id!==owner){owner=id;revision++;mine={};repoScore=null;last=0;notify();}
  if(busy||(!force&&Date.now()-last<60000))return;
  busy=true;last=Date.now();const rev=revision;
  try{
   const tasks=[statistics(force)];
   if(id)tasks.push((async()=>{const {data:{session}}=await account.db.auth.getSession();if(session?.user.id!==id)throw Error('Account changed');const r=await fetch('/api/achievements/mine',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'});if(!r.ok)throw Error('Your achievement progress is temporarily unavailable.');return r.json();})());
   const results=await Promise.allSettled(tasks);if(rev!==revision||id!==(account?.state.user?.id||null))return;
   error='';if(results[0].status==='fulfilled')global=Object.fromEntries(results[0].value.achievements.map(a=>[a.id,a]));else error=results[0].reason.message;
   if(results[1]?.status==='fulfilled'){const data=results[1].value;mine=Object.fromEntries(data.achievements.map(a=>[a.id,a]));repoScore=data.repoScore;if(account.state.social?.profile)account.state.social.profile.repo_score=repoScore;}else if(results[1])error=results[1].reason.message;
   notify();
  }catch{error='Achievement progress is temporarily unavailable.';notify();}finally{
   busy=false;
   // A login during the public request must still fetch personal progress.
   if(rev!==revision)void refresh();
  }
 }
 window.repoAchievementState=Object.freeze({refresh,get mine(){return mine;},get global(){return global;},get repoScore(){return repoScore;},get error(){return error;},get signedIn(){return !!owner;},summary(game){const list=Object.values(mine).filter(a=>a.game===game);return {loaded:list.length>0,total:list.length,unlocked:list.filter(a=>a.unlocked_at).length,score:list.reduce((n,a)=>n+(a.unlocked_at?a.score:0),0)};}});
 addEventListener('repo-account-state',()=>refresh());addEventListener('focus',()=>refresh());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 setInterval(()=>{if(!document.hidden&&document.querySelector('#account-menu[open]'))refresh();},60000);refresh();
})();

;
// account-profile.js
(() => {
 'use strict';
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=value=>Number(value||0).toLocaleString('en-GB');
 const initials=name=>String(name||'?').split(/[\s_-]+/).filter(Boolean).map(s=>s[0]).slice(0,2).join('').toUpperCase();
 const hours=ms=>new Intl.NumberFormat('en-GB',{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number(ms||0)/3600000);
 function lastPlayed(value,compact=false){
  const date=new Date(Number(value));if(!Number.isFinite(date.getTime()))return '';
  const days=Math.floor((Date.now()-date.getTime())/86400000);
  if(days<1)return compact?'Today':'Played today';
  if(days<2)return compact?'Yesterday':'Played yesterday';
  return (compact?'':'Last played ')+date.toLocaleDateString('en-GB',{day:'numeric',month:'short'});
 }
 function artwork(game){const motion=window.repoGameBanners?.artwork(game.id);if(motion)return motion;
  if(game.id==='craftydd')return '<span class="profile-game-banner banner-craftydd" aria-hidden="true"><img class="profile-banner-art" src="original-case-assets/craftydd/prospect.webp" alt="" loading="lazy"><img class="profile-banner-logo" src="original-case-assets/craftydd/wordmark.png" alt=""></span>';
  if(game.id==='kure')return '<span class="profile-game-banner" aria-hidden="true"><img class="profile-banner-art" src="original-case-assets/kure/mill.webp" alt="" loading="lazy"><img class="profile-banner-logo" src="original-case-assets/kure/wordmark.png" alt=""></span>';
  if(game.id==='comp-run')return '<span class="profile-game-banner banner-comp-run" aria-hidden="true"><img class="profile-banner-art" src="original-case-assets/comp-run/hero-art.webp" alt="" loading="lazy"><img class="profile-banner-logo" src="original-case-assets/comp-run/comp-run-logo.png" alt=""></span>';
  if(['moratales','manager','morogue'].includes(game.id)){
   const logo=game.id==='manager'?'<svg class="profile-banner-logo" viewBox="57 178 2073 432"><image width="2167" height="725" href="original-case-assets/manager-logo-clean.png"/></svg>':`<img class="profile-banner-logo" src="original-case-assets/${game.id}-logo.png" alt="">`;
   return `<span class="profile-game-banner banner-${game.id}" aria-hidden="true"><img class="profile-banner-art" src="account-assets/${game.id}-activity-banner-v1.png" alt="" loading="lazy">${logo}</span>`;
  }
  return `<span class="profile-demo-art" aria-hidden="true"><i></i><b>${esc(game.name)}</b></span>`;
 }
 function achievementLine(game,own=true){if(game.achievements===false)return '';const s=own?window.repoAchievementState?.summary(game.id):null;return '<div class="profile-achievement-line"><span>Achievement progress</span><button class="profile-achievement-link" data-open-achievements="'+game.id+'">'+(s?.loaded?s.unlocked+' / '+s.total+' unlocked':'View the achievement collection')+'</button><div aria-hidden="true"><i style="display:block;height:100%;background:#c6a75f;width:'+(s?.total?100*s.unlocked/s.total:0)+'%"></i></div></div>';}
 function friendItem(friend){
  return `<button class="profile-friend" data-friend-profile="${esc(friend.username)}"><span class="profile-initials">${esc(initials(friend.display_name||friend.username))}${window.repoAvatar?.markup(friend.avatar,friend.display_name||friend.username)||''}${window.repoProfilePhotos?.markup(friend.username,friend.photo_version)||''}<i class="${friend.online?'online':''}"></i></span><span><b>${esc(friend.display_name||friend.username)}</b><small>${friend.online?'Online':'Offline'}</small></span><span class="profile-friend-score">${fmt(friend.repo_score)}<small>RepoScore</small></span></button>`;
 }
 function selfFriendItem(friend,royal=false){
  return `<button class="profile-friend" data-friend-profile="${esc(friend.username)}"><span class="profile-initials">${esc(initials(friend.display_name||friend.username))}${window.repoAvatar?.markup(friend.avatar,friend.display_name||friend.username)||''}${window.repoProfilePhotos?.markup(friend.username,friend.photo_version)||''}<i class="${friend.online?'online':''}"></i></span><span><b>${esc(friend.display_name||friend.username)}</b><small>${friend.online?'Online':'Offline'}</small></span><span class="profile-friend-score">${royal===true?'<img src="/rc041-studio-51f86e028874f5a5-royal-wibs-small.svg" alt="" width="16" height="16">':''}${fmt(friend.repo_score)}<small>RepoScore</small></span></button>`;
 }
 function profileIcon(name,size=17){
  const paths={
   camera:'<path d="M3.5 6.5h4l1.6-3h5.8l1.6 3h4A1.5 1.5 0 0 1 22 8v10.5a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5V8a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13" r="4"/>',
   pencil:'<path d="m14.5 5.5 4 4M3 21l1-5L16.7 3.3a2.85 2.85 0 0 1 4 4L8 20zM13 21h8"/>',
   clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l4 2"/>',
   down:'<path d="M12 3v18m-6-6 6 6 6-6"/>',
   next:'<path d="m9 5 7 7-7 7"/>'
  };
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`;
 }
 function profileProgress(game){
  if(game.achievements===false)return '<span class="profile-no-awards" aria-label="No achievements">—</span>';
  const summary=window.repoAchievementState?.summary(game.id);
  const ready=summary?.loaded&&summary.total>0;
  const label=ready?`${fmt(summary.unlocked)} of ${fmt(summary.total)} achievements unlocked`:'View achievements';
  const value=ready?`<span><b>${fmt(summary.unlocked)}</b> / ${fmt(summary.total)}</span><span class="profile-meter" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,100*summary.unlocked/summary.total))}%"></i></span>`:'View awards';
  return `<button class="profile-achievement-link" data-open-achievements="${esc(game.id)}" aria-label="${esc(game.name)} · ${label}">${value}</button>`;
 }
 function profileGameRow(activity,game,comparison=null){
  const date=lastPlayed(activity.last_played,true);
  return `<article class="profile-recent-game" role="row">
   <div role="cell" class="profile-game-cell">
    <button class="profile-game-link" data-game="${esc(game.id)}">${artwork(game)}
     <span class="profile-game-description"><b>${esc(game.name)}</b><small>${esc(game.genre)}</small></span>
    </button>
   </div>
   ${comparison??`<div role="cell" class="profile-playtime"><b>${hours(activity.played_ms)}</b> hrs</div>
   <div role="cell" class="profile-achievement-line">${profileProgress(game)}</div>`}
   <div role="cell" class="profile-last-played"><span>${date||'—'}</span>${profileIcon('next')}</div>
  </article>`;
 }
 function profileFriends(state){
  const friends=(state.social?.friends||[]).filter(f=>f.status==='accepted').sort((a,b)=>Number(b.online)-Number(a.online)||a.username.localeCompare(b.username));
  return `<section><div class="profile-section-title"><h3>Friends <span>${friends.length}</span></h3><button data-tab="friends">View all →</button></div>${friends.length?`<div class="profile-friends">${friends.slice(0,5).map(friend=>selfFriendItem(friend,true)).join('')}</div>`:`<p class="profile-sidebar-note"></p><button class="account-soft-button" data-add-friend>+ Add friend</button>`}</section>`;
 }
 function profileBadge(profile,own=true){
  return `<div class="profile-score">
     <${own?'button':'div'} class="royal-badge" ${own?`data-tab="achievements" aria-label="View achievements, ${profile?fmt(profile.repo_score):'—'} RepoScore"`:''}>
      <svg class="royal-insignia" viewBox="-31 -4 162 108" aria-hidden="true">
       <use class="rw-orbit" href="/rc041-studio-e8c0e0c9420dbc31-royal-wibs.svg#rw-orbit"/>
       <use class="rw-crown" href="/rc041-studio-e8c0e0c9420dbc31-royal-wibs.svg#rw-crown"/>
       <use class="rw-ear-left" href="/rc041-studio-e8c0e0c9420dbc31-royal-wibs.svg#rw-ear-left"/>
       <use class="rw-ear-right" href="/rc041-studio-e8c0e0c9420dbc31-royal-wibs.svg#rw-ear-right"/>
       <use class="rw-face" href="/rc041-studio-e8c0e0c9420dbc31-royal-wibs.svg#rw-face"/>
       <use class="rw-eyes" href="/rc041-studio-e8c0e0c9420dbc31-royal-wibs.svg#rw-eyes"/>
      </svg>
      <strong>${profile?fmt(profile.repo_score):'—'}</strong><span>RepoScore</span>
     </${own?'button':'div'}>
    </div>`;
 }
 function render({state,games}){
  const profile=state.social?.profile,name=profile?.display_name||state.character?.username||'';
  const all=games,activity=(state.social?.activity||[]).filter(a=>all.some(g=>g.id===a.game)).sort((a,b)=>b.last_played-a.last_played),recent=activity.slice(0,3);
  const total=activity.reduce((sum,a)=>sum+Number(a.played_ms||0),0);
  const activityList=recent.length?`<div class="profile-recent-games" role="table" aria-label="Recent activity">
   <div class="profile-game-head" role="row">
    <span role="columnheader">Game</span><span role="columnheader">Playtime</span>
    <span role="columnheader">Achievements</span><span role="columnheader" aria-sort="descending">Last played ${profileIcon('down',14)}</span>
   </div>
   ${recent.map(a=>profileGameRow(a,all.find(g=>g.id===a.game))).join('')}
  </div>`:`<div class="profile-empty-activity">
   <h4>No recent activity</h4>
   <p>Your last three games and recorded hours will appear here when you play while signed in.</p>
   <div class="profile-start-games">${games.map(g=>`<button data-game="${esc(g.id)}">${artwork(g)}<span>${esc(g.name)} <i>→</i></span></button>`).join('')}</div>
  </div>`;
  return `<div class="profile-page">
   <section class="profile-identity">
    <button class="profile-avatar-button" data-edit-profile aria-label="Edit profile picture">
     <span class="profile-initials profile-avatar">${esc(initials(name))}${window.repoAvatar?.markup(profile?.avatar,name)||''}${window.repoProfilePhotos?.markup(state.character?.username,profile?.photo_version)||''}</span>
     <span class="profile-avatar-glint" aria-hidden="true"></span>
     <span class="profile-camera" aria-hidden="true">${profileIcon('camera',18)}</span>
    </button>
    <div class="account-profile-copy">
     <h2 title="${esc(name)}">${esc(name)}</h2>
     <div class="profile-byline">
      ${profile?.bio?`<p class="account-bio" title="${esc(profile.bio)}">${esc(profile.bio)}</p>`:''}
      <span class="profile-presence ${profile?.invisible?'offline':''}"><i></i>${profile?.invisible?'Appearing offline':'Online'}</span>
     </div>
     <div class="profile-actions">
      <button class="profile-edit" data-edit-profile>${profileIcon('pencil',16)}Edit profile</button>
      <button class="profile-edit" data-edit-avatar>${profile?.avatar?'Edit avatar':'Create avatar'}</button>
     </div>
    </div>
    ${profileBadge(profile)}
   </section>
   <div class="profile-columns">
    <section class="profile-activity">
     <div class="profile-section-title">
      <h3>Recent activity</h3>
      ${activity.length?`<span class="profile-total-time">${profileIcon('clock')} <b>${hours(total)} hrs</b> on record</span>`:''}
     </div>
     ${state.socialError?`<p class="account-live-status is-error">${esc(state.socialError)}</p>`:''}
     ${activityList}
    </section>
    <aside class="profile-sidebar">${profileFriends(state)}</aside>
   </div>
  </div>`;
 }
 function achievements({state,games}){
  const total=(state.social?.activity||[]).reduce((sum,a)=>sum+Number(a.played_ms||0),0);
  return `<div class="profile-achievements"><div class="account-section-heading"><h2>Achievements</h2></div><div class="account-progress-summary"><div><span>RepoScore</span><strong>${state.social?fmt(state.social.profile.repo_score):'—'}</strong><small>Your permanent achievement total</small></div><div><span>Hours on record</span><strong>${hours(total)}</strong><small>Recorded while your games are open and visible</small></div></div><div class="profile-achievement-games">${games.filter(game=>game.achievements!==false).map(g=>`<article><button data-game="${g.id}">${artwork(g)}<span><b>${esc(g.name)}</b><small>View achievements</small></span><i>→</i></button>${achievementLine(g,false)}</article>`).join('')}</div><p class="profile-tracking-note">Earn permanent RepoScore as you play.</p></div>`;
 }
// Included in the Royal profile module, alongside the owner's identity and activity helpers.
 function playerIcon(key,size=17){
  const paths={
   back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
   chat:'<path d="M20.5 14.5a3 3 0 0 1-3 3H10L4 21v-4.3a3 3 0 0 1-1-2.2v-8a3 3 0 0 1 3-3h11.5a3 3 0 0 1 3 3zM7 9h9m-9 4h5"/>',
   check:'<path d="m4 12 5 5L20 6"/>',more:'<path d="M5 12h.2m6.7 0h.2m6.7 0h.2" stroke-width="3.6"/>',
   down:'<path d="m6 9 6 6 6-6"/>',
   add:'<circle cx="9" cy="7.5" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2m3-14v6m-3-3h6"/>',
   lock:'<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>',
   retry:'<path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7"/>',
   remove:'<circle cx="9" cy="7.5" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2m0-11h6"/>',
   block:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>'
  };
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;
 }
 function playerActions(player){
  const user=esc(player.username),accepted=player.relationship==='accepted';
  const action=(id,label,icon='',primary=true)=>`<button type="button" class="profile-edit ${primary?'player-primary':''}" data-friend-action="${id}" data-player="${user}">${icon?playerIcon(icon):''}${label}</button>`;
  const main=accepted?`<button type="button" class="profile-edit player-primary" data-message-player="${user}">${playerIcon('chat')}Message</button>`
   :player.relationship==='incoming'?action('accept','Accept request','check')+action('decline','Decline','',false)
   :player.relationship==='outgoing'?action('cancel','Cancel request')
   :action('request','Add friend','add');
  return `${main}
   <button type="button" class="profile-edit player-more" data-player-more popovertarget="player-options" aria-label="${accepted?'Friends, manage friendship':'More options'}">${accepted?playerIcon('check')+'Friends'+playerIcon('down',14):playerIcon('more',20)}</button>
   <div popover id="player-options" class="player-pop" role="group" aria-label="Player options">
    ${accepted?`<button data-remove-friend="${user}">${playerIcon('remove')}Remove friend</button>`:''}
    <button data-block-player="${user}">${playerIcon('block')}Block player</button>
   </div>`;
 }
 function mutualFriends(list){
  if(!list.length)return '';
  const friends=[...list].sort((a,b)=>Number(b.online)-Number(a.online)||a.username.localeCompare(b.username));
  const avatars=friends.slice(0,3).map(f=>{
   const name=f.display_name||f.username;
   return `<span class="profile-initials">${esc(initials(name))}${window.repoAvatar?.markup(f.avatar,name)||''}${window.repoProfilePhotos?.markup(f.username,f.photo_version)||''}</span>`;
  }).join('');
  return `<button type="button" class="player-mutual" popovertarget="player-mutuals"><span class="player-stack" aria-hidden="true">${avatars}</span>${fmt(friends.length)} mutual friend${friends.length===1?'':'s'}${playerIcon('down',14)}</button>
    <div popover id="player-mutuals" class="player-pop" role="group" aria-label="Mutual friends">
     <h3>Mutual friends <span>${fmt(friends.length)}</span></h3>
     ${friends.map(f=>selfFriendItem(f,true)).join('')}
    </div>`;
 }
 function compareTime(activity,mine){
  const scale=Math.max(Number(activity.played_ms)||0,Number(mine?.played_ms)||0,1);
  function cell(a,label){
   const ms=Number(a?.played_ms)||0;
   return `<div class="profile-playtime player-time" role="cell"><span class="player-time-label">${label}</span>
    ${a?`<span><b>${hours(ms)}</b> hrs</span><span class="profile-meter" aria-hidden="true"><i style="width:${100*ms/scale}%"></i></span>`:'<span aria-label="No recorded time">—</span>'}
   </div>`;
  }
  return cell(activity,"Their time")+cell(mine,"Your time");
 }
 function player({player,games,state,target,backLabel}){
  const back=`<button type="button" class="player-back" data-player-back>${playerIcon('back',16)}${esc(backLabel||'Back to Friends')}</button>`;
  const page=(hero,body='',mode='ready')=>`<div class="profile-page player-profile" data-player="${esc(target)}" data-state="${mode}">
   <section class="profile-identity">${back}${hero}</section>${body}</div>`;
  if(!player)return page(`<span class="player-placeholder"></span><div class="player-loading" role="status"><span class="visually-hidden">Loading player profile…</span><i></i><i></i><i></i></div>`,'','loading');
  if(player.error||!player.username||(!player.locked&&!player.profile)){
   return page(`<span class="player-seal">${playerIcon('retry',38)}</span>
    <div class="account-profile-copy" role="alert"><h2>Profile unavailable</h2>
     <p class="player-note">${esc(player.error||'We couldn’t load this player’s profile.')}</p>
     <div class="profile-actions"><button class="profile-edit player-primary" data-retry-profile>Try again</button></div></div>`,'','error');
  }
  if(player.locked)return page(`<span class="player-seal">${playerIcon('lock',38)}</span>
   <div class="account-profile-copy"><h2>@${esc(player.username)}</h2>
    <p class="player-note">This profile is private. Only friends can see this player’s activity.</p>
    <div class="profile-actions">${playerActions(player)}</div></div>`,'','private');
  const p=player.profile,name=p.display_name||player.username;
  const game=games.find(g=>g.id===p.current_game),presence=p.online?(game?'Playing '+game.name:'Online'):'Offline';
  const hero=`<div class="profile-avatar-button player-portrait">
    <span class="profile-initials profile-avatar">${esc(initials(name))}${window.repoAvatar?.markup(p.avatar,name)||''}${window.repoProfilePhotos?.markup(player.username,p.photo_version)||''}</span>
    <span class="profile-avatar-glint" aria-hidden="true"></span>
   </div>
   <div class="account-profile-copy">
    <h2 title="${esc(name)}">${esc(name)}</h2>
    <div class="profile-byline">
     <p class="account-bio" title="@${esc(player.username)}">@${esc(player.username)}</p>
     <span class="profile-presence ${p.online?'':'offline'}"><i></i>${esc(presence)}</span>
    </div>
    ${p.bio?`<p class="player-bio" title="${esc(p.bio)}">${esc(p.bio)}</p>`:''}
    <div class="profile-actions">${playerActions(player)}${mutualFriends(player.mutual_friends||[])}</div>
   </div>
   ${profileBadge(p,false)}`;
  const activity=(player.activity||[]).filter(a=>games.some(g=>g.id===a.game)).sort((a,b)=>b.last_played-a.last_played);
  const total=activity.reduce((sum,a)=>sum+Number(a.played_ms||0),0);
  const mine=state.socialError?[]:state.social?.activity||[];
  const rows=activity.slice(0,3).map(a=>profileGameRow(a,games.find(g=>g.id===a.game),compareTime(a,mine.find(m=>m.game===a.game)))).join('');
  return page(hero,`<div class="profile-columns"><section class="profile-activity">
   <div class="profile-section-title"><h3>Recent activity</h3>
    ${activity.length?`<span class="profile-total-time">${profileIcon('clock')} <b>${hours(total)} hrs</b> on record</span>`:''}
   </div>
   ${rows?`<div class="profile-recent-games" role="table" aria-label="Recent activity">
    <div class="profile-game-head" role="row">
     <span role="columnheader">Game</span><span role="columnheader">Their time</span><span role="columnheader">Your time</span>
     <span role="columnheader" aria-sort="descending">Last played ${profileIcon('down',14)}</span>
    </div>${rows}</div>`:
    `<div class="profile-empty-activity">${profileIcon('clock',24)}<p>No game time recorded yet.</p></div>`}
   </section></div>`);
 }
 function hub({state,games,filter}){
  const all=state.social?.friends||[],accepted=all.filter(f=>f.status==='accepted'),online=accepted.filter(f=>f.online),pending=all.filter(f=>f.status==='pending'),blocked=state.social?.blocks||[],incoming=pending.filter(f=>f.requester!==state.social?.username?.toLowerCase());
  const visible=filter==='requests'?pending:filter==='online'?online:accepted,cards=filter==='blocked'?blocked:visible,gameList=games;
  const feed=(state.social?.friend_activity||[]).filter(a=>accepted.some(f=>f.username===a.username)&&gameList.some(g=>g.id===a.game));
  return `<div class="friends-hub"><header class="hub-heading"><div><h2>Friends list</h2></div><button class="account-primary" data-add-friend>+ Add friend</button></header><div class="hub-summary"><span><i></i><strong>${online.length}</strong> online now</span><span><strong>${accepted.length}</strong> ${accepted.length===1?'friend':'friends'}</span><button data-filter="requests"><strong>${incoming.length}</strong> ${incoming.length===1?'invitation':'invitations'}</button></div><div class="hub-columns"><section class="hub-main"><div class="account-segments hub-filters">${[['all','All friends',accepted.length],['online','Online',online.length],['requests','Requests',pending.length],['blocked','Blocked',blocked.length]].map(([id,label,n])=>`<button data-filter="${id}" aria-pressed="${filter===id}">${label}<span>${n}</span></button>`).join('')}</div>${state.socialError?`<p role="status" class="account-live-status is-error">${esc(state.socialError)}</p>`:''}<div class="hub-cards">${cards.map(f=>{
   const name=f.display_name||f.username,g=gameList.find(g=>g.id===f.current_game),isPending=f.status==='pending',inbound=f.requester!==state.social?.username?.toLowerCase();
   const action=(id,label)=>`<button class="account-soft-button" data-friend-action="${id}" data-player="${esc(f.username)}">${label}</button>`;
   if(filter==='blocked')return `<article class="hub-friend-card"><h3>@${esc(f.username)}</h3><p>Blocked player</p>${action('unblock','Unblock')}</article>`;
   return `<article class="hub-friend-card ${f.online?'is-online':''}"><div class="hub-friend-top"><button class="profile-initials hub-avatar" data-friend-profile="${esc(f.username)}" aria-label="View ${esc(name)}’s profile">${esc(initials(name))}${window.repoAvatar?.markup(f.avatar,name)||''}${window.repoProfilePhotos?.markup(f.username,f.photo_version)||''}<i class="${f.online?'online':''}"></i></button><div><button class="hub-friend-name" data-friend-profile="${esc(f.username)}">${esc(name)}</button><small>@${esc(f.username)}</small><p class="hub-presence">${f.locked?'Private profile':isPending?(inbound?'Wants to be your friend':'Request sent'):f.online?(g?'Playing '+esc(g.name):'Online'):'Offline'}</p></div></div>${f.online&&g?`<button class="hub-playing-art" data-game="${esc(g.id)}">${artwork(g)}</button>`:''}<div class="hub-card-bottom">${isPending?`<span>${inbound?action('accept','Accept')+action('decline','Decline'):action('cancel','Cancel request')}</span>`:`<span><b>${fmt(f.repo_score)}</b> RepoScore</span>`}${!isPending?`<button class="account-soft-button" data-message-player="${esc(f.username)}">Message</button>`:''}<button class="hub-profile-link" data-friend-profile="${esc(f.username)}">View profile →</button></div></article>`;
  }).join('')||`<div class="hub-empty"><h3>${filter==='online'?'No friends online':filter==='requests'?'No friend requests':filter==='blocked'?'No blocked players.':'No friends added'}</h3><p>${filter==='online'?'Friends will appear here when they’re online or playing.':filter==='requests'?'New friend requests will appear here.':filter==='blocked'?'You can manage blocked players here.':'Add someone by username to see their profile and what they’re playing.'}</p>${filter==='all'?'<button class="account-soft-button" data-add-friend>Find a friend →</button>':''}</div>`}</div></section><aside class="hub-sidebar"><div class="profile-section-title"><h3>Recently played</h3><span>From your friends</span></div>${feed.length?feed.map(a=>{const f=accepted.find(f=>f.username===a.username),g=gameList.find(g=>g.id===a.game);return `<article class="hub-activity"><button data-friend-profile="${esc(f.username)}"><span class="hub-activity-byline">${esc(f.display_name||f.username)} <small>${lastPlayed(a.last_played)}</small></span>${artwork(g)}<span class="hub-activity-game">${esc(g.name)} <small>${hours(a.played_ms)} hrs on record</small></span></button></article>`;}).join(''):'<div class="hub-feed-empty"><span aria-hidden="true">✦</span><p>No recent friend activity.</p></div>'}<div class="hub-own-profile"><p class="account-eyebrow">YOUR PROFILE</p><h3>${esc(state.social?.profile?.display_name||state.character?.username)}</h3><p>${state.social?.profile?.private_profile?'Your profile is shared with accepted friends.':'Your profile is visible to signed-in players.'}</p><button data-tab="profile">View your profile →</button><button data-tab="settings">Privacy settings →</button></div></aside></div></div>`;
 }
 window.repoProfile=Object.freeze({render,achievements,player,hub,profileFriends});
})();

;
// achievement-model.js
(function (root) {
  'use strict';
  const visible = (achievement, revealAll, revealed) => !achievement.secret || revealAll || revealed.has(achievement.id);
  function select(achievements, {query = '', category = 'all', sort = 'default', revealAll = false, revealed = new Set()} = {}) {
    const needle = query.trim().toLocaleLowerCase('en-GB');
    return achievements.filter(a => {
      const shown = visible(a, revealAll, revealed);
      const categoryMatches = category === 'all' || (shown && a.category === category) || (!shown && category === 'secret');
      const text = shown ? `${a.name} ${a.description} ${a.category}` : 'Secret achievement Reveal to see the name and requirement';
      return categoryMatches && text.toLocaleLowerCase('en-GB').includes(needle);
    }).sort((a, b) => {
      if (sort === 'score-desc') return b.repoScore - a.repoScore || a.number - b.number;
      if (sort === 'score-asc') return a.repoScore - b.repoScore || a.number - b.number;
      if (sort === 'name') return (visible(a, revealAll, revealed) ? a.name : 'Secret achievement').localeCompare(visible(b, revealAll, revealed) ? b.name : 'Secret achievement') || a.number - b.number;
      return a.number - b.number;
    });
  }
  const model = Object.freeze({visible, select});
  if (typeof module !== 'undefined' && module.exports) module.exports = model;
  else root.achievementModel = model;
})(typeof window !== 'undefined' ? window : globalThis);

;
// account-achievements.js
(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = n => Number(n).toLocaleString('en-GB');
  const model = window.achievementModel;
  const state = () => window.repoAchievementState;
  const motion = () => window.RoyalMixer?.motion || matchMedia('(prefers-reduced-motion: reduce)');
  const pageSize = 40;
  const gameOrder = ['morogue','comp-run','craftydd','moratales','manager'];
  let games, awards, pending, failed = false, panel, host, context, owner;
  let game = '', filter = 'All', page = 0, selected = '', search, revealAll = false;
  const revealed = new Set();
  const get = selector => panel.querySelector(selector);
  const byGame = id => games.find(g => g.id === id);
  const records = id => id ? byGame(id).achievements : awards;
  const item = id => awards.find(a => a.id === id);
  const mine = a => state()?.mine?.[a.id];
  const unlocked = a => !!mine(a)?.unlocked_at;
  const visible = a => unlocked(a) || model.visible(a, revealAll, revealed);
  const name = a => visible(a) ? a.name : 'Secret achievement';
  const description = a => visible(a) ? a.description : 'Reveal this achievement to see its name and requirement.';
  const totalScore = () => state()?.repoScore ?? context.state.social?.profile?.repo_score;
  const earned = () => totalScore() == null ? '—' : fmt(totalScore());
  const percentage = a => {
    const n = state()?.global?.[a.id]?.percent;
    return n == null ? '—' : n > 0 && n < .1 ? '<0.1%' : Number(n).toFixed(1) + '%';
  };
  const icons = {
    cup:'M6 3h12v6c0 4-3 7-6 7s-6-3-6-7ZM6 5H2c0 4 1 7 5 8M18 5h4c0 4-1 7-5 8M12 16v5M8 21h8',
    lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3',
    search:'M17.5 10.3a7.2 7.2 0 1 1-14.4 0 7.2 7.2 0 0 1 14.4 0ZM15.4 15.4 21 21',
    ok:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l2.5 2.5L16 9',
    tick:'M4.5 12.5 10 18l10-11', next:'m9 5 7 7-7 7', prev:'m15 5-7 7 7 7',
    arrow:'M4 12h16m-7-7 7 7-7 7', back:'M20 12H4m7-7-7 7 7 7'
  };
  function icon(key, width=18) {
    return `<svg class="a-icon" aria-hidden="true" viewBox="0 0 24 24" width="${width}" height="${width}"><path d="${icons[key]}"/></svg>`;
  }
  const score = (n,full=true) => `<span class="a-mini"><img alt="" src="/rc041-studio-51f86e028874f5a5-royal-wibs-small.svg">${n}${full?' RepoScore':''}</span>`;
  const notice = () => {
    const text = state()?.error || (state()?.signedIn ? '' : 'Sign in and play to earn achievements and build your RepoScore.');
    return text ? `<p class="a-note" role="status">${esc(text)}</p>` : '';
  };

  function load() {
    if (pending || games) return;
    pending = fetch('/assets/achievements/catalogue.json').then(r => {
      if (!r.ok) throw Error();
      return r.json();
    }).then(data => {
      games = gameOrder.map(id => data.games.find(g => g.id === id)).filter(Boolean)
        .map(g=>({...g,achievements:g.achievements.map(a=>({...a,game:g.id}))}));
      awards = games.flatMap(g => g.achievements);
      if (!awards.length) throw Error();
      if (!byGame(game)) game = '';
      failed = false;
    }).catch(() => {
      games = awards = null;
      failed = true;
    }).finally(() => {
      pending = null;
      if (panel?.isConnected) paint();
    });
  }

  // The sheet is only requested once an unlocked or visible badge approaches the viewport.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      loadBadge(entry.target);
      observer.unobserve(entry.target);
    }
  }, {root:document.getElementById('account-content'),rootMargin:'400px'});
  function loadBadge(el) {
    el.style.backgroundImage = `url("${el.dataset.sheet}")`;
  }
  function badge(a) {
    const art = visible(a) && a.art;
    if (!art) return `<span class="a-item a-hidden" aria-hidden="true">${icon('lock',26)}</span>`;
    const {sheet,sheetWidth:w,sheetHeight:h,width,height,x,y} = art;
    const size = `${w/width*100}% ${h/height*100}%`;
    const position = `${x/(w-width||1)*100}% ${y/(h-height||1)*100}%`;
    return `<span class="a-item" aria-hidden="true" data-sheet="${esc(sheet)}" style="background-size:${size};background-position:${position}"></span>`;
  }
  function artwork(g) {
    const motion = window.repoGameBanners?.artwork(g.id);
    if (motion) return motion;
    if (g.id==='craftydd') return '<span class="profile-game-banner banner-craftydd" aria-hidden="true"><img class="profile-banner-art" src="/original-case-assets/craftydd/prospect.webp" alt=""><img class="profile-banner-logo" src="/original-case-assets/craftydd/wordmark.png" alt=""></span>';
    const logo = g.id === 'manager'
      ? '<svg class="profile-banner-logo" viewBox="57 178 2073 432"><image width="2167" height="725" href="original-case-assets/manager-logo-clean.png"/></svg>'
      : `<img class="profile-banner-logo" src="original-case-assets/${g.id==='comp-run'?'comp-run/comp-run':g.id}-logo.png" alt="">`;
    const art = g.id === 'comp-run' ? 'original-case-assets/comp-run/hero-art.webp' : `account-assets/${g.id}-activity-banner-v1.png`;
    return `<span class="profile-game-banner banner-${g.id}" aria-hidden="true"><img class="profile-banner-art" src="${art}" alt="">${logo}</span>`;
  }
  function progress(a) {
    const record = mine(a);
    if (record?.unlocked_at) {
      const date = new Date(record.unlocked_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
      return `<span class="a-ok">${icon('ok',17)}Unlocked ${esc(date)}</span>`;
    }
    const target = a.progress?.target;
    if (!visible(a) || !state()?.signedIn || !(target>1)) return `<span class="a-off">${icon('lock',15)} Locked</span>`;
    const value = Math.min(target,Math.max(0,record?.progress||0));
    return `<span class="a-progress"><progress value="${value}" max="${target}" aria-label="${esc(name(a))} progress"></progress>
      <span>${fmt(value)} / ${fmt(target)} ${esc(a.progress.unit)}</span></span>`;
  }
  function reveal(a) {
    return visible(a) ? '' : `<button class="a-cta" data-ach-reveal="${a.id}">Reveal secret</button>`;
  }
  function sharedStats(id) {
    const list = records(id);
    const total = id ? byGame(id).totalRepoScore : games.reduce((sum,g)=>sum+g.totalRepoScore,0);
    const count = list.filter(unlocked).length;
    const points = id ? state()?.summary?.(id)?.score : totalScore();
    return `${count} / ${list.length} unlocked · ${points==null?'—':fmt(points)} / ${fmt(total)} RepoScore`;
  }
  function matching(id,status) {
    const list = records(id);
    if (status==='Unlocked') return list.filter(unlocked).sort((a,b) =>
      new Date(mine(b).unlocked_at)-new Date(mine(a).unlocked_at) || b.number-a.number);
    if (status==='Locked') return list.filter(a => !unlocked(a));
    if (status==='In progress') return list.filter(a => !unlocked(a) && visible(a) && mine(a)?.progress>0);
    return list;
  }
  function mosaicList() {
    if (game || filter!=='All') return matching(game,filter);
    // Interleave four at a time. A shorter series simply drops out when exhausted.
    const groups = games.map(g => matching(g.id,'Unlocked').concat(matching(g.id,'Locked')));
    const list = [];
    for (let start=0;start<Math.max(...groups.map(group=>group.length));start+=4) {
      for (const group of groups) list.push(...group.slice(start,start+4));
    }
    return list;
  }
  function tile(a) {
    const active = selected===a.id;
    const done = unlocked(a);
    return `<button data-tile="${a.id}" aria-pressed="${active}" tabindex="${active?0:-1}" class="${done?'lit':''}"
        aria-label="${esc(name(a))}, ${esc(byGame(a.game).name)}, ${done?'Unlocked':'Locked'}">
        ${badge(a)}${visible(a)?icon(done?'tick':'lock',15):''}</button>`;
  }
  function info(a) {
    const g = byGame(a.game);
    return `<div class="a-ti-top">
        <span class="visually-hidden">${esc(g.name)}</span>${artwork(g)}
        <button class="a-emblem" data-ach-detail="${a.id}" aria-label="Inspect ${esc(name(a))}">${badge(a)}</button>
      </div>
      <div class="a-ti-low">
        <div class="a-over">${visible(a)?esc(a.category):'Secret'}</div>
        <h3>${esc(name(a))}</h3><p>${esc(description(a))}</p>${reveal(a)}
        <div class="a-result">${progress(a)}${score('+'+a.repoScore)}</div>
      </div>`;
  }
  function mosaic() {
    const list = mosaicList();
    const pages = Math.max(1, Math.ceil(list.length/pageSize));
    page = Math.min(page,pages-1);
    const start = page*pageSize;
    const group = list.slice(start,start+pageSize);
    if (!group.some(a => a.id===selected)) selected = group[0]?.id || '';
    const count = state()?.signedIn && state().repoScore==null ? '—' : awards.filter(unlocked).length;
    return `<section class="a-base${game?' ach-game-view':''}" data-ach-game-view="${game}">
      <header class="a-top">
        <div class="a-line"><h2>Achievements</h2>
          <button class="a-total" data-ach-search="all" title="${esc(sharedStats(''))}">
            <span class="a-unlocked">${icon('cup',19)}<b>${count}</b> / ${awards.length} unlocked</span><i></i>${score(earned())}
          </button>
        </div>
        <div class="a-line">
          <nav class="a-switch ach-breadcrumb" aria-label="Filter by game">
            <button data-ach-game="" aria-pressed="${!game}">All games</button>
            ${games.map(g=>`<button class="ach-game-card" data-ach-game="${g.id}" aria-pressed="${game===g.id}" title="${esc(sharedStats(g.id))}">${esc(g.name)}</button>`).join('')}
          </nav>
          <button class="a-link" data-ach-search="current" aria-keyshortcuts="/">${icon('search')} Search</button>
        </div>
      </header>
      ${notice()}
      <div class="a-mosaic">
        <div class="a-mosaic-main">
          <div class="a-line"><h3>Collection</h3>
            <div class="a-switch" role="group" aria-label="Filter by status">
              ${['All','Unlocked','Locked'].map(v=>`<button data-ach-filter="${v}" aria-pressed="${filter===v}">${v}</button>`).join('')}
            </div>
          </div>
          <div class="a-grid">${group.map(tile).join('') || `<div class="a-empty">${icon('cup',32)}
            <p>${filter==='Unlocked'?'No achievements unlocked yet.':'No locked achievements left.'}</p>
            <button class="a-link" data-ach-filter="All">Show all achievements</button></div>`}</div>
          <div class="a-line a-mfoot"><span role="status">${list.length?`${start+1}–${start+group.length} of ${list.length}`:'0 achievements'}</span>
            <div class="a-pager">
              <button data-ach-page="-1" aria-label="Previous page" ${page===0?'disabled':''}>${icon('prev')}</button>
              <span>${page+1} / ${pages}</span>
              <button data-ach-page="1" aria-label="Next page" ${page===pages-1?'disabled':''}>${icon('next')}</button>
            </div>
          </div>
        </div>
        <aside class="a-tile-info" aria-live="polite">${selected?info(item(selected)):'<div class="a-empty">Choose an achievement to see its details.</div>'}</aside>
      </div>
    </section>`;
  }
  function selectTile(id) {
    selected = id;
    for (const el of panel.querySelectorAll('[data-tile]')) {
      const active = el.dataset.tile===id;
      el.setAttribute('aria-pressed',String(active));
      el.tabIndex = active?0:-1;
    }
    const card = get('.a-tile-info');
    card.innerHTML = info(item(id));
    loadVisible(card);
    if (!motion().matches) {
      get('.a-emblem').animate([{transform:'translateY(4px) scale(.94)',opacity:.66},{transform:'none',opacity:1}],
        {duration:420,easing:'cubic-bezier(.22,.75,.19,1)'});
      get('.a-ti-low').animate([{opacity:.6},{opacity:1}],{duration:350});
    }
  }
  function loadVisible(root) {
    root.querySelectorAll('[data-sheet]').forEach(loadBadge);
  }

  function options(list, current) {
    return list.map(([id,label])=>`<option value="${esc(id)}" ${id===current?'selected':''}>${esc(label)}</option>`).join('');
  }
  function catalogue() {
    const s = search;
    return `<section class="a-catalogue" aria-label="Achievement catalogue">
      <div class="a-cat-top a-line"><button class="a-link" data-ach-back>${icon('back')} Achievements</button>${score(earned())}</div>
      <div class="a-line"><h2>All achievements</h2>
        <label class="a-find">${icon('search',19)}
          <input type="search" id="ach-search" placeholder="Search achievements" aria-label="Search achievements" value="${esc(s.query)}" maxlength="150" autocomplete="off">
        </label>
      </div>
      <div class="a-filters">
        <select id="ach-game" aria-label="Game">${options([['','All games'],...games.map(g=>[g.id,g.name])],s.game)}</select>
        <select id="ach-status" aria-label="Status">${options([['All','All statuses'],['Unlocked','Unlocked'],['In progress','In progress'],['Locked','Locked']],s.filter)}</select>
        <select id="ach-category" aria-label="Category"></select>
        <select id="ach-sort" aria-label="Sort achievements">${options([['default','Default order'],['score-desc','Highest score'],['score-asc','Lowest score'],['name','Name (A–Z)']],s.sort)}</select>
        <label><input id="ach-reveal-all" type="checkbox" ${revealAll?'checked':''}> Reveal secret achievements</label>
      </div>
      ${notice()}
      <div class="a-line a-cat-meta"><span id="ach-result-count" role="status"></span><span class="a-game-stats"></span></div>
      <div class="a-cat-list ach-list" id="ach-list"></div>
    </section>`;
  }
  function categories() {
    const source = records(search.game);
    const values = [...new Set(source.filter(visible).map(a => a.category))].map(k => [k,k]);
    if (source.some(a => !visible(a))) values.push(['secret','Secret achievements']);
    if (!values.some(([v]) => v===search.category)) search.category='all';
    get('#ach-category').innerHTML = options([['all','All categories'],...values],search.category);
  }
  function results(keep=false) {
    observer.disconnect();
    const s = search, list = get('#ach-list');
    const offset = keep ? list.scrollTop : 0;
    const needle = s.query.trim().toLocaleLowerCase('en-GB');
    const source = matching(s.game,s.filter);
    const shown = new Set([...revealed,...source.filter(unlocked).map(a=>a.id)]);
    const matches = model.select(source,{
      category:s.category,sort:s.sort,revealAll,revealed:shown
    }).filter(a => [name(a),description(a),byGame(a.game).name,visible(a)?a.category:''].join(' ').toLocaleLowerCase('en-GB').includes(needle));
    get('#ach-result-count').textContent = matches.length + (matches.length===1?' achievement':' achievements');
    get('.a-game-stats').textContent = sharedStats(s.game);
    const g = byGame(s.game);
    get('.a-game-stats').title = g ? g.genre+' · '+g.description : '';
    list.innerHTML = matches.map(a=>`<button class="a-row ach-row${unlocked(a)?' lit':''}" data-ach-detail="${a.id}">
      ${badge(a)}
      <span class="a-row-main"><strong>${esc(name(a))}</strong><span>${esc(byGame(a.game).name)} · ${visible(a)?esc(a.category):'Secret'}</span></span>
      ${progress(a)}
      <span class="a-global" title="Of signed-in players who started this game since achievement tracking began">${esc(percentage(a))}<small>of players</small></span>
      ${score('+'+a.repoScore,false)}${icon('next')}
    </button>`).join('') ||
      `<div class="a-empty">${icon('search',32)}<h3>No achievements found</h3><p>Try another name or clear your filters.</p><button class="a-link" data-ach-clear>Clear filters</button></div>`;
    list.scrollTop = offset;
    list.querySelectorAll('[data-sheet]').forEach(el => observer.observe(el));
  }
  function showCatalogue(id='',status='All',from='current') {
    search = {game:id,filter:status,category:'all',sort:'default',query:'',from};
    host.scrollTop = 0;
    paint();
    get('#ach-search').focus({preventScroll:true});
  }
  function closeCatalogue() {
    const {from} = search;
    search = null;
    paint();
    get(`[data-ach-search="${from}"]`)?.focus({preventScroll:true});
  }
  function detailBody(a) {
    const g = byGame(a.game);
    return `<article class="ach-detail" data-award="${a.id}">
      <div class="a-dialog-image">${artwork(g)}</div>${badge(a)}
      <div class="a-over">${esc(g.name)} · ${visible(a)?esc(a.category):'Secret'}</div>
      <h2 id="account-detail-title">${esc(name(a))}</h2>
      <p>${esc(description(a))}</p>
      <div class="a-line">${progress(a)}${score('+'+a.repoScore)}</div>
      <p class="a-global-detail"><strong>${esc(percentage(a))}</strong> of players completed this achievement</p>
      <p class="a-detail-note">Global completion counts signed-in players who have started this game since achievement tracking began. A dash means no statistics are available yet.</p>
      <div class="a-line a-dialog-actions">${reveal(a)}<button class="a-link" data-ach-catalogue>View game ${icon('arrow',17)}</button></div>
    </article>`;
  }
  function bindDetail(dialog,a) {
    loadVisible(dialog);
    dialog.querySelector('[data-ach-reveal]')?.addEventListener('click',() => {
      revealed.add(a.id);
      dialog.querySelector('.ach-detail').outerHTML = detailBody(a);
      bindDetail(dialog,a);
      dialog.querySelector('.account-detail-close').focus();
      paint();
    });
    dialog.querySelector('[data-ach-catalogue]').onclick = () => {
      dialog.close();
      showCatalogue(a.game);
    };
  }
  function detail(id) {
    const a = item(id);
    if (!a) return;
    const source = document.activeElement, origin = panel;
    const tile = source?.matches('[data-tile]');
    context.showDetail(detailBody(a));
    const dialog = document.getElementById('account-detail');
    if (!dialog?.querySelector('.ach-detail')) return;
    bindDetail(dialog,a);
    const dismiss = event => {if (event.target===dialog) dialog.close()};
    dialog.addEventListener('click',dismiss);
    dialog.addEventListener('close',() => {
      dialog.removeEventListener('click',dismiss);
      if (!origin.isConnected || origin!==panel || source?.isConnected || get('#ach-search')===document.activeElement) return;
      const replacement = get(tile?`[data-tile="${id}"]`:`[data-ach-detail="${id}"]`);
      (replacement || get('#ach-search') || get('[aria-pressed=true]'))?.focus({preventScroll:true});
    },{once:true});
  }
  function activate(e) {
    const button = e.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if ('achRetry' in d) {failed=false;paint();load();return}
    if ('achGame' in d) {
      if (d.achGame!==game) context.navigate(d.achGame);
      get(`[data-ach-game="${game}"]`)?.focus({preventScroll:true});
      if (game && panel.clientWidth<=600) showCatalogue(game);
    } else if (d.achFilter) {
      filter=d.achFilter;
      selected='';page=0;
      paint();
    } else if (d.achPage) {
      page+=Number(d.achPage);selected='';
      paint();
      if (document.activeElement!==get(`[data-ach-page="${d.achPage}"]`)) get('[data-ach-page]:enabled')?.focus({preventScroll:true});
    } else if (d.tile) {
      const same = d.tile===selected;
      if (!same) selectTile(d.tile);
      if (same || panel.clientWidth<=700) detail(d.tile);
    } else if (d.achDetail) detail(d.achDetail);
    else if (d.achReveal) {
      revealed.add(d.achReveal);
      paint();
      get('.a-emblem')?.focus({preventScroll:true});
    } else if (d.achSearch==='all') showCatalogue('','All','all');
    else if (d.achSearch) showCatalogue(game,filter);
    else if ('achBack' in d) closeCatalogue();
    else if ('achClear' in d) showCatalogue('','All',search.from);
  }
  function keys(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || !panel?.isConnected ||
        !panel.getClientRects().length || panel.closest('[inert],[hidden]') || document.querySelector('#account-detail[open]')) return;
    if (e.key==='Escape' && search) {
      e.preventDefault();e.stopPropagation();closeCatalogue();return;
    }
    if (e.target.matches('input,select,textarea,[contenteditable]')) return;
    if (e.key==='/' && !search && games) {
      e.preventDefault();showCatalogue(game,filter);return;
    }
    const row = e.target.closest('.a-switch,.a-grid');
    if (!row || !panel.contains(row) || !e.key.startsWith('Arrow')) return;
    const buttons = [...row.querySelectorAll('button')];
    const vertical = e.key==='ArrowUp'||e.key==='ArrowDown';
    const columns = row.matches('.a-grid') ? getComputedStyle(row).gridTemplateColumns.split(' ').length : 1;
    const step = (vertical ? columns : 1)*(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1);
    const next = buttons[(buttons.indexOf(e.target)+step+buttons.length*columns)%buttons.length];
    if (!next) return;
    e.preventDefault();e.stopPropagation();
    next.focus();
    if (next.dataset.tile) selectTile(next.dataset.tile);
  }
  function events() {
    const current = panel;
    const removed = new MutationObserver(()=>{
      if (current.parentElement===host) return;
      removed.disconnect();
      if (panel!==current) return;
      observer.disconnect();
      panel=null;
    });
    removed.observe(host,{childList:true});
    panel.addEventListener('click',activate);
    panel.addEventListener('input',e=>{
      if (e.target.id==='ach-search') {search.query=e.target.value;results()}
    });
    panel.addEventListener('change',e=>{
      switch (e.target.id) {
        case 'ach-game': search.game=e.target.value;categories();break;
        case 'ach-status': search.filter=e.target.value;break;
        case 'ach-category': search.category=e.target.value;break;
        case 'ach-sort': search.sort=e.target.value;break;
        case 'ach-reveal-all': revealAll=e.target.checked;revealed.clear();categories();break;
        default:return;
      }
      results();
    });
  }
  function paint() {
    observer.disconnect();
    if (!games) {
      panel.innerHTML = failed
        ? '<div class="a-empty"><h2>Unable to load achievements</h2><p>Please try again.</p><button class="a-cta" data-ach-retry>Try again</button></div>'
        : '<p class="a-note" role="status">Loading achievements…</p>';
      return;
    }
    const active=document.activeElement, previous=panel.contains(active)?active:null;
    const offset = get('#ach-list')?.scrollTop || 0;
    panel.innerHTML = search ? catalogue() : mosaic();
    if (search) {
      categories();results();get('#ach-list').scrollTop=offset;
    } else {
      loadVisible(panel);
    }
    if (previous) {
      const next = previous.id ? get('#'+previous.id) : [...panel.querySelectorAll('button')].find(b =>
        Object.keys(previous.dataset).every(k=>b.dataset[k]===previous.dataset[k]));
      next?.focus({preventScroll:true});
      if (next?.type==='search') next.setSelectionRange(previous.selectionStart,previous.selectionEnd);
    }
  }
  function mount(element,options) {
    const id = gameOrder.includes(options.game) ? options.game : '';
    const user = options.state.user?.id;
    const changed = game!==id || owner!==user;
    if (owner!==user) {revealed.clear();owner=user}
    host=element;context=options;
    const fresh = !panel || panel.parentElement!==element;
    if (fresh || changed) {
      game=id;page=0;filter='All';selected='';search=null;revealAll=false;
      if (fresh) {
        host.innerHTML='<div id="account-achievements" class="ach-mosaic"></div>';
        panel=host.firstElementChild;
        events();
      }
      paint();
    } else if (games && get('.a-total .a-mini')) {
      get('.a-total .a-mini').outerHTML=score(earned());
    }
    load();
    state()?.refresh?.();
  }
  document.addEventListener('keydown',keys,true);
  addEventListener('repo-achievement-state',()=>{
    if (!panel?.isConnected) return;
    paint();
    const open=document.querySelector('#account-detail[open] .ach-detail');
    if (open && awards) {
      const a=item(open.dataset.award);
      if (a) {
        const dialog=open.parentElement;
        const focus=open.contains(document.activeElement);
        open.outerHTML=detailBody(a);
        bindDetail(dialog,a);
        if (focus) dialog.querySelector('.account-detail-close').focus({preventScroll:true});
      }
    }
  });

  window.repoAchievements=Object.freeze({mount});
})();
