(() => {
 'use strict';
 const preview=!['repocompany.uk','www.repocompany.uk','repocompany.pages.dev'].includes(location.hostname);
 const service=window.repoAccount,audio=window.dashboardAudio,root=document.getElementById('dashboard'),state=service.state;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=n=>Number(n||0).toLocaleString('en-GB');
 const tabs=['profile','friends','achievements','toolshed','settings'];
 const labels={profile:'Profile',friends:'Friends',achievements:'Achievements',toolshed:'Toolshed',settings:'Settings'};
 const routeURL=id=>window.repoRoutes?.href(id)||'#'+id;
 const routeOrigin=()=>{const id=window.repoRoutes?.read()||location.hash.slice(1)||'collection';return id.startsWith('account')?'#collection':'#'+id;};
 const games=[{id:'craftydd',name:'Craftydd',image:'craftydd/prospect.webp',genre:'Sandbox survival',achievements:false},{id:'kure',name:'KURE',image:'kure/mill.webp',genre:'Co-op survival horror',achievements:false},{id:'moratales',name:'Moratales',image:'moratales-town.png',genre:'Story & life sim'},{id:'manager',name:'Velmora Manager',image:'manager-central.png',genre:'Fantasy sports management'},{id:'morogue',name:'Morogue',image:'morogue-uncrowned.png',genre:'Action roguelite'},{id:'comp-run',name:'COMP-RUN',image:'comp-run/hero-art.webp',genre:'First-person horror parkour'}];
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
// Runs within the account menu closure so profile navigation uses its request guards and routing.
 const trail=[];
 let returning=null,viewerState='';
 function viewerSnapshot(){
  return JSON.stringify([state.bank?.gp,state.social?.activity,state.socialError,state.social?.friends]);
 }
 function shouldRefreshPlayer(){
  return !viewedName||!viewedPlayer||!state.ready||!state.user||state.error||
    !content.querySelector('.player-profile')||viewerSnapshot()!==viewerState;
 }
 function profileView(){
  if(viewedName)viewerState=viewerSnapshot();
  const last=trail.at(-1);
  return viewedName?window.repoProfile.player({player:viewedPlayer,games,state,target:viewedName,backLabel:last?.label}):window.repoProfile.render({state,games});
 }
 function resetPlayer(){
  trail.length=0;returning=null;viewerState='';
  viewedName='';viewedPlayer=null;profileRequest++;
 }
 function friendProfile(player,library=false){
  if(!/^[a-zA-Z0-9_-]{3,16}$/.test(player))return;
  const target=player.toLowerCase();
  if(viewedName===target)return;
  if(detail.open)detail.close();
  const tab=current,prior=viewedName;
  const label=library?'Back to Library':prior?'Back to @'+prior:'Back to '+(tab==='profile'?'my profile':labels[tab]);
  const search=content.querySelector('.rf-page input[type="search"]')?.value||'';
  const entry={tab,prior,label,search,library,scroll:content.scrollTop,target,key:window.navigation?.currentEntry?.key};
  if(trail.length===24)trail.shift();
  trail.push(entry);
  returning=null;
  history.pushState({scene:'account',returnHash:origin},'',routeURL('account/profile/'+target));
  open({tab:'profile',player:target,route:false});
  content.scrollTop=0;content.focus({preventScroll:true});
 }
 function restoreView(entry){
  if(entry.library){dialog.querySelector('#launcher-library-tab')?.click();return;}
  const input=content.querySelector('.rf-page input[type="search"]');
  if(input&&entry.search){input.value=entry.search;input.dispatchEvent(new Event('input'));}
  content.scrollTop=entry.scroll;
  const link=[...content.querySelectorAll('[data-friend-profile]'),...dialog.querySelectorAll('.royal-roster [data-friend-profile]')]
   .find(el=>el.dataset.friendProfile.toLowerCase()===entry.target&&el.offsetWidth&&!el.closest('[inert]'));
  (link||content).focus({preventScroll:true});
 }
 // Use the portal's existing Back route so mouse Back and on-screen Back
 // consume one history entry. Keep only transient list state in memory.
 window.addEventListener('popstate',()=>{
  if(!dialog.open||!viewedName)return;
  const entry=trail.at(-1);
  if(!entry||entry.key!==window.navigation?.currentEntry?.key){trail.length=0;returning=null;return;}
  trail.pop();
  if(entry.prior)returning=entry;
  else requestAnimationFrame(()=>{if(dialog.open&&!viewedName&&current===entry.tab)restoreView(entry);});
 },true);
 function playerBack(){
  if(trail.length)history.back();
  else render('friends',{focus:true});
 }
 async function loadPlayer(){
  if(!viewedName||!state.user)return;
  const target=viewedName,userId=state.user.id,ticket=++profileRequest;profileUser=userId;
  if(viewedPlayer?.error&&content.querySelector('[data-retry-profile]:disabled')){viewedPlayer=null;render('profile',{route:false});}
  let result;
  try{
   result=await service.api('profile?username='+encodeURIComponent(target));
   if(result.username?.toLowerCase()!==target)throw Error('This profile is unavailable.');
  }catch(error){result={error:error.message||'Profile unavailable.'};}
  if(ticket!==profileRequest||viewedName!==target||state.user?.id!==userId||!dialog.open||current!=='profile')return;
  if(!returning&&content.querySelector('.player-profile')&&JSON.stringify(result)===JSON.stringify(viewedPlayer))return;
  const first=!viewedPlayer;
  viewedPlayer=result;render('profile',{route:false});
  if(returning){restoreView(returning);returning=null;}
  if(first&&!(window.RoyalMixer?.motion||matchMedia('(prefers-reduced-motion: reduce)')).matches){
   for(const bar of content.querySelectorAll('.player-time .profile-meter i')){
    bar.animate([{transform:'scaleX(0)'},{transform:'none'}],{duration:470,delay:105,fill:'backwards',easing:'cubic-bezier(.24,.74,.22,1)'});
   }
   const parts=content.querySelectorAll('.player-portrait,.account-profile-copy,.profile-score,.profile-activity');
   parts.forEach((node,i)=>node.animate(
     [{opacity:0,transform:node.matches('.player-portrait')?'scale(.96)':'translateY(7px)'},{opacity:1,transform:'none'}],
     {duration:345,delay:i*28,fill:'backwards',easing:'cubic-bezier(.22,.79,.22,1)'}));
  }
 }
 dialog.addEventListener('close',()=>{if(!dialog.open)resetPlayer();});
 dialog.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  b.closest('.player-pop:popover-open')?.hidePopover();
  if(b.hasAttribute('data-player-back'))playerBack();
 });
 function achievementsView(){return window.repoProfile.achievements({state,games});}
 function friendsView(){return window.repoProfile.hub({state,games,filter});}
 function settingsView(){const p=audio.preferences();return `<div class="account-section-heading"><h2>Settings</h2></div><div class="account-settings-layout"><div><h3 class="account-settings-label">Audio</h3><div class="account-settings-row"><div><b>Sound</b><p>Mute or unmute the dashboard.</p></div><button class="account-switch" data-mute role="switch" aria-checked="${!p.muted}" aria-label="Dashboard sound"><span></span></button></div>${[['music','Background music'],['effects','Interface sounds'],['disc','Disc sound']].map(([key,label])=>`<label class="account-settings-row account-range"><span><b>${label}</b></span><span class="account-range-control"><input type="range" min="0" max="100" step="5" value="${Math.round(p[key]*100)}" data-mix="${key}" aria-label="${label}"><output>${Math.round(p[key]*100)}%</output></span></label>`).join('')}<div class="account-settings-row"><div><b>Reduced motion</b><p>Follows your device’s accessibility preference.</p></div><span>System</span></div><div class="account-settings-row"><div><b>Private profile</b><p>Only accepted friends can see your avatar, RepoScore and game activity. Pending requests do not grant access.</p></div><button class="account-switch" data-private-profile role="switch" aria-checked="${!!state.social?.profile?.private_profile}" aria-label="Private profile"><span></span></button></div><div class="account-settings-row"><div><b>Appear offline</b><p>Hide your online status and current game from friends.</p></div><button class="account-switch" data-invisible role="switch" aria-checked="${!!state.social?.profile?.invisible}" aria-label="Appear offline"><span></span></button></div></div><aside class="account-settings-aside"><p class="account-eyebrow">PROFILE</p><h3>${esc(name())}</h3>${button('data-edit-profile','Edit profile →')}${button('data-edit-avatar',state.social?.profile?.avatar?'Edit avatar →':'Create avatar →')}<p class="account-section-note">Browse the achievement catalogue from the Achievements tab.</p>${button('data-signout','Sign out')}</aside></div>`;}
 const views={profile:profileView,friends:friendsView,achievements:achievementsView,settings:settingsView};
 function render(tab=current,{route=true,focus=false,background=false}={}){
  if(route){achievementGame='';resetPlayer();}
  if(tab==='progress')tab='achievements';
  current=tabs.includes(tab)?tab:'profile';dialog.dataset.accountTab=current;
  dialog.querySelectorAll('[data-tab][role="tab"]').forEach(b=>{const on=b.dataset.tab===current;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
  content.setAttribute('aria-labelledby','account-tab-'+current);
  if(current==='achievements')window.repoAchievements.mount(content,{state,games:games.filter(game=>game.achievements!==false),game:achievementGame,navigate:openAchievements,showDetail});
  else if(current==='settings'&&state.ready&&state.user&&!state.error&&window.RoyalMixer)window.RoyalMixer.mount(content,{state,games,route});
  else if(current==='toolshed'&&window.RoyalToolshed)window.RoyalToolshed.mount(content);
  else if(current==='friends'&&state.ready&&state.user&&!state.error&&window.RoyalFriends)window.RoyalFriends.mount(content,{state,games,filter,route});
  else content.innerHTML=!state.ready?status('Loading your account…'):state.user?(state.error?status(state.error,true)+button('data-refresh','Try again'):views[current]()):signedOut();
  window.repoAvatar?.hydrate(content);
  dialog.querySelector('.account-wallet').textContent=state.user?`${state.bank?fmt(state.bank.gp):'—'} Repoints`:'Guest';
  if(route){content.scrollTop=0;if(dialog.open)history.replaceState({scene:'account',returnHash:origin},'',routeURL('account/'+current+(current==='achievements'&&achievementGame?'/'+achievementGame:'')));}
  if(focus){const b=dialog.querySelector('#account-tab-'+current);b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});}
  if(!background)document.title='Repo Company — Account / '+labels[current];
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
  if(route||!target){trail.length=0;returning=null;}if(viewedName!==target){viewedName=target;viewedPlayer=null;profileRequest++;}
  alignAccountHeader();render(tab,{route:false});if(route)history.replaceState({scene:'account',returnHash:origin},'',routeURL('account/'+current+(viewedName?'/'+viewedName:achievementGame?'/'+achievementGame:'')));if(viewedName)loadPlayer();dialog.querySelector('.account-back').focus({preventScroll:true});
 }
 function close({route=true}={}){if(!dialog.open||detailBusy||window.repoAvatarStudio?.busy)return;if(document.getElementById('avatar-creator')?.open)document.getElementById('avatar-creator').close();if(detail.open)detail.close();dialog.close();root.inert=false;document.body.classList.remove('account-is-open');if(route){history.pushState({scene:'collection'},'',routeURL('collection'));dispatchEvent(new PopStateEvent('popstate'));}}
 function showDetail(html){detailOpener=document.activeElement;detail.innerHTML=`<button class="account-detail-close" aria-label="Close details">×</button>${html}`;window.repoAvatar?.hydrate(detail);if(!detail.open)detail.showModal();detail.querySelector('.account-detail-close').onclick=()=>{if(!detailBusy)detail.close();};}
 detail.addEventListener('cancel',e=>{if(detailBusy)e.preventDefault();});detail.addEventListener('close',()=>{detailOpener?.focus({preventScroll:true});});
 function login(after=null,create=false){if(create){location.href='/account-access/?mode=request';return;}authContinuation=after;showDetail(`<form class="account-profile-form" id="account-login-form"><p class="account-eyebrow">YOUR REPO COMPANY ACCOUNT</p><h2 id="account-detail-title">${create?'Create your account.':'Welcome back.'}</h2><label>Username<input name="username" required minlength="3" maxlength="16" pattern="(?:[A-Za-z0-9_]|-){3,16}" autocomplete="username"></label><label>Password<input name="password" type="password" required minlength="8" autocomplete="${create?'new-password':'current-password'}"></label><p class="account-detail-note">${create?'Use 3–16 letters, numbers, _ or -.':'Use your existing Repo Company username and password.'}</p><p role="status" id="auth-feedback"></p><button type="submit" class="account-primary">${create?'Create account':'Sign in'}</button></form>`);detail.querySelector('form').onsubmit=async e=>{e.preventDefault();if(detailBusy)return;detailBusy=true;const b=e.currentTarget.querySelector('[type="submit"]');b.disabled=true;detail.querySelector('#auth-feedback').textContent='Connecting…';const data=new FormData(e.currentTarget);try{await service.signIn(String(data.get('username')).trim(),String(data.get('password')),create);detailBusy=false;detail.close();const next=authContinuation;authContinuation=null;next?.();}catch(error){detail.querySelector('#auth-feedback').textContent=error.message;}finally{detailBusy=false;b.disabled=false;}};}
 function editProfile(){if(!state.social){showMessage('Profile unavailable','Reload your account to try again.');return;}showDetail(`<form class="account-profile-form" id="account-profile-form"><p class="account-eyebrow">YOUR PROFILE</p><h2 id="account-detail-title">Edit profile</h2><label>Display name<input name="name" maxlength="24" value="${esc(name())}" required></label><label>Profile line<textarea name="bio" maxlength="100">${esc(state.social.profile.bio)}</textarea></label><p class="account-detail-note">Your login username stays ${esc(username())}.</p><p role="status" id="profile-feedback"></p><button class="account-primary">Save profile</button></form>`);const pictureEditor=window.repoProfilePhotos?.editor(detail.querySelector('form'),{...state.social.profile,username:username(),display:name()},detail.querySelector('#profile-feedback'));detail.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);detailBusy=true;try{await pictureEditor?.save();await service.setProfile({displayName:String(f.get('name')),bio:String(f.get('bio')),invisible:!!state.social.profile.invisible});detailBusy=false;detail.close();}catch(error){detail.querySelector('#profile-feedback').textContent=error.message;}finally{detailBusy=false;}};}
 function showMessage(title,text){showDetail(`<div class="account-achievement-detail"><h2 id="account-detail-title">${esc(title)}</h2><p>${esc(text)}</p></div>`);}
 async function friendAction(action,player){await service.api('friends',{action,username:player});await service.refreshSocial();}
 function addFriend(){showDetail(`<form class="account-profile-form" id="friend-search"><p class="account-eyebrow">ADD A FRIEND</p><h2 id="account-detail-title">Add friend</h2><label>Exact username<input name="username" required minlength="3" maxlength="16" pattern="(?:[A-Za-z0-9_]|-){3,16}" autocomplete="off" placeholder="Player username"></label><button class="account-primary">Find player</button><div id="friend-results" role="status"></div></form>`);detail.querySelector('form').onsubmit=async e=>{e.preventDefault();const result=detail.querySelector('#friend-results');result.textContent='Searching…';try{const value=String(new FormData(e.currentTarget).get('username')).trim();const data=await service.api('search?username='+encodeURIComponent(value));result.innerHTML=data.players.length?data.players.map(p=>`<p><button type="button" data-search-profile="${esc(p.username)}">${esc(p.username)} →</button></p>${button(`type="button" data-send-request="${esc(p.username)}"`,'Send friend request')}`).join(''):'No player found with that username.';result.querySelector('[data-search-profile]')?.addEventListener('click',e=>friendProfile(e.currentTarget.dataset.searchProfile));result.querySelector('[data-send-request]')?.addEventListener('click',async e=>{e.currentTarget.disabled=true;try{await friendAction('request',e.currentTarget.dataset.sendRequest);result.textContent='Friend request sent.';}catch(error){result.textContent=error.message;}});}catch(error){result.textContent=error.message;}};}
 function confirmFriend(action,player){showDetail(`<div class="account-achievement-detail"><h2 id="account-detail-title">${action==='block'?'Block':'Remove'} ${esc(player)}?</h2><p>${action==='block'?'This removes the friendship and prevents further friend requests between you.':'They will be removed from your Friends list.'}</p><p id="friend-action-feedback" role="status"></p><button class="account-primary" id="confirm-friend-action">${action==='block'?'Block player':'Remove friend'}</button></div>`);detail.querySelector('#confirm-friend-action').onclick=async e=>{e.currentTarget.disabled=true;try{await friendAction(action,player);detail.close();}catch(error){detail.querySelector('#friend-action-feedback').textContent=error.message;e.target.disabled=false;}};}
 dialog.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{
  if(b.matches('.account-back,.account-return'))return close();if(b.dataset.tab)return render(b.dataset.tab,{focus:b.hasAttribute('role')});
  if(b.hasAttribute('data-login'))return login();if(b.hasAttribute('data-register'))return login(null,true);
  if(b.hasAttribute('data-refresh'))return service.refresh();if(b.hasAttribute('data-edit-avatar'))return await window.repoAvatarStudio.open();if(b.hasAttribute('data-edit-profile'))return editProfile();
  if(b.hasAttribute('data-signout')){b.disabled=true;return await service.signOut();}
  if(b.hasAttribute('data-add-friend'))return addFriend();
  if(b.dataset.filter){filter=b.dataset.filter;return render();}
  if(b.dataset.friendAction){b.disabled=true;return await friendAction(b.dataset.friendAction,b.dataset.player);}
  if(b.dataset.friendProfile)return friendProfile(b.dataset.friendProfile,b.dataset.fromLibrary==='true');
  if(b.hasAttribute('data-retry-profile')){b.disabled=true;return loadPlayer();}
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
 addEventListener('repo-account-state',()=>{if(profileUser!==state.user?.id){trail.length=0;returning=null;viewedPlayer=null;profileRequest++;profileUser=state.user?.id;}if(dialog.open){if(shouldRefreshPlayer())render(current,{route:false});if(viewedName)loadPlayer();}});
 function openAchievements(game=''){
  const returnHash=dialog.open?origin:routeOrigin();
  const target=['moratales','manager','morogue','comp-run'].includes(game)?game:'';
  if(detail.open)detail.close();
  history.pushState({scene:'account',returnHash},'',routeURL('account/achievements'+(target?'/'+target:'')));
  open({tab:'achievements',game:target,route:false,origin:returnHash});content.scrollTop=0;content.focus({preventScroll:true});
 }
 document.addEventListener('click',event=>{const button=event.target.closest('[data-open-achievements]');if(button)openAchievements(button.dataset.openAchievements);});
 // 0.1.40 binds Play Craftydd to a specific button in the Settings controls.
 // Keep the original element and its native account and trusted-click checks.
 // Newer clients advertise catalogue support and use the standard Play button.
 const launcher=document.documentElement;
 const actions=root.querySelector('.game-details .actions');
 let active=false;
 const watchControls=new MutationObserver(placeNativePlay);
 function placeNativePlay(){
  if(!active||dialog.open)return;
  const section=document.getElementById('launcher-update-settings');
  const button=section?.querySelector('#launcher-client-controls > #launcher-play-craftydd');
  if(!button)return;
  button.classList.add('play');
  if(section.parentElement!==actions)actions.prepend(section);
 }
 function releaseControls(){
  if(!active)return;
  active=false;watchControls.disconnect();
  const section=actions.querySelector('#launcher-update-settings');
  if(section){
   section.querySelector('#launcher-play-craftydd')?.classList.remove('play');
   (content.querySelector('.account-settings-layout>div')||content).append(section);
  }
 }
 function syncCase(){
  if(launcher.dataset.repoLauncher!=='true'||launcher.dataset.repoCraftyddNative==='true'||
     dialog.open||root.classList.contains('home-mode')||root.dataset.openGame!=='craftydd'){
   releaseControls();return;
  }
  if(active)return;
  active=true;
  if(dialog.dataset.accountTab!=='settings')render('settings',{route:false,background:true});
  watchControls.observe(content,{childList:true,subtree:true});
  watchControls.observe(actions,{childList:true,subtree:true});
  placeNativePlay();
 }
 root.addEventListener('account-opening',releaseControls);
 root.addEventListener('scene-change',syncCase);
 root.addEventListener('game-change',syncCase);
 dialog.addEventListener('close',syncCase);
 new MutationObserver(syncCase).observe(launcher,{attributes:true,attributeFilter:['data-repo-launcher','data-repo-craftydd-native']});
 window.accountMenu=Object.freeze({open,close,login,openAchievements});
})();
