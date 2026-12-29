// The room module owns playback, account, queue mutations and chat. This layer
// arranges its existing controls without moving or replacing provider frames.
(() => {
 'use strict';
 const $=id=>document.getElementById(id), root=document.documentElement;
 const bar=document.querySelector('.ws-room-bar'), tv=$('television'), controls=tv.querySelector('.playback-controls');
 const playlist=$('playlistPanel'), queue=$('queue'), chat=$('chatPanel'), wide=matchMedia('(min-width:915px)');
 const on=(node,event,fn)=>node.addEventListener(event,fn);
 const watch=(node,opts,fn)=>new MutationObserver(fn).observe(node,opts);
 const attr=(node,keys,fn)=>watch(node,{attributes:true,attributeFilter:keys},fn);
 const icons={
  back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M5 19 19 5', chat:'M21 11a9 8.6 0 0 1-12.3 8L3 21l1.7-5A9 8.5 0 1 1 21 11Z M8 11h.2m3.4 0h.2m3.4 0h.2',
  playlist:'M3 5h18M3 11h10M3 17h8M16 12v9l6-4.5z', next:'m9 5 7 7-7 7',
  send:'M12 20V4m-7 7 7-7 7 7',
  link:'M10 13.5a4.5 4.5 0 0 0 6.5 0l3.3-3.3a4.5 4.5 0 0 0-6.4-6.4l-1.9 1.9m2.5 4.8a4.5 4.5 0 0 0-6.5 0l-3.3 3.3a4.5 4.5 0 0 0 6.4 6.4l1.9-1.9',
  check:'m4 12 5 5L20 6',
  less:'M3 9a9 9 0 1 1 .7 8M3 4v5h5',plus:'M21 9a9 9 0 1 0-.7 8M21 4v5h-5',
  share:'M12 3v12m-5-7 5-5 5 5M4 13v7h16v-7',sync:'M20 11a8 8 0 0 0-14-4L3 10m0-5v5h5M4 13a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
  people:'M3 20v-2a6 6 0 0 1 12 0v2M9 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6M16 5a3 3 0 0 1 0 5m1 3q4 1 4 6'
 };
 function icon(name){
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/>'+
   (['plus','less'].includes(name)?'<text x="12" y="15.25" text-anchor="middle" stroke="none" fill="currentColor" font-family="Arial" font-weight="bold" font-size="8.5">10</text>':'')+'</svg>';
 }
 function button(id,name,label,action){
  const b=document.createElement('button'); b.type='button';b.id=id;b.title=label;b.setAttribute('aria-label',label);
  if(name)b.innerHTML=icon(name);
  b.onclick=action;return b;
 }
 function copy(el,text){if(el.textContent!==text)el.textContent=text}
 const fmt=value=>{
  const s=Math.floor(value),pad=n=>String(n).padStart(2,'0');
  return (s>=3600?Math.floor(s/3600)+':'+pad(Math.floor(s/60)%60):Math.floor(s/60))+':'+pad(s%60);
 };

 // In a browser or an older launcher, keep just the two navigation actions in
 // the fading player controls. New launchers already put them in the title bar.
 const shell=window.frameElement?.closest('#repo-reparty');
 if(shell && shell.ownerDocument.documentElement.dataset.repoTitlebarNavigation!=='true'){
  const nav=document.createElement('nav');
  nav.id='studioNav';nav.setAttribute('aria-label','Repo Company');
  for(const [kind,label] of [['collection','Home · Collection'],['account','Profile']]){
   const target=shell.querySelector('.repo-section-nav [data-nav="'+kind+'"]');
   const glyph=target?.querySelector('svg');
   if(!glyph)continue;
   const control=button('studioNav-'+kind,null,label,()=>target.click());
   control.append(glyph.cloneNode(true));nav.append(control);
  }
  if(nav.childElementCount)bar.append(nav);
 }

 // Workspace moves the live participant list into the dialog and restores
 // it on close. Keep the header's three portraits in place while it's open.
 const roster=$('participants'),people=$('rosterDialog'),list=$('rosterList');
 const faces=document.createElement('span');
 faces.id='watcherFaces';faces.setAttribute('aria-hidden','true');
 const faceUpdates=new MutationObserver(keepFaces);
 function keepFaces(){
  faceUpdates.disconnect();
  faces.replaceChildren();
  for(const portrait of roster.querySelectorAll('.person:nth-child(-n+3) .portrait-level-effect')){
   // A join can rebuild the roster before the avatar renderer has painted.
   faceUpdates.observe(portrait.querySelector('.avatar'),{
    subtree:true,childList:true,attributes:true,attributeFilter:['data-avatar-ready']
   });
   const face=portrait.cloneNode(true);
   // Canvas bitmaps aren't included by cloneNode.
   const canvas=face.querySelector('canvas');
   if(canvas?.dataset.avatarReady)canvas.getContext('2d').drawImage(portrait.querySelector('canvas'),0,0);
   faces.append(face);
  }
 }
 const watchers=button('studioWatchers','people','People in this room',showPeople);
 watchers.setAttribute('aria-haspopup','dialog');
 watchers.setAttribute('aria-controls','rosterDialog');
 watchers.setAttribute('aria-expanded','false');
 watchers.insertAdjacentHTML('beforeend','<span></span>');
 $('roomRoster').append(watchers);
 people.setAttribute('closedby','any');
 list.setAttribute('role','region');
 list.setAttribute('aria-labelledby','rosterHeading');
 let closing=false;
 function placePeople(){
  if(!people.open)return;
  const box=watchers.getBoundingClientRect();
  if(!box.width||!box.height||getComputedStyle(watchers).visibility==='hidden'){
   people.close();return;
  }
  people.style.setProperty('--people-top',Math.round(box.bottom+6)+'px');
  people.style.setProperty('--people-right',Math.round(innerWidth-box.right)+'px');
  list.tabIndex=list.scrollHeight>list.clientHeight ? 0 : -1;
 }
 const peopleSize=new ResizeObserver(placePeople);
 function showPeople(){
  if(people.open)return;
  keepFaces();
  $('morePeople').click();
  watchers.before(faces);
  watchers.setAttribute('aria-expanded','true');
  list.scrollTop=0;
  placePeople();
  for(const el of [bar,watchers,list,roster])peopleSize.observe(el);
 }
 function hidePeople(){
  if(closing||!people.open)return;
  closing=true;
  people.classList.add('people-closing');
  const fade=people.getAnimations().find(a=>a.transitionProperty==='opacity');
  if(fade)fade.finished.catch(()=>{}).then(()=>{if(closing)people.close()});
  else people.close();
 }
 on(people,'cancel',e=>{e.preventDefault();hidePeople()});
 // Also dismiss on outside clicks in browsers without closedby support.
 people.addEventListener('click',e=>{
  const r=people.getBoundingClientRect();
  const outside=e.target===people&&(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom);
  if(!outside)return;
  e.preventDefault();e.stopPropagation();hidePeople();
 },true);
 on(people,'close',()=>{
  peopleSize.disconnect();faceUpdates.disconnect();
  faces.remove();faces.replaceChildren();
  closing=false;people.classList.remove('people-closing');
  watchers.setAttribute('aria-expanded','false');
  if(!watchers.disabled)watchers.focus({preventScroll:true});
  wake();
 });
 on(window,'resize',placePeople);
 attr(root,['data-repo-portal-visible'],()=>{if(people.open&&root.dataset.repoPortalVisible==='false')people.close()});
 function refreshPeople(){
  const count=roster.childElementCount;
  if(people.open){
   if(count)keepFaces();else people.close();
  }
  watchers.disabled=!count;watchers.setAttribute('aria-label',count+' watching. Show people in this room');
  copy(watchers.lastElementChild,count+' watching');
 }
 watch(roster,{childList:true},refreshPeople);refreshPeople();

 $('workspaceInvite').innerHTML=icon('share')+'<span>Invite</span>';
 $('workspaceInvite').setAttribute('aria-label','Invite friends');
 $('chatTab').firstChild.remove();
 $('chatTab').insertAdjacentHTML('afterbegin',icon('chat')+'<span>Chat</span>');
 $('chatTab').setAttribute('aria-label','Room chat');
 $('closeChat').innerHTML=icon('close');
 const playlistLabel=$('playlistHeading');
 playlistLabel.setAttribute('aria-label',playlistLabel.textContent);
 playlistLabel.innerHTML=icon('playlist')+'Playlist';
 $('chatHeading').insertAdjacentHTML('afterbegin',icon('chat'));
 const send=$('sendMessage');
 send.setAttribute('aria-label','Send message');send.title='Send message (Enter)';
 send.innerHTML=icon('send');

 // Keep the latest message above the phone keyboard without pulling readers
 // away from older messages when the viewport or composer changes height.
 const messages=$('messages');
 let atEnd=true;
 on(messages,'scroll',()=>{
  if(!chat.hidden)atEnd=messages.scrollHeight-messages.scrollTop-messages.clientHeight<24;
 });
 new ResizeObserver(()=>{
  if(atEnd&&!chat.hidden)messages.scrollTop=messages.scrollHeight;
 }).observe(messages);
 const open=button('studioPlaylist','playlist','Room playlist (P)',()=>showQueue(playlist.hidden));
 open.insertAdjacentHTML('beforeend','<span>Playlist</span>');open.setAttribute('aria-controls','playlistPanel');
 $('theatreToggle').before(open);
 const close=button('studioClose','close','Close playlist',()=>showQueue(false,true));
 const swap=button('studioChat','chat','Open chat',()=>$('chatTab').click());
 const backToQueue=button('studioFromChat','playlist','Open playlist',()=>showQueue(true));
 $('closeChat').before(backToQueue);
 const heading=playlist.querySelector('header');
 heading.append(swap,close);
 const foot=document.createElement('div');foot.id='studioFoot';
 $('resync').insertAdjacentHTML('afterbegin',icon('sync'));
 $('resync').setAttribute('aria-label','Catch up with the room');
 const add=$('focusAdd'),url=$('videoUrl'),linkForm=$('addVideo');
 add.innerHTML=icon('link')+'Add link';
 url.placeholder='Paste a link';
 url.inputMode='url';url.spellcheck=false;url.autocapitalize='off';
 url.setAttribute('aria-label','YouTube, Suno or VDO.Ninja link');
 for(const [id,name,label] of [['addButton','check','Add to playlist'],['cancelAdd','close','Cancel']]){
  const control=$(id);
  control.innerHTML=icon(name);control.title=label;control.setAttribute('aria-label',label);
 }
 linkForm.prepend($('cancelAdd'));
 foot.append(add,$('resync'),$('shuffleMode'),$('repeatMode'));
 playlist.append(foot,linkForm);
 const shade=document.createElement('div');shade.id='studioShade';bar.after(shade);
 shade.onclick=()=>playlist.hidden?$('closeChat').click():showQueue(false,true);
 function panels(){
  const which=!playlist.hidden?'playlist':!chat.hidden?'chat':'';
  root.dataset.studioPanel=which;
  open.setAttribute('aria-expanded',String(!playlist.hidden));
  const cover=!!which&&!wide.matches;
  shade.hidden=!cover;bar.inert=cover;tv.inert=cover;
  wake();
 }
 function showQueue(show,focus=false){
  if(show&&!chat.hidden)$('closeChat').click();
  playlist.hidden=!show;
  if(show){
   queue.hidden=false;
   if(root.classList.contains('theatre'))$('theatreToggle').click();
  }
  panels();
  if(show){
   queue.querySelector('.is-playing')?.scrollIntoView({block:'nearest'});
   if(!wide.matches)close.focus({preventScroll:true});
  }else if(focus)open.focus({preventScroll:true});
 }
 attr(chat,['hidden'],()=>{if(!chat.hidden)playlist.hidden=true;panels()});
 for(const id of ['searchToggle','focusAdd'])$(id).addEventListener('click',()=>{
  if(playlist.hidden)showQueue(true);
 },true);
 // Workspace can restore a previously collapsed bottom shelf. This layout
 // scrolls vertically instead, so such a preference must not hide the list.
 attr(queue,['hidden'],()=>{if(queue.hidden)queue.hidden=false});
 on(wide,'change',panels);
 on(queue,'click',e=>{if(!wide.matches&&e.target.closest('.queue-title'))showQueue(false,true)});
 attr($('theatreToggle'),['aria-pressed'],()=>{
  if(root.classList.contains('theatre')){if(!chat.hidden)$('closeChat').click();showQueue(false)}
 });
 const keys=$('shortcutsDialog').querySelector('dl');
 keys.insertAdjacentHTML('beforeend','<dt><kbd>P</kbd></dt><dd>Open or close the playlist</dd>');
 // Handle the drawer before Escape is sent to the launcher as a settings request.
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&root.classList.contains('theatre')&&!root.classList.contains('video-fullscreen')){
   e.preventDefault();e.stopImmediatePropagation();$('theatreToggle').click();return;
  }
  if(e.key==='Escape'&&!root.classList.contains('video-fullscreen')&&(!playlist.hidden||!chat.hidden)){
   e.preventDefault();e.stopImmediatePropagation();
   if(!chat.hidden)$('closeChat').click();
   else if($('videoMatches')&&!$('videoMatches').hidden)$('videoSearchBack').click();
   else if(!$('addVideo').hidden)$('cancelAdd').click();
   else if(!$('queueSearchBox').hidden)$('searchToggle').click();
   else showQueue(false,true);
   return;
  }
  if(e.target.closest?.('input,textarea,select,[contenteditable=true]')||root.classList.contains('video-fullscreen'))return;
  if(e.key.toLowerCase()==='p'){e.preventDefault();open.click()}
  if(e.key==='/'&&playlist.hidden)showQueue(true);
 },true);

 const seek=$('seek'),play=$('togglePlay');
 function skip(n){
  if(seek.disabled)return;
  seek.valueAsNumber=Math.max(0,Math.min(Number(seek.max)-.5,seek.valueAsNumber+n));
  seek.dispatchEvent(new Event('change'));progress();
 }
 const rewind=button('studioRewind','less','Back 10 seconds for everyone (J)',()=>skip(-10));
 const advance=button('studioForward','plus','Forward 10 seconds for everyone (L)',()=>skip(10));
 play.after(rewind,advance);
 $('volume').parentElement.after($('videoTime'));
 const feature=document.createElement('div');feature.id='studioFeature';feature.hidden=true;
 feature.innerHTML='<div id="studioHeading"><h1></h1><p></p></div>';
 const peek=button('studioPeek','','Play next',()=>$('nextVideo').click());
 peek.innerHTML='<img alt=""><span><small>Up next</small><b></b><em></em></span>'+icon('next');
 feature.append(peek);tv.append(feature);
 const title=$('studioHeading').querySelector('h1'),poster=peek.querySelector('img');
 poster.onerror=()=>{poster.hidden=true};
 const fallbackImage='../assets/reparty/reparty-tv.svg';
 function posterURL(id){
  if(/^[\w-]{11}$/.test(id))return 'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';
  if(/^suno:[\da-f-]{36}$/i.test(id))return 'https://cdn2.suno.ai/image_'+id.slice(5)+'.jpeg';
  return fallbackImage;
 }
 function badge(row,text){
  const cover=row?.querySelector('.track-cover');
  if(!cover||!text)return;
  let b=cover.querySelector('.studioDuration');
  if(!b){b=document.createElement('span');b.className='studioDuration';cover.append(b)}
  copy(b,text);
 }
 let nextId=null,signature='',media='';
 function item(row,track){
  if(track.duration>0)badge(row,fmt(track.duration));
  else if(track.video_id?.startsWith('vdo:'))badge(row,'Live');
  const status=row.querySelector('.track-status');
  row.dataset.studioStatus=status.textContent;
  if(nextId!=null&&track.id===nextId&&!row.classList.contains('is-playing')){row.classList.add('studio-next');copy(status,'Up next')}
 }
 function sync(room){
  const pb=room?.playback,settings=room?.settings;
  const tracks=(room?.playlists||[]).flatMap(list=>list.items);
  const pos=tracks.findIndex(t=>t.id===pb?.item_id),current=tracks[pos];
  let next=tracks.find(t=>t.id===settings?.next_id&&!t.unavailable);
  if(!next&&!settings?.shuffle&&current){
   next=tracks.slice(pos+1).find(t=>!t.unavailable);
   if(!next&&settings?.repeat)next=tracks.find(t=>!t.unavailable);
  }
  if(next===current)next=null;
  nextId=next?.id??null;
  for(const row of queue.children){
   const upcoming=nextId!=null&&row.dataset.id===String(nextId);
   row.classList.toggle('studio-next',upcoming);
   if(row.dataset.studioStatus)copy(row.querySelector('.track-status'),upcoming?'Up next':row.dataset.studioStatus);
  }
  const marker=JSON.stringify([pb?.video_id,current?.id,current?.video_id,current?.title,current?.added_by,pos,tracks.length,next?.id,next?.title,next?.video_id,next?.duration]);
  if(signature===marker)return;
  signature=marker;
  media=pb?.video_id||'';
  // The desktop drawer sits beside the player. Give its glass the colours
  // of the current cover without copying frames or blurring the picture.
  const scene=posterURL(media);
  for(const panel of [playlist,chat])panel.style.setProperty('--scene',scene===fallbackImage?'none':'url("'+scene+'")');
  const externalPlayer=media.startsWith('vdo:')||media.startsWith('suno:');
  root.classList.toggle('studio-provider',externalPlayer);
  feature.hidden=!current||externalPlayer;
  if(!feature.hidden){
   copy(title,current.title);
   title.classList.toggle('long',current.title.length>29);
   copy(title.nextElementSibling,[current.added_by?'Added by '+current.added_by:'',String(pos+1).padStart(2,'0')+' / '+String(tracks.length).padStart(2,'0')].filter(Boolean).join('   ·   '));
   peek.hidden=!next;
   if(next){
    poster.hidden=false;poster.src=posterURL(next.video_id);
    copy(peek.querySelector('b'),next.title);copy(peek.querySelector('em'),next.duration>0?fmt(next.duration):'');
    peek.setAttribute('aria-label','Play '+next.title+' next');
   }
  }
  wake();
 }
 window.repoStudio=Object.freeze({sync,item});
 function progress(){
  const pct=el=>el.style.setProperty('--studio-pct',(100*el.valueAsNumber/(+el.max||1))+'%');
  pct(seek);pct($('volume'));
  rewind.disabled=advance.disabled=seek.disabled;
  const duration=$('videoTime').textContent.split(' / ')[1];
  if(media&&!root.classList.contains('studio-provider')&&duration&&duration!=='0:00')badge(queue.querySelector('.is-playing'),duration);
 }
 for(const el of [seek,$('volume')])on(el,'input',progress);
 attr(seek,['disabled','max'],progress);
 watch($('videoTime'),{childList:true},progress);
 let timer,deadline=0;
 function sleep(){
  timer=0;
  const delay=deadline-performance.now();
  if(delay>10){timer=setTimeout(sleep,delay);return}
  if(!play.disabled&&play.dataset.playing==='true'&&$('enablePlayback').hidden&&$('emptyScreen').hidden&&
    !root.dataset.studioPanel&&$('studioQualityOptions')?.hidden!==false&&$('studioRetry')?.hidden!==false&&
    !document.querySelector('dialog[open]')&&!controls.matches(':hover')&&!bar.matches(':hover')&&
    !document.activeElement?.matches('button:focus-visible,input:focus-visible')) root.classList.add('studio-idle');
 }
 function wake(){
  if(root.classList.contains('studio-idle'))root.classList.remove('studio-idle');
  deadline=performance.now()+2800;
  if(!timer&&play.dataset.playing==='true')timer=setTimeout(sleep,2800);
 }
 on(document,'pointermove',wake);on(document,'pointerdown',wake);on(document,'keydown',wake);on(document,'focusin',wake);
 // Pointer motion inside a cross-origin video never reaches this document.
 // Restart the idle timer on entry, including when leaving a hovered button.
 on($('screen'),'pointerenter',wake);
 on(controls,'pointerleave',wake);on(bar,'pointerleave',wake);
 attr(play,['data-playing','disabled'],wake);
 attr($('enablePlayback'),['hidden'],wake);
 attr($('emptyScreen'),['hidden'],wake);
 on(document,'visibilitychange',wake);
 attr(root,['data-repo-portal-visible'],wake);
 root.classList.add('studio');playlist.hidden=true;queue.hidden=false;progress();panels();
})();
