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
