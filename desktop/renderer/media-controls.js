(() => {
 'use strict';const bridge=window.repoLauncher;if(!bridge)return;
 const dock=document.createElement('nav');dock.className='companion-toolbar';dock.setAttribute('aria-label','Launcher navigation and media controls');dock.hidden=true;document.querySelector('.window-controls').before(dock);
 const icons={pause:'<path d="M7 5v14M17 5v14"/>',play:'<path d="m8 5 11 7-11 7V5Z"/>',sound:'<path d="m11 4-6 5H2v6h3l6 5V4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',headphones:'<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 12h4v9H5a2 2 0 0 1-2-2v-7Zm18 0h-4v9h2a2 2 0 0 0 2-2v-7Z"/>',leave:'<path d="M3 15c4-6 14-6 18 0l-2 4-5-2v-3h-4v3l-5 2-2-4Z"/>'};
 function icon(b,name){
  if(b.dataset.icon===name)return;
  b.dataset.icon=name;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
 }
 function label(b,text){if(b.title!==text){b.title=text;b.setAttribute('aria-label',text);}}
 function report(error){const n=document.querySelector('#shell-notice');n.hidden=false;n.textContent=String(error?.message||'Audio controls are temporarily unavailable.');}
 function button(text,action,glyph){const b=document.createElement('button');b.className='toolbar-button icon-button';b.type='button';label(b,text);if(glyph)icon(b,glyph);b.onclick=()=>Promise.resolve(action()).catch(report);dock.append(b);return b;}
 icons.collection='<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><path d="m17 5 3-1 3 15-3 1Z"/>';
 icons.profile='<circle cx="12" cy="7" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3H3Z"/>';
 const collection=button('Open collection',()=>bridge.navigate('home'),'collection');
 const profile=button('Open profile',()=>bridge.navigate('account'),'profile');
 const ai=button('Open Wibsworth',()=>bridge.openWibsworth());ai.innerHTML='<img src="assets/wibsworth-icon.svg" alt="">';
 const rp=button('Open Reparty',()=>bridge.openReparty());rp.innerHTML='<img src="assets/reparty-tv.svg" alt="">';
 icons.next='<path d="m5 5 11 7-11 7V5ZM19 5v14"/>';icons.exit='<path d="M9 4H4v16h5M9 12h12m-5-5 5 5-5 5"/>';
 const play=button('Pause Reparty for me',()=>bridge.mediaControl('reparty-pause'),'pause'),next=button('Skip track for everyone',()=>bridge.mediaControl('reparty-next'),'next'),mute=button('Mute Reparty',()=>bridge.mediaControl('reparty-mute'),'sound');
 const volume=document.createElement('input');volume.type='range';volume.min=0;volume.max=100;volume.value=70;volume.setAttribute('aria-label','Reparty volume');volume.title='Reparty volume';volume.oninput=()=>bridge.mediaControl('reparty-volume',Number(volume.value)).catch(report);dock.append(volume);
 const leaveRoom=button('Leave Reparty room',()=>bridge.mediaControl('reparty-leave'),'exit');
 const divider=document.createElement('span');divider.className='toolbar-divider';dock.append(divider);
 const wibs=button('Open Wibs',()=>bridge.openMessages());wibs.innerHTML='<img src="assets/wibs-icon.svg" alt="">';const unread=document.createElement('span');unread.className='companion-unread';unread.setAttribute('aria-hidden','true');unread.hidden=true;wibs.append(unread);
 const mic=button('Mute microphone',()=>bridge.mediaControl('wibs-mute'),'mic'),deafen=button('Deafen Wibs',()=>bridge.mediaControl('wibs-deafen'),'headphones'),leave=button('Leave Wibs call',()=>bridge.mediaControl('wibs-leave'),'leave');
 dock.replaceChildren(collection,ai,wibs,mic,deafen,leave,divider,rp,play,next,mute,volume,leaveRoom,profile);
 let lastControls;
 function render(s){
  const hidden=s.account?.status!=='online'||s.requiredUpdate?.locked===true||!s.portalReady;
  if(dock.hidden!==hidden)dock.hidden=hidden;
  if(hidden){lastControls=null;return;}
  const p=s.media?.reparty||{},v=s.media?.voice||{},count=s.social?.unread||0;
  // Playback timestamps and download updates do not affect these controls.
  const gameBusy=!!(s.activeGame?.loading||s.activeGame?.closing);
  const controls=[gameBusy,count,p.canControl,p.active,p.connected,p.paused,p.title,p.muted,p.canVolume,p.volume,
    v.active,v.canMute,v.canDeafen,v.muted,v.deafened];
  if(lastControls && controls.every((value,i)=>lastControls[i]===value))return;
  lastControls=controls;
  collection.disabled=profile.disabled=gameBusy;
  unread.hidden=!count;
  unread.textContent=count>99?'99+':String(count||'');
  label(wibs,count?'Wibs · '+count+' unread':'Open Wibs');
  play.disabled=!p.canControl;
  play.hidden=next.hidden=mute.hidden=volume.hidden=leaveRoom.hidden=!p.active;
  next.disabled=!p.connected||!p.canControl;
  icon(play,p.paused?'play':'pause');
  label(play,p.paused?'Resume Reparty for me':'Pause Reparty for me');
  label(rp,p.title?'Reparty · '+p.title:'Open Reparty');
  rp.classList.toggle('is-active',!!p.active);
  mute.disabled=!p.active;
  mute.setAttribute('aria-pressed',String(!!p.muted));
  label(mute,p.muted?'Unmute Reparty':'Mute Reparty');
  volume.disabled=!p.canVolume;
  volume.title=p.canVolume?'Reparty volume':'Use the volume in the Suno player';
  if(document.activeElement!==volume)volume.value=p.volume??70;
  wibs.classList.toggle('is-active',!!v.active);
  mic.hidden=deafen.hidden=leave.hidden=!v.active;
  mic.disabled=!v.canMute;
  deafen.disabled=!v.canDeafen;
  mic.setAttribute('aria-pressed',String(!!v.muted));
  deafen.setAttribute('aria-pressed',String(!!v.deafened));
  label(mic,v.muted?'Unmute microphone':'Mute microphone');
  label(deafen,v.deafened?'Undeafen Wibs':'Deafen Wibs');
 }
 volume.addEventListener('blur',()=>{lastControls=null;});
 let received=false;
 const stop=bridge.onState(state=>{received=true;render(state);});
 bridge.getState().then(state=>{if(!received)render(state);}).catch(error=>{if(!received)report(error);});
 addEventListener('pagehide',stop,{once:true});
})();
