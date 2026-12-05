(() => {
 'use strict';
 const preview=!['repocompany.uk','www.repocompany.uk','repocompany.pages.dev'].includes(location.hostname);
 const service=window.repoAccount,audio=window.dashboardAudio,root=document.getElementById('dashboard'),state=service.state;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=n=>Number(n||0).toLocaleString('en-GB');
 const tabs=['profile','friends','inventory','achievements','shop','settings'];
 const labels={profile:'Profile',friends:'Friends',inventory:'Inventory',achievements:'Achievements',shop:'Shop',settings:'Settings'};
 const routeURL=id=>window.repoRoutes?.href(id)||'#'+id;
 const routeOrigin=()=>{const id=window.repoRoutes?.read()||location.hash.slice(1)||'collection';return id.startsWith('account')?'#collection':'#'+id;};
 const games=[{id:'kure',name:'KURE',image:'kure/mill.webp',genre:'Co-op survival horror',achievements:false},{id:'moratales',name:'Moratales',image:'moratales-town.png',genre:'Story & life sim'},{id:'manager',name:'Velmora Manager',image:'manager-central.png',genre:'Fantasy sports management'},{id:'morogue',name:'Morogue',image:'morogue-uncrowned.png',genre:'Action roguelite'},{id:'comp-run',name:'COMP-RUN',image:'comp-run/hero-art.webp',genre:'First-person horror parkour'}];
 const dialog=document.createElement('dialog');dialog.id='account-menu';dialog.className='account-dashboard';dialog.setAttribute('aria-labelledby','account-heading');
 dialog.innerHTML=`<div class="account-atmosphere" aria-hidden="true">${Array.from({length:26},(_,i)=>`<i style="--x:${(i*37+8)%100}%;--y:${(i*19+3)%100}%;--delay:-${i*2.3}s"></i>`).join('')}</div><header class="account-header"><button class="account-back" aria-label="Back to collection"><span class="brand" aria-hidden="true"></span></button><h1 id="account-heading" class="visually-hidden">Account</h1><nav class="account-tabs" role="tablist" aria-label="Account sections">${tabs.map(t=>`<button role="tab" id="account-tab-${t}" data-tab="${t}" aria-controls="account-content">${labels[t]}</button>`).join('')}</nav><div class="account-header-end"><span class="account-wallet"></span><button class="account-audio" aria-label="Mute audio"><svg viewBox="0 0 30 26" aria-hidden="true"><path d="M3 9h5l7-6v20l-7-6H3Z"/><path class="account-waves" d="M20 7q7 6 0 12M24 3q11 10 0 20"/></svg></button></div></header><section class="account-content" id="account-content" role="tabpanel" tabindex="0"></section><footer class="account-footer"><span aria-hidden="true"></span><button class="account-return"><kbd>Esc</kbd> Back to collection</button></footer>`;document.body.append(dialog);
 const detail=document.createElement('dialog');detail.id='account-detail';detail.className='account-detail';detail.setAttribute('aria-labelledby','account-detail-title');document.body.append(detail);
 const content=dialog.querySelector('#account-content');let current='profile',opener,detailOpener,origin='#collection',priorTitle='',filter='all',detailBusy=false,authContinuation=null;
 let achievementGame='';
 let viewedName='',viewedPlayer=null,profileRequest=0,profileUser=null;
 const username=()=>state.character?.username||'';
 const name=()=>state.social?.profile?.display_name||username();
 const score=()=>state.social?.profile?.repo_score;
 const heading=(eyebrow,title,copy='')=>`<div class="account-section-heading"><p class="account-eyebrow">${eyebrow}</p><h2>${esc(title)}</h2><p class="account-subtitle">${esc(copy)}</p></div>`;
 const status=(text,bad=false)=>`<p role="status" class="account-live-status${bad?' is-error':''}">${esc(text)}</p>`;
 const button=(attr,label)=>`<button class="account-soft-button" ${attr}>${label}</button>`;
 function signedOut(){return `${heading('YOUR REPO COMPANY ACCOUNT','Sign in','Sign in with your existing username to see your Repoints and friends.')}<div class="account-signin-actions">${button('data-login','Sign in →')}${button('data-register','Request an account')}</div>`;}
 function profileView(){return viewedName?window.repoProfile.player({player:viewedPlayer,games}):window.repoProfile.render({state,games});}
 function inventoryView(){
  return `${heading('YOUR COLLECTION','Inventory','Your runners, knife finishes and avatar frames.')}${window.repoRunnerShop.markup({inventory:true})}${window.repoKnifeShop.markup({inventory:true})}${frameInventory()}`;
 }
 function achievementsView(){return window.repoProfile.achievements({state,games});}
 let frameFilter='all';
 function frameCard(f){
  const owned=state.frames?.includes(f.id),equipped=state.social?.profile?.frame_id===f.id;
  return `<button class="frame-card ${f.kind==='premium'?'frame-card-premium':''}" data-frame="${f.id}" style="--frame-tone:${f.tone}" aria-label="Preview ${f.name}${owned?' — owned':f.kind==='achievement'?', earned in '+f.gameName:', '+fmt(f.price)+' Repoints'}"><span class="frame-card-stage">${window.repoFrames.portrait(f.id,state.social?.profile?.avatar,name(),state.social?.profile?.photo_version,username())}</span>${owned?`<span class="frame-owned-label">${equipped?'✓ Equipped':'✓ Owned'}</span>`:''}<span class="frame-card-copy"><strong>${f.name}</strong><span>${owned?'<em>'+ (equipped?'Equipped':'In your collection')+'</em>':f.kind==='achievement'?'Earn in '+esc(f.gameName):fmt(f.price)+' Repoints'}<span>Preview ↗</span></span></span></button>`;
 }
 function frameInventory(){
  const owned=window.repoFrames.catalog.filter(f=>state.frames?.includes(f.id));
  return `<section class="frame-inventory"><div class="frame-collection-head"><h3>Your avatar frames${owned.length?' · '+owned.length:''}</h3>${state.social?.profile?.frame_id?button('data-remove-frame','Remove frame'):button('data-shop-category="frames"','Browse frames →')}</div>${state.framesError?status(state.framesError,true):owned.length?`<p class="frame-equip-note">Select a frame to preview or equip it. Your choice follows your account.</p><div class="frame-grid">${owned.map(frameCard).join('')}</div>`:'<p class="frame-inventory-empty">Find avatar frames in the Shop.</p>'}</section>`;
 }
 function shopView(){return frameShopView();}
 function frameShopView(){const choices=[['all','All frames'],['standard','Shop'],['premium','Premium'],['achievement','Achievement rewards']];const list=window.repoFrames.catalog.filter(f=>frameFilter==='all'||f.kind===frameFilter);return `<div class="frame-shop-heading"><div><h2>Shop</h2></div><span>Preview with your avatar</span></div>${state.framesError?status(state.framesError,true):''}<div class="frame-filters" aria-label="Frame collection">${choices.map(([id,label])=>`<button class="account-soft-button" data-frame-filter="${id}" aria-pressed="${frameFilter===id}">${label}</button>`).join('')}</div><p class="frame-shop-note">${frameFilter==='achievement'?'Four trophies per game. Earn the achievement to unlock its frame, including achievements you have already completed.':frameFilter==='premium'?'Five elaborate designs, with layered animation and richer materials.':'Animated frames for your profile. Preview any design with your avatar.'}</p><div class="frame-grid">${list.map(frameCard).join('')}</div><h3 class="frame-pack-heading">The original collection</h3><div class="account-shop-grid"><article class="account-shop-pack"><p class="account-pack-series">THE ORIGINAL COLLECTION</p><button class="account-pack-art" data-pack><span class="account-pack-glow"></span><img src="account-assets/standard-pack.png" alt="Original TCG Pack"></button><div class="account-pack-copy"><h3>Original TCG Pack</h3><p>Original series · 1 card</p><div><span>${fmt(window.repoDashboardConfig.packPrice)} Repoints<small>Your balance: ${state.bank?fmt(state.bank.gp):'—'}</small></span>${button('data-pack','View pack →')}</div></div></article></div><p class="account-section-note">Earn 20 Repoints per active minute in COMP-RUN and Morogue, plus completion bonuses. Up to 7,200 play Repoints and 1,200 bonus Repoints per day. COMP-RUN bonuses apply once per map and difficulty each day. Menus and idle time do not count. Owned frames are permanent.</p>`;}
 function frameDetail(id){
  const f=window.repoFrames.get(id);if(!f)return;
  const owned=state.frames?.includes(id),equipped=state.social?.profile?.frame_id===id;
  const userId=state.user?.id;
  showDetail(`<div class="frame-detail" style="--frame-tone:${f.tone}"><div class="frame-detail-art">${window.repoFrames.portrait(id,state.social?.profile?.avatar,name(),state.social?.profile?.photo_version,username())}</div><div><p class="account-eyebrow">${f.kind==='achievement'?esc(f.gameName)+' · ACHIEVEMENT REWARD':f.kind==='premium'?'PREMIUM ANIMATED FRAME':'ANIMATED AVATAR FRAME'}</p><h2 id="account-detail-title">${f.name}</h2><p>${esc(f.animation||f.description)}</p>${f.kind==='achievement'?`<div class="frame-unlock"><strong>${esc(f.achievementName)}</strong><p>${esc(f.requirement)}</p><span>${owned?'✓ Achievement earned':'Unlocked automatically when your achievement syncs.'}</span></div>`:''}<p class="frame-detail-price">${owned?'In your collection':f.kind==='achievement'?'Achievement exclusive':fmt(f.price)+' Repoints'}</p><p class="frame-detail-balance">${owned?'':f.kind==='achievement'?'Earned through play. Not available to buy.':'Your balance: '+(state.bank?fmt(state.bank.gp):'—')+' Repoints'}</p><div class="frame-detail-actions"><button class="account-primary" id="frame-primary" ${equipped||state.frames===null||(!owned&&(f.kind==='achievement'||!state.bank||Number(state.bank.gp)<f.price))?'disabled':''}>${equipped?'Equipped':owned?'Equip frame':f.kind==='achievement'?'Achievement required':'Buy for '+fmt(f.price)+' Repoints'}</button>${equipped?'<button class="account-soft-button" id="frame-remove">Remove frame</button>':''}</div><p class="frame-feedback" id="frame-feedback" role="status">${state.framesError?esc(state.framesError):!owned&&state.bank&&Number(state.bank.gp)<f.price?'You need '+fmt(f.price-Number(state.bank.gp))+' more Repoints.':''}</p><div class="frame-detail-sample">${window.repoFrames.portrait(id,state.social?.profile?.avatar,name(),state.social?.profile?.photo_version,username())}<span>${esc(name())}<small>In your friends list</small></span></div></div></div>`);
  const action=detail.querySelector('#frame-primary'),feedback=detail.querySelector('#frame-feedback');let purchased=!!owned,uncertain=false;
  action.onclick=async()=>{
   if(detailBusy||uncertain||(f.kind==='achievement'&&!purchased))return;detailBusy=true;action.disabled=true;
   try{
    if(state.user?.id!==userId)throw Error('Your account changed. Reopen this preview.');
    if(!purchased){feedback.textContent='Adding to your collection…';await service.buyFrame(id);purchased=true;action.textContent='Equip frame';feedback.textContent='Added to your collection.';detail.querySelector('.frame-detail-price').textContent='In your collection';detail.querySelector('.frame-detail-balance').textContent='Your balance: '+fmt(state.bank.gp)+' Repoints';}
    else{feedback.textContent='Equipping…';await service.equipFrame(id);action.textContent='Equipped';feedback.textContent='Your frame is now on your profile.';}
   }catch(error){feedback.textContent=error.message;if(!purchased){uncertain=true;feedback.textContent+=' Refresh your collection before trying again.';}}
   finally{detailBusy=false;action.disabled=uncertain||state.social?.profile?.frame_id===id||state.user?.id!==userId;}
  };
  const remove=detail.querySelector('#frame-remove');if(remove)remove.onclick=async()=>{if(detailBusy)return;detailBusy=true;remove.disabled=true;try{if(state.user?.id!==userId)throw Error('Your account changed. Reopen this preview.');await service.equipFrame(null);remove.remove();action.textContent='Equip frame';action.disabled=false;feedback.textContent='Frame removed. It remains in your collection.';}catch(e){feedback.textContent=e.message;remove.disabled=false;}finally{detailBusy=false;}};
 }

 function friendsView(){return window.repoProfile.hub({state,games,filter});}
 function settingsView(){const p=audio.preferences();return `<div class="account-section-heading"><h2>Settings</h2></div><div class="account-settings-layout"><div><h3 class="account-settings-label">Audio</h3><div class="account-settings-row"><div><b>Sound</b><p>Mute or unmute the dashboard.</p></div><button class="account-switch" data-mute role="switch" aria-checked="${!p.muted}" aria-label="Dashboard sound"><span></span></button></div>${[['music','Background music'],['effects','Interface sounds'],['disc','Disc sound']].map(([key,label])=>`<label class="account-settings-row account-range"><span><b>${label}</b></span><span class="account-range-control"><input type="range" min="0" max="100" step="5" value="${Math.round(p[key]*100)}" data-mix="${key}" aria-label="${label}"><output>${Math.round(p[key]*100)}%</output></span></label>`).join('')}<div class="account-settings-row"><div><b>Reduced motion</b><p>Follows your device’s accessibility preference.</p></div><span>System</span></div><div class="account-settings-row"><div><b>Private profile</b><p>Only accepted friends can see your avatar, RepoScore and game activity. Pending requests do not grant access.</p></div><button class="account-switch" data-private-profile role="switch" aria-checked="${!!state.social?.profile?.private_profile}" aria-label="Private profile"><span></span></button></div><div class="account-settings-row"><div><b>Appear offline</b><p>Hide your online status and current game from friends.</p></div><button class="account-switch" data-invisible role="switch" aria-checked="${!!state.social?.profile?.invisible}" aria-label="Appear offline"><span></span></button></div></div><aside class="account-settings-aside"><p class="account-eyebrow">PROFILE</p><h3>${esc(name())}</h3>${button('data-edit-profile','Edit profile →')}${button('data-edit-avatar',state.social?.profile?.avatar?'Edit avatar →':'Create avatar →')}${binderButtons()}<p class="account-section-note">Browse the achievement catalogue from the Achievements tab.</p>${button('data-signout','Sign out')}</aside></div>`;}
 const views={profile:profileView,friends:friendsView,inventory:inventoryView,achievements:achievementsView,shop:shopView,settings:settingsView};
 function render(tab=current,{route=true,focus=false}={}){
  if(route){achievementGame='';viewedName='';viewedPlayer=null;profileRequest++;}
  if(tab==='progress')tab='achievements';
  current=tabs.includes(tab)?tab:'profile';dialog.dataset.accountTab=current;
  dialog.querySelectorAll('[data-tab][role="tab"]').forEach(b=>{const on=b.dataset.tab===current;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
  content.setAttribute('aria-labelledby','account-tab-'+current);
  if(current==='achievements')window.repoAchievements.mount(content,{state,games:games.filter(game=>game.achievements!==false),game:achievementGame,navigate:openAchievements,showDetail});
  else content.innerHTML=!state.ready?status('Loading your account…'):state.user?(state.error?status(state.error,true)+button('data-refresh','Try again'):views[current]()):signedOut();
  window.repoAvatar?.hydrate(content);
  dialog.querySelector('.account-wallet').textContent=state.user?`${state.bank?fmt(state.bank.gp):'—'} Repoints`:'Guest';
  if(route){content.scrollTop=0;if(dialog.open)history.replaceState({scene:'account',returnHash:origin},'',routeURL('account/'+current+(current==='achievements'&&achievementGame?'/'+achievementGame:'')));}
  if(focus){const b=dialog.querySelector('#account-tab-'+current);b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});}
  document.title='Repo Company — Account / '+labels[current];
 }
 function alignAccountHeader(){
  const brand=root.querySelector('.brand').getBoundingClientRect();
  const scale=brand.width/143;
  dialog.style.setProperty('--account-scale',scale);
  dialog.style.setProperty('--account-logo-left',brand.left+'px');
  // The collection can be vertically letterboxed; keep Account navigation in its header.
  dialog.style.setProperty('--account-logo-top',Math.min(brand.top,36*scale)+'px');
  dialog.style.setProperty('--account-logo-right',brand.right+'px');
  dialog.style.setProperty('--account-glow',root.style.getPropertyValue('--game-glow')||'125,155,113');
 }
 addEventListener('resize',()=>requestAnimationFrame(alignAccountHeader));
 function open({tab='profile',player='',game='',route=true,origin:from}={}){
  if(root.dataset.launching)return;
  achievementGame=['moratales','manager','morogue','comp-run'].includes(game)?game:'';
  if(!dialog.open){opener=document.activeElement;priorTitle=document.title;origin=from||routeOrigin();root.dispatchEvent(new Event('account-opening'));audio.spin(false);dialog.showModal();root.inert=true;document.body.classList.add('account-is-open');if(route)history.pushState({scene:'account',returnHash:origin},'',routeURL('account/'+tab));}
  const target=tab==='profile'&&/^[a-zA-Z0-9_-]{3,16}$/.test(player)&&player.toLowerCase()!==username().toLowerCase()?player.toLowerCase():'';
  if(viewedName!==target){viewedName=target;viewedPlayer=null;profileRequest++;}
  alignAccountHeader();render(tab,{route:false});if(route)history.replaceState({scene:'account',returnHash:origin},'',routeURL('account/'+current+(viewedName?'/'+viewedName:achievementGame?'/'+achievementGame:'')));if(viewedName)loadPlayer();dialog.querySelector('.account-back').focus({preventScroll:true});
 }
 function close({route=true}={}){if(!dialog.open||detailBusy||window.repoAvatarStudio?.busy)return;if(document.getElementById('avatar-creator')?.open)document.getElementById('avatar-creator').close();if(detail.open)detail.close();dialog.close();root.inert=false;document.body.classList.remove('account-is-open');if(route){history.pushState({scene:'collection'},'',routeURL('collection'));dispatchEvent(new PopStateEvent('popstate'));}}
 function showDetail(html){window.repoKnifeShop?.dispose();window.repoRunnerShop?.dispose();detailOpener=document.activeElement;detail.innerHTML=`<button class="account-detail-close" aria-label="Close details">×</button>${html}`;window.repoAvatar?.hydrate(detail);if(!detail.open)detail.showModal();detail.querySelector('.account-detail-close').onclick=()=>{if(!detailBusy)detail.close();};}
 detail.addEventListener('cancel',e=>{if(detailBusy)e.preventDefault();});detail.addEventListener('close',()=>{window.repoKnifeShop?.dispose();window.repoRunnerShop?.dispose();detailOpener?.focus({preventScroll:true});});
 function login(after=null,create=false){if(create){location.href='/account-access/?mode=request';return;}authContinuation=after;showDetail(`<form class="account-profile-form" id="account-login-form"><p class="account-eyebrow">YOUR REPO COMPANY ACCOUNT</p><h2 id="account-detail-title">${create?'Create your account.':'Welcome back.'}</h2><label>Username<input name="username" required minlength="3" maxlength="16" pattern="(?:[A-Za-z0-9_]|-){3,16}" autocomplete="username"></label><label>Password<input name="password" type="password" required minlength="8" autocomplete="${create?'new-password':'current-password'}"></label><p class="account-detail-note">${create?'Use 3–16 letters, numbers, _ or -.':'Use your existing Repo Company username and password.'}</p><p role="status" id="auth-feedback"></p><button type="submit" class="account-primary">${create?'Create account':'Sign in'}</button></form>`);detail.querySelector('form').onsubmit=async e=>{e.preventDefault();if(detailBusy)return;detailBusy=true;const b=e.currentTarget.querySelector('[type="submit"]');b.disabled=true;detail.querySelector('#auth-feedback').textContent='Connecting…';const data=new FormData(e.currentTarget);try{await service.signIn(String(data.get('username')).trim(),String(data.get('password')),create);detailBusy=false;detail.close();const next=authContinuation;authContinuation=null;next?.();}catch(error){detail.querySelector('#auth-feedback').textContent=error.message;}finally{detailBusy=false;b.disabled=false;}};}
 function editProfile(){if(!state.social){showMessage('Profile unavailable','Reload your account to try again.');return;}showDetail(`<form class="account-profile-form" id="account-profile-form"><p class="account-eyebrow">YOUR PROFILE</p><h2 id="account-detail-title">Edit profile</h2><label>Display name<input name="name" maxlength="24" value="${esc(name())}" required></label><label>Profile line<textarea name="bio" maxlength="100">${esc(state.social.profile.bio)}</textarea></label><p class="account-detail-note">Your login username stays ${esc(username())}.</p><p role="status" id="profile-feedback"></p><button class="account-primary">Save profile</button></form>`);const pictureEditor=window.repoProfilePhotos?.editor(detail.querySelector('form'),{...state.social.profile,username:username(),display:name()},detail.querySelector('#profile-feedback'));detail.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);detailBusy=true;try{await pictureEditor?.save();await service.setProfile({displayName:String(f.get('name')),bio:String(f.get('bio')),invisible:!!state.social.profile.invisible});detailBusy=false;detail.close();}catch(error){detail.querySelector('#profile-feedback').textContent=error.message;}finally{detailBusy=false;}};}
 function showMessage(title,text){showDetail(`<div class="account-achievement-detail"><h2 id="account-detail-title">${esc(title)}</h2><p>${esc(text)}</p></div>`);}
 async function friendAction(action,player){await service.api('friends',{action,username:player});await service.refreshSocial();}
 function addFriend(){showDetail(`<form class="account-profile-form" id="friend-search"><p class="account-eyebrow">ADD A FRIEND</p><h2 id="account-detail-title">Add friend</h2><label>Exact username<input name="username" required minlength="3" maxlength="16" pattern="(?:[A-Za-z0-9_]|-){3,16}" autocomplete="off" placeholder="Player username"></label><button class="account-primary">Find player</button><div id="friend-results" role="status"></div></form>`);detail.querySelector('form').onsubmit=async e=>{e.preventDefault();const result=detail.querySelector('#friend-results');result.textContent='Searching…';try{const value=String(new FormData(e.currentTarget).get('username')).trim();const data=await service.api('search?username='+encodeURIComponent(value));result.innerHTML=data.players.length?data.players.map(p=>`<p><button type="button" data-search-profile="${esc(p.username)}">${esc(p.username)} →</button></p>${button(`type="button" data-send-request="${esc(p.username)}"`,'Send friend request')}`).join(''):'No player found with that username.';result.querySelector('[data-search-profile]')?.addEventListener('click',e=>friendProfile(e.currentTarget.dataset.searchProfile));result.querySelector('[data-send-request]')?.addEventListener('click',async e=>{e.currentTarget.disabled=true;try{await friendAction('request',e.currentTarget.dataset.sendRequest);result.textContent='Friend request sent.';}catch(error){result.textContent=error.message;}});}catch(error){result.textContent=error.message;}};}
 async function loadPlayer(){
  if(!viewedName||!state.user)return;
  const target=viewedName,userId=state.user.id,ticket=++profileRequest;profileUser=userId;
  let result;try{result=await service.api('profile?username='+encodeURIComponent(target));}catch(error){result={error:error.message};}
  if(ticket!==profileRequest||viewedName!==target||state.user?.id!==userId||!dialog.open)return;
  viewedPlayer=result;render('profile',{route:false});
 }
 function friendProfile(player){
  if(!/^[a-zA-Z0-9_-]{3,16}$/.test(player))return;
  if(detail.open)detail.close();
  history.pushState({scene:'account',returnHash:origin},'',routeURL('account/profile/'+player.toLowerCase()));
  open({tab:'profile',player,route:false});content.scrollTop=0;content.focus({preventScroll:true});
 }
 function confirmFriend(action,player){showDetail(`<div class="account-achievement-detail"><h2 id="account-detail-title">${action==='block'?'Block':'Remove'} ${esc(player)}?</h2><p>${action==='block'?'This removes the friendship and prevents further friend requests between you.':'They will be removed from your Friends list.'}</p><p id="friend-action-feedback" role="status"></p><button class="account-primary" id="confirm-friend-action">${action==='block'?'Block player':'Remove friend'}</button></div>`);detail.querySelector('#confirm-friend-action').onclick=async e=>{e.currentTarget.disabled=true;try{await friendAction(action,player);detail.close();}catch(error){detail.querySelector('#friend-action-feedback').textContent=error.message;e.target.disabled=false;}};}
 dialog.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{
  if(b.matches('.account-back,.account-return'))return close();if(b.dataset.tab)return render(b.dataset.tab,{focus:b.hasAttribute('role')});
  if(b.hasAttribute('data-login'))return login();if(b.hasAttribute('data-register'))return login(null,true);
  if(b.hasAttribute('data-refresh'))return service.refresh();if(b.hasAttribute('data-edit-avatar'))return await window.repoAvatarStudio.open();if(b.hasAttribute('data-edit-profile'))return editProfile();
  if(b.hasAttribute('data-signout')){b.disabled=true;return await service.signOut();}
  if(b.dataset.shopCategory)return render('shop',{route:current!=='shop'});
  if(b.hasAttribute('data-runner-refresh'))return service.refresh();
  if(b.dataset.runnerSkin)return window.repoRunnerShop.open(b.dataset.runnerSkin,{detail,showDetail,setBusy:value=>{detailBusy=value;}});
  if(b.hasAttribute('data-knife-refresh'))return service.refresh();
  if(b.dataset.knifeFinish)return window.repoKnifeShop.open(b.dataset.knifeFinish,{detail,showDetail,setBusy:value=>{detailBusy=value;}});
  if(b.dataset.frameFilter){frameFilter=b.dataset.frameFilter;render('shop',{route:false});content.querySelector('[data-frame-filter="'+frameFilter+'"]')?.focus({preventScroll:true});return;}if(b.dataset.frame)return frameDetail(b.dataset.frame);if(b.hasAttribute('data-remove-frame')){b.disabled=true;await service.equipFrame(null);return;}if(b.hasAttribute('data-add-friend'))return addFriend();
  if(b.dataset.filter){filter=b.dataset.filter;return render();}
  if(b.dataset.friendAction){b.disabled=true;return await friendAction(b.dataset.friendAction,b.dataset.player);}
  if(b.dataset.friendProfile)return friendProfile(b.dataset.friendProfile);
  if(b.hasAttribute('data-retry-profile'))return loadPlayer();
  if(b.dataset.removeFriend)return confirmFriend('remove',b.dataset.removeFriend);
  if(b.dataset.blockPlayer)return confirmFriend('block',b.dataset.blockPlayer);
  if(b.hasAttribute('data-private-profile')){if(!state.social)throw Error('Your profile is not available. Try again.');b.disabled=true;await service.api('privacy',{privateProfile:!state.social.profile.private_profile});return await service.refreshSocial();}
  if(b.dataset.game && games.some(game=>game.id===b.dataset.game)){close({route:false});history.pushState({},'',routeURL(b.dataset.game));dispatchEvent(new PopStateEvent('popstate'));return;}
  if(b.matches('.account-audio')||b.hasAttribute('data-mute'))return document.querySelector('[data-audio]').click();
  if(b.hasAttribute('data-invisible')){if(!state.social)throw Error('Your profile is not available. Try again.');b.disabled=true;await service.setProfile({displayName:name(),bio:state.social.profile.bio,invisible:!state.social.profile.invisible});}
 }catch(error){showMessage('Could not complete that action',error.message);b.disabled=false;}});
 dialog.addEventListener('input',e=>{if(e.target.dataset.mix){audio.setMix(e.target.dataset.mix,Number(e.target.value)/100);e.target.nextElementSibling.textContent=e.target.value+'%';}});
 dialog.querySelector('.account-tabs').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();render(tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(tabs.indexOf(current)+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length],{focus:true});});
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 const mute=document.querySelector('[data-audio]');function syncMute(){const on=mute.getAttribute('aria-pressed')==='true';dialog.querySelector('.account-audio').setAttribute('aria-label',on?'Unmute audio':'Mute audio');dialog.querySelector('.account-waves').style.opacity=on?0:1;dialog.querySelector('[data-mute]')?.setAttribute('aria-checked',String(!on));}
 new MutationObserver(syncMute).observe(mute,{attributes:true,attributeFilter:['aria-pressed']});syncMute();
 addEventListener('repo-achievement-state',()=>{if(dialog.open&&current==='profile'&&!viewedName)render(current,{route:false});});
 addEventListener('repo-account-state',()=>{if(profileUser!==state.user?.id){viewedPlayer=null;profileRequest++;profileUser=state.user?.id;}if(dialog.open){render(current,{route:false});if(viewedName)loadPlayer();}});
 function openAchievements(game=''){
  const returnHash=dialog.open?origin:routeOrigin();
  const target=['moratales','manager','morogue','comp-run'].includes(game)?game:'';
  if(detail.open)detail.close();
  history.pushState({scene:'account',returnHash},'',routeURL('account/achievements'+(target?'/'+target:'')));
  open({tab:'achievements',game:target,route:false,origin:returnHash});content.scrollTop=0;content.focus({preventScroll:true});
 }
 document.addEventListener('click',event=>{const button=event.target.closest('[data-open-achievements]');if(button)openAchievements(button.dataset.openAchievements);});
 window.accountMenu=Object.freeze({open,close,login,openAchievements});
})();
