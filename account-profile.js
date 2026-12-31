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
 function catalog(games){return [...games,...(window.demoLibrary?.games||[])];}
 const demoBannerTitles={runners:['Repo','Runners'],broomflight:['Velmora','Broomflight'],dragonbound:['Dragonbound'],diver:['Repo','Diver'],goblin:['Goblin','Bomb Party'],rooftops:['Repo','Rooftops'],seas:['High','Seas']};
 function artwork(game){
  const motion=window.repoGameBanners?.artwork(game.id);if(motion)return motion;
  if(game.id==='craftydd')return '<span class="profile-game-banner banner-craftydd" aria-hidden="true"><img class="profile-banner-art" src="original-case-assets/craftydd/prospect.webp" alt="" loading="lazy"><img class="profile-banner-logo" src="original-case-assets/craftydd/wordmark.png" alt=""></span>';
  if(game.id==='kure')return '<span class="profile-game-banner" aria-hidden="true"><img class="profile-banner-art" src="original-case-assets/kure/mill.webp" alt="" loading="lazy"><img class="profile-banner-logo" src="original-case-assets/kure/wordmark.png" alt=""></span>';
  if(game.id==='comp-run')return '<span class="profile-game-banner banner-comp-run" aria-hidden="true"><img class="profile-banner-art" src="original-case-assets/comp-run/hero-art.webp" alt="" loading="lazy"><img class="profile-banner-logo" src="original-case-assets/comp-run/comp-run-logo.png" alt=""></span>';
  if(['moratales','manager','morogue'].includes(game.id)){
   const logo=game.id==='manager'?'<svg class="profile-banner-logo" viewBox="57 178 2073 432"><image width="2167" height="725" href="original-case-assets/manager-logo-clean.png"/></svg>':`<img class="profile-banner-logo" src="original-case-assets/${game.id}-logo.png" alt="">`;
   return `<span class="profile-game-banner banner-${game.id}" aria-hidden="true"><img class="profile-banner-art" src="account-assets/${game.id}-activity-banner-v1.png" alt="" loading="lazy">${logo}</span>`;
  }
  if(game.id==='sports'||demoBannerTitles[game.id]){
   const title=game.id==='sports'?'<img class="profile-banner-logo" src="assets/repo-sports-logo.png" alt="">':`<span class="profile-banner-title">${demoBannerTitles[game.id].map(line=>`<span>${esc(line)}</span>`).join('')}</span>`;
   return `<span class="profile-game-banner banner-${game.id}" aria-hidden="true"><img class="profile-banner-art" src="account-assets/${game.id}-activity-banner-v1.webp" alt="" width="1200" height="400" loading="lazy" decoding="async">${title}</span>`;
  }
  return `<span class="profile-demo-art" aria-hidden="true"><i></i><b>${esc(game.name)}</b></span>`;
 }
 function achievementLine(game,own=true){if(game.achievements===false)return '';const s=own?window.repoAchievementState?.summary(game.id):null;return '<div class="profile-achievement-line"><span>Achievement progress</span><button class="profile-achievement-link" data-open-achievements="'+game.id+'">'+(s?.loaded?s.unlocked+' / '+s.total+' unlocked':'View the achievement collection')+'</button><div aria-hidden="true"><i style="display:block;height:100%;background:#c6a75f;width:'+(s?.total?100*s.unlocked/s.total:0)+'%"></i></div></div>';}
 function friendItem(friend,royal=false){
  return `<button class="profile-friend" data-friend-profile="${esc(friend.username)}"><span class="profile-initials">${esc(initials(friend.display_name||friend.username))}${window.repoAvatar?.markup(friend.avatar,friend.display_name||friend.username)||''}${window.repoFrames?.markup(friend.frame_id)||''}${window.repoProfilePhotos?.markup(friend.username,friend.photo_version)||''}<i class="${friend.online?'online':''}"></i></span><span><b>${esc(friend.display_name||friend.username)}</b><small>${friend.online?'Online':'Offline'}</small></span><span class="profile-friend-score">${royal===true?'<img src="account-assets/royal-wibs-small.svg" alt="" width="16" height="16">':''}${fmt(friend.repo_score)}<small>RepoScore</small></span></button>`;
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
  return `<section><div class="profile-section-title"><h3>Friends <span>${friends.length}</span></h3><button data-tab="friends">View all →</button></div>${friends.length?`<div class="profile-friends">${friends.slice(0,5).map(friend=>friendItem(friend,true)).join('')}</div>`:`<p class="profile-sidebar-note"></p><button class="account-soft-button" data-add-friend>+ Add friend</button>`}</section>`;
 }
 function profileBadge(profile,own=true){
  return `<div class="profile-score">
     <${own?'button':'div'} class="royal-badge" ${own?`data-tab="achievements" aria-label="View achievements, ${profile?fmt(profile.repo_score):'—'} RepoScore"`:''}>
      <svg class="royal-insignia" viewBox="-31 -4 162 108" aria-hidden="true">
       <use class="rw-orbit" href="account-assets/royal-wibs.svg#rw-orbit"/>
       <use class="rw-crown" href="account-assets/royal-wibs.svg#rw-crown"/>
       <use class="rw-ear-left" href="account-assets/royal-wibs.svg#rw-ear-left"/>
       <use class="rw-ear-right" href="account-assets/royal-wibs.svg#rw-ear-right"/>
       <use class="rw-face" href="account-assets/royal-wibs.svg#rw-face"/>
       <use class="rw-eyes" href="account-assets/royal-wibs.svg#rw-eyes"/>
      </svg>
      <strong>${profile?fmt(profile.repo_score):'—'}</strong><span>RepoScore</span>
     </${own?'button':'div'}>
    </div>`;
 }
 function render({state,games}){
  const profile=state.social?.profile,name=profile?.display_name||state.character?.username||'';
  const all=catalog(games),activity=(state.social?.activity||[]).filter(a=>all.some(g=>g.id===a.game)).sort((a,b)=>b.last_played-a.last_played),recent=activity.slice(0,3);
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
     <span class="profile-initials profile-avatar">${esc(initials(name))}${window.repoAvatar?.markup(profile?.avatar,name)||''}${window.repoFrames?.markup(profile?.frame_id)||''}${window.repoProfilePhotos?.markup(state.character?.username,profile?.photo_version)||''}</span>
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
    <aside class="profile-sidebar">${profileFriends(state)}<section class="profile-collection"><div class="profile-section-title"><h3>Your collection</h3></div><p>${fmt(state.cards.length)} cards <span>·</span> ${fmt(state.slabs.length)} graded slabs</p><button data-binder="binder">Card Binder <span>→</span></button><button data-binder="slabs">Slab Binder <span>→</span></button><button data-tab="inventory">Inventory <span>→</span></button></section></aside>
   </div>
  </div>`;
 }
 function achievements({state,games}){
  const total=(state.social?.activity||[]).reduce((sum,a)=>sum+Number(a.played_ms||0),0);
  return `<div class="profile-achievements"><div class="account-section-heading"><h2>Achievements</h2></div><div class="account-progress-summary"><div><span>RepoScore</span><strong>${state.social?fmt(state.social.profile.repo_score):'—'}</strong><small>Your permanent achievement total</small></div><div><span>Hours on record</span><strong>${hours(total)}</strong><small>Recorded while your games are open and visible</small></div></div><div class="profile-achievement-games">${games.filter(game=>game.achievements!==false).map(g=>`<article><button data-game="${g.id}">${artwork(g)}<span><b>${esc(g.name)}</b><small>View achievements</small></span><i>→</i></button>${achievementLine(g,false)}</article>`).join('')}</div><p class="profile-tracking-note">Earn permanent RepoScore as you play. Repoints are your separate Shop balance.</p></div>`;
 }
 function relationshipActions(player){
  const name=esc(player.username),action=(id,label)=>`<button class="account-soft-button" data-friend-action="${id}" data-player="${name}">${label}</button>`;
  if(player.relationship==='accepted')return `<span class="profile-connection">✓ Friends</span><button class="account-soft-button" data-message-player="${name}">Message</button><button class="account-soft-button" data-remove-friend="${name}">Remove friend</button>`;
  if(player.relationship==='outgoing')return `<span class="profile-connection">Request sent</span>${action('cancel','Cancel request')}`;
  if(player.relationship==='incoming')return action('accept','Accept request')+action('decline','Decline');
  return action('request','+ Add friend');
 }
 function player({player,games}){
  const back='<button class="profile-back-link" data-tab="friends">← Back to Friends</button>';
  if(!player)return back+'<p role="status" class="profile-loading">Loading player profile…</p>';
  if(player.error)return back+`<div class="profile-locked"><h2>Profile unavailable</h2><p>${esc(player.error)}</p><button class="account-soft-button" data-retry-profile>Try again</button></div>`;
  const actions=relationshipActions(player);
  if(player.locked)return back+`<section class="profile-locked"><span class="profile-lock-icon" aria-hidden="true">◇</span><p class="account-eyebrow">PRIVATE PROFILE</p><h2>@${esc(player.username)}</h2><p>This player shares their profile and game activity with accepted friends only.</p><div class="profile-player-actions">${actions}</div></section>`;
  const p=player.profile,name=p.display_name||player.username,all=catalog(games),activity=player.activity.filter(a=>all.some(g=>g.id===a.game)).sort((a,b)=>b.last_played-a.last_played),recent=activity.slice(0,3),friends=player.mutual_friends||[];
  const game=all.find(g=>g.id===p.current_game),presence=p.online?(game?'Playing '+game.name:'Online'):'Offline';
  return `${back}<div class="profile-page player-profile"><section class="profile-identity"><span class="profile-initials profile-avatar">${esc(initials(name))}${window.repoAvatar?.markup(p.avatar,name)||''}${window.repoFrames?.markup(p.frame_id)||''}${window.repoProfilePhotos?.markup(player.username,p.photo_version)||''}</span><div class="account-profile-copy"><p class="account-eyebrow">PLAYER PROFILE · @${esc(player.username)}</p><h2>${esc(name)}</h2><p class="account-bio">${esc(p.bio||'')}</p><span class="profile-presence ${p.online?'':'offline'}"><i></i>${esc(presence)}</span></div><div class="profile-score"><div><strong>${fmt(p.repo_score)}</strong> <span>RepoScore</span></div><p>Achievement score</p></div></section><div class="profile-columns"><section><div class="profile-section-title"><h3>Recent activity</h3><span>${hours(activity.reduce((n,a)=>n+Number(a.played_ms||0),0))} hours on record</span></div>${recent.length?recent.map(a=>{const g=all.find(g=>g.id===a.game);return `<article class="profile-recent-game"><button class="profile-game-link" data-game="${esc(g.id)}">${artwork(g)}<span><b>${esc(g.name)}</b><small>${esc(g.genre)}</small></span></button><div class="profile-playtime"><b>${hours(a.played_ms)} hrs on record</b><small>${lastPlayed(a.last_played)}</small></div>${achievementLine(g,false)}</article>`;}).join(''):'<div class="profile-empty-activity"><p>No game time recorded yet.</p></div>'}<p class="profile-tracking-note">Achievements award permanent RepoScore as you play.</p></section><aside class="profile-sidebar"><section><div class="profile-section-title"><h3>Your connection</h3></div><div class="profile-player-actions">${actions}</div><button class="profile-block-link" data-block-player="${esc(player.username)}">Block player</button></section><section class="profile-collection"><div class="profile-section-title"><h3>Mutual friends <span>${friends.length}</span></h3></div><div class="profile-friends">${friends.length?friends.slice(0,5).map(friendItem).join(''):'<p class="profile-sidebar-note">No mutual friends yet.</p>'}</div></section></aside></div></div>`;
 }
 function hub({state,games,filter}){
  const all=state.social?.friends||[],accepted=all.filter(f=>f.status==='accepted'),online=accepted.filter(f=>f.online),pending=all.filter(f=>f.status==='pending'),blocked=state.social?.blocks||[],incoming=pending.filter(f=>f.requester!==state.social?.username?.toLowerCase());
  const visible=filter==='requests'?pending:filter==='online'?online:accepted,cards=filter==='blocked'?blocked:visible,gameList=catalog(games);
  const feed=(state.social?.friend_activity||[]).filter(a=>accepted.some(f=>f.username===a.username)&&gameList.some(g=>g.id===a.game));
  return `<div class="friends-hub"><header class="hub-heading"><div><h2>Friends list</h2></div><button class="account-primary" data-add-friend>+ Add friend</button></header><div class="hub-summary"><span><i></i><strong>${online.length}</strong> online now</span><span><strong>${accepted.length}</strong> ${accepted.length===1?'friend':'friends'}</span><button data-filter="requests"><strong>${incoming.length}</strong> ${incoming.length===1?'invitation':'invitations'}</button></div><div class="hub-columns"><section class="hub-main"><div class="account-segments hub-filters">${[['all','All friends',accepted.length],['online','Online',online.length],['requests','Requests',pending.length],['blocked','Blocked',blocked.length]].map(([id,label,n])=>`<button data-filter="${id}" aria-pressed="${filter===id}">${label}<span>${n}</span></button>`).join('')}</div>${state.socialError?`<p role="status" class="account-live-status is-error">${esc(state.socialError)}</p>`:''}<div class="hub-cards">${cards.map(f=>{
   const name=f.display_name||f.username,g=gameList.find(g=>g.id===f.current_game),isPending=f.status==='pending',inbound=f.requester!==state.social?.username?.toLowerCase();
   const action=(id,label)=>`<button class="account-soft-button" data-friend-action="${id}" data-player="${esc(f.username)}">${label}</button>`;
   if(filter==='blocked')return `<article class="hub-friend-card"><h3>@${esc(f.username)}</h3><p>Blocked player</p>${action('unblock','Unblock')}</article>`;
   return `<article class="hub-friend-card ${f.online?'is-online':''}"><div class="hub-friend-top"><button class="profile-initials hub-avatar" data-friend-profile="${esc(f.username)}" aria-label="View ${esc(name)}’s profile">${esc(initials(name))}${window.repoAvatar?.markup(f.avatar,name)||''}${window.repoFrames?.markup(f.frame_id)||''}${window.repoProfilePhotos?.markup(f.username,f.photo_version)||''}<i class="${f.online?'online':''}"></i></button><div><button class="hub-friend-name" data-friend-profile="${esc(f.username)}">${esc(name)}</button><small>@${esc(f.username)}</small><p class="hub-presence">${f.locked?'Private profile':isPending?(inbound?'Wants to be your friend':'Request sent'):f.online?(g?'Playing '+esc(g.name):'Online'):'Offline'}</p></div></div>${f.online&&g?`<button class="hub-playing-art" data-game="${esc(g.id)}">${artwork(g)}</button>`:''}<div class="hub-card-bottom">${isPending?`<span>${inbound?action('accept','Accept')+action('decline','Decline'):action('cancel','Cancel request')}</span>`:`<span><b>${fmt(f.repo_score)}</b> RepoScore</span>`}${!isPending?`<button class="account-soft-button" data-message-player="${esc(f.username)}">Message</button>`:''}<button class="hub-profile-link" data-friend-profile="${esc(f.username)}">View profile →</button></div></article>`;
  }).join('')||`<div class="hub-empty"><h3>${filter==='online'?'No friends online':filter==='requests'?'No friend requests':filter==='blocked'?'No blocked players.':'No friends added'}</h3><p>${filter==='online'?'Friends will appear here when they’re online or playing.':filter==='requests'?'New friend requests will appear here.':filter==='blocked'?'You can manage blocked players here.':'Add someone by username to see their profile and what they’re playing.'}</p>${filter==='all'?'<button class="account-soft-button" data-add-friend>Find a friend →</button>':''}</div>`}</div></section><aside class="hub-sidebar"><div class="profile-section-title"><h3>Recently played</h3><span>From your friends</span></div>${feed.length?feed.map(a=>{const f=accepted.find(f=>f.username===a.username),g=gameList.find(g=>g.id===a.game);return `<article class="hub-activity"><button data-friend-profile="${esc(f.username)}"><span class="hub-activity-byline">${esc(f.display_name||f.username)} <small>${lastPlayed(a.last_played)}</small></span>${artwork(g)}<span class="hub-activity-game">${esc(g.name)} <small>${hours(a.played_ms)} hrs on record</small></span></button></article>`;}).join(''):'<div class="hub-feed-empty"><span aria-hidden="true">✦</span><p>No recent friend activity.</p></div>'}<div class="hub-own-profile"><p class="account-eyebrow">YOUR PROFILE</p><h3>${esc(state.social?.profile?.display_name||state.character?.username)}</h3><p>${state.social?.profile?.private_profile?'Your profile is shared with accepted friends.':'Your profile is visible to signed-in players.'}</p><button data-tab="profile">View your profile →</button><button data-tab="settings">Privacy settings →</button></div></aside></div></div>`;
 }
 window.repoProfile=Object.freeze({render,achievements,player,hub,profileFriends});
})();
