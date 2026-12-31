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
     ${friends.map(f=>friendItem(f,true)).join('')}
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
