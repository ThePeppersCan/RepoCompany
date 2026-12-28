(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const empty = () => ({active:false,open:false,playing:false,paused:false,muted:false,volume:70,canControl:false,canVolume:true,connected:false,room:'',title:''});
  let playback=empty(),frame=null,ready=false,pendingRoom='',previousFocus=null,accountId=window.repoAccount?.state.user?.id||null,lastState='';
  const glyphs={download:'<path d="M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6"/>',account:'<circle cx="12" cy="7" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3H3Z"/>',settings:'<path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-.5 2 2.5h3l1-3 3-1 2-3-2-2 1-3-2-3-3 .5L12 3H9Z"/><circle cx="11.5" cy="11.5" r="3"/>'};
  function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
  function button(label,fn,icon){const b=element('button','repo-media-button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;if(icon==='reparty'||icon==='wibs'){b.classList.add('repo-icon-'+icon);const img=element('img');img.src=icon==='reparty'?'/assets/reparty/reparty-tv.svg':'/assets/wibs-icon.svg';img.alt='';b.append(img);}else if(glyphs[icon]){b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">'+glyphs[icon]+'</svg>';}else b.textContent=label;return b;}
  const panel=element('dialog');panel.id='repo-reparty';panel.setAttribute('aria-label','Reparty');
  const home=()=>window.repoCollection.open();
  const bar=element('header','repo-reparty-bar'),brand=button('Back to collection',home);brand.classList.add('rc-brand');brand.replaceChildren(element('span','publisher-mark'),element('span','publisher-wordmark'));
  const nav=window.repoSectionHeader.create('reparty');bar.classList.add('repo-section-bar');
  bar.append(brand,nav);panel.append(bar);document.body.append(panel);
  window.repoRepartyUI={send:(action,value)=>send(action,value)};
  function send(action,value){if(!ready||!frame)return;frame.contentWindow.postMessage({type:'repo-reparty-control',action,value},location.origin);}
  function ensureFrame(room){if(frame)return;frame=element('iframe');frame.title='Reparty player';frame.allow='autoplay; fullscreen';frame.src='/reparty/?embedded=1'+(room?'&room='+encodeURIComponent(room):'');(panel.querySelector('.repo-reparty-body')||panel).append(frame);frame.addEventListener('load',()=>window.repoWorkspace?.syncTheme());}
  function open(room){if(window.repoWorkspace?.transition('reparty',()=>open(room)))return;window.repoWorkspace?.select('reparty');const intro=window.repoRoutes?.shouldPlayIntro();window.repoRoutes?.enter('reparty');room=typeof room==='string'&&/^[a-f0-9]{12}$/.test(room)?room:'';const opening=!panel.open;if(opening){previousFocus=document.activeElement;panel.showModal();}const existed=!!frame;ensureFrame(room);if(existed&&room&&playback.roomId!==room){pendingRoom=room;if(ready){send('join',room);pendingRoom='';}}if(opening&&existed&&!room&&!playback.active&&ready)send('enter');publish();window.repoMessaging?.close();frame.focus();if(opening&&intro)window.repoRepartyIntro?.play(panel);}
  function close(){if(!panel.open)return;window.repoRoutes?.leave('reparty');window.repoRepartyIntro?.stop();panel.close();publish();previousFocus?.focus?.({preventScroll:true});}
  panel.addEventListener('cancel',event=>{event.preventDefault();if(panel.querySelector('.repo-reparty-opening'))close();else openSettings();});
  function state(){const v=window.repoVoice?.getState()||{};return {reparty:{...playback,open:panel.open},voice:{active:v.callActive===true,muted:v.muted===true,deafened:v.deafened===true,canMute:v.canMute===true,canDeafen:v.canDeafen===true,connecting:v.callActive===true&&!v.connected,name:window.repoCommunity?.voiceName?.()||'Wibs'}};}
  // The media bridge needs position samples. The buttons only need changes
  // to their labels, visibility, permissions and toggles.
  let lastControls = '';
  function publish(){
    const next=state(), signature=JSON.stringify(next);
    if(signature===lastState)return;
    lastState=signature;
    dispatchEvent(new CustomEvent('repo-media-state',{detail:next}));
    const p=next.reparty;
    const controls=JSON.stringify([p.active,p.open,p.title,p.room,p.paused,p.muted,
      p.canControl,p.canVolume,p.volume,next.voice,document.documentElement.dataset.repoLauncher]);
    if(controls===lastControls)return;
    lastControls=controls;
    if(settings.open)renderSettings();
    renderCompanion();
  }
  async function command(action,value){try{if(action==='reparty-open')return open();if(action==='wibs-open')return window.repoMessaging?.open();if(action==='settings')return openSettings();if(['reparty-pause','reparty-next','reparty-mute','reparty-leave'].includes(action)){send(action.slice(8));return;}if(action==='reparty-volume'&&Number.isFinite(value)){send('volume',Math.max(0,Math.min(100,value)));return;}const v=window.repoVoice;if(action==='wibs-mute'&&v?.getState().canMute)await v.toggleMute();else if(action==='wibs-deafen'&&v?.getState().canDeafen)await v.toggleDeafen();else if(action==='wibs-leave'&&v?.getState().callActive)await v.leave();else if(action==='wibs-settings')v?.openSettings();}catch(error){notice.textContent=error?.message||'This control is temporarily unavailable.';}publish();}
  addEventListener('message',event=>{if(event.origin!==location.origin||!frame||event.source!==frame.contentWindow)return;const data=event.data;if(data?.type==='repo-reparty-settings'){openSettings();return;}if(data?.type!=='repo-reparty-state'||!data.state||typeof data.state!=='object')return;const s=data.state;playback={...empty()};for(const key of ['active','playing','paused','muted','canControl','canVolume','connected','listening'])playback[key]=s[key]===true;for(const key of ['room','title'])playback[key]=typeof s[key]==='string'?s[key].slice(0,160):'';playback.roomId=typeof s.roomId==='string'&&/^[a-f0-9]{12}$/.test(s.roomId)?s.roomId:'';playback.volume=Number.isFinite(s.volume)?Math.max(0,Math.min(100,s.volume)):70;playback.suno=s.suno&&/^[a-f0-9-]{36}$/i.test(s.suno.id)&&Number.isFinite(s.suno.position)&&Number.isFinite(s.suno.sampledAt)?{id:s.suno.id,position:Math.max(0,Math.min(86400,s.suno.position)),sampledAt:s.suno.sampledAt,playing:s.suno.playing===true}:null;playback.provider=s.provider==='suno'?'suno':'youtube';playback.mediaId=typeof s.mediaId==='string'&&/^(?:[\w-]{11}|suno:[a-f0-9-]{36})$/i.test(s.mediaId)?s.mediaId:'';for(const key of ['position','duration'])playback[key]=Number.isFinite(s[key])?Math.max(0,Math.min(86400,s[key])):0;playback.sampledAt=Date.now();ready=true;if(pendingRoom&&s.authenticated){if(playback.roomId!==pendingRoom)send('join',pendingRoom);pendingRoom='';}publish();});
  addEventListener('repo-media-control',event=>{if(typeof event.detail?.action==='string')void command(event.detail.action,event.detail.value);});
  addEventListener('repo-voice-state',publish);
  addEventListener('repo-media-request',()=>{lastState='';publish();});
  addEventListener('repo-messaging-state',event=>{if(event.detail?.open&&panel.open)close();publish();});
  addEventListener('repo-account-state',()=>{const next=window.repoAccount?.state.user?.id||null;if(next!==accountId){window.repoRepartyIntro?.stop();accountId=next;send('leave');frame?.remove();frame=null;ready=false;pendingRoom='';playback=empty();if(panel.open)ensureFrame();publish();}});
  const settings=element('dialog');settings.id='repo-media-settings';settings.setAttribute('aria-labelledby','repo-media-heading');
  const heading=element('h2','','Audio & calls');heading.id='repo-media-heading';const dismiss=button('Close settings',()=>settings.close());dismiss.classList.add('repo-media-dismiss');dismiss.textContent='×';
  const rp=element('section'),rpHeading=element('h3','','Reparty'),track=element('p','repo-media-track'),rpControls=element('div','repo-media-actions');
  const play=button('Pause for me',()=>command('reparty-pause')),mute=button('Mute Reparty',()=>command('reparty-mute')),leave=button('Leave room',()=>command('reparty-leave')),visit=button('Open Reparty',()=>{settings.close();open();},'reparty');
  const volume=element('input');volume.type='range';volume.min=0;volume.max=100;volume.value=70;volume.setAttribute('aria-label','Reparty volume');volume.oninput=()=>command('reparty-volume',Number(volume.value));const volumeLabel=element('label','repo-media-volume','Volume');volumeLabel.append(volume);rpControls.append(play,mute,leave,visit);rp.append(rpHeading,track,rpControls,volumeLabel,element('p','repo-media-note','These controls affect only what you hear. The room player has shared playback controls.'));
  const voiceSection=element('section'),voiceHeading=element('h3','','Wibs'),voiceStatus=element('p','repo-media-track'),vc=element('div','repo-media-actions'),mic=button('Mute microphone',()=>command('wibs-mute')),deafen=button('Deafen',()=>command('wibs-deafen')),hangup=button('Disconnect',()=>command('wibs-leave')),voiceSettings=button('Voice settings',()=>{settings.close();command('wibs-settings');},'settings'),wibs=button('Open Wibs',()=>{settings.close();command('wibs-open');},'wibs');vc.append(mic,deafen,hangup,voiceSettings,wibs);voiceSection.append(voiceHeading,voiceStatus,vc);const notice=element('p','repo-media-notice');notice.setAttribute('role','status');settings.append(dismiss,heading,rp,voiceSection,notice);document.body.append(settings);
  function renderSettings(){const s=state(),p=s.reparty,v=s.voice;track.textContent=p.active?(p.title||p.room||'Your room'):'No room joined';play.textContent=p.paused?'Resume for me':'Pause for me';play.setAttribute('aria-label',play.textContent);play.disabled=!p.canControl;mute.textContent=p.muted?'Unmute Reparty':'Mute Reparty';mute.setAttribute('aria-label',mute.textContent);mute.setAttribute('aria-pressed',String(p.muted));mute.disabled=!p.active;leave.disabled=!p.active;volume.disabled=!p.active||!p.canVolume;volume.title=p.canVolume?'Your Reparty volume':'Suno volume is available in the launcher';if(document.activeElement!==volume)volume.value=p.volume;voiceStatus.textContent=v.active?v.name+' · In call':'Not in a call';mic.textContent=v.muted?'Unmute microphone':'Mute microphone';mic.setAttribute('aria-label',mic.textContent);mic.disabled=!v.canMute;deafen.textContent=v.deafened?'Undeafen':'Deafen';deafen.setAttribute('aria-label',deafen.textContent);deafen.disabled=!v.canDeafen;hangup.disabled=!v.active;}
  function openSettings(){renderSettings();if(!settings.open)settings.showModal();}
  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || settings.open) return;
    if (panel.querySelector('.repo-reparty-opening')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
      return;
    }
    if (event.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
    const dialogs = [...document.querySelectorAll('dialog[open]')];
    if (dialogs.some(d => d !== panel && d.id !== 'repo-web-game')) return;
    // Escape belongs to the case (including the opening animation) before media.
    const dashboard = document.getElementById('dashboard');
    if (!dialogs.length && dashboard && (dashboard.dataset.launching ||
        dashboard.classList.contains('opening') || !dashboard.classList.contains('home-mode'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openSettings();
  }, true);
  const companion=element('div','repo-reparty-companion');companion.id='repo-reparty-companion';companion.setAttribute('popover','auto');companion.setAttribute('role','group');companion.setAttribute('aria-label','Reparty playback');companion.hidden=true;
  const miniVisit=button('Open Reparty',()=>open(),'reparty'),miniTitle=element('span');miniVisit.append(miniTitle);miniVisit.classList.add('repo-mini-track');
  const miniPause=button('Pause for me',()=>command('reparty-pause')),miniMute=button('Mute Reparty',()=>command('reparty-mute')),miniLeave=button('Leave room',()=>command('reparty-leave'));
  const icon=(b,path)=>{b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">'+path+'</svg>';};
  icon(miniLeave,'<path d="M9 5H4v14h5M8 12h12m-5-5 5 5-5 5"/>');companion.append(miniVisit,miniPause,miniMute,miniLeave);document.body.append(companion);
  function renderCompanion(){const p=state().reparty,visible=p.active&&!p.open&&document.documentElement.dataset.repoLauncher!=='true';for(const b of [playbackLaunch]){b.hidden=!visible;b.title='Reparty playback'+(p.title?' · '+p.title:'');}companion.hidden=!visible;if(!visible){if(companion.matches(':popover-open'))companion.hidePopover();return;}miniTitle.textContent=p.title||p.room||'Reparty';miniVisit.title=miniTitle.textContent+' · Open Reparty';const paused=p.paused;miniPause.title=paused?'Resume for me':'Pause for me';miniPause.setAttribute('aria-label',miniPause.title);miniPause.disabled=!p.canControl;icon(miniPause,paused?'<path d="m8 5 11 7-11 7Z"/>':'<path d="M8 5v14M16 5v14"/>');miniMute.title=p.muted?'Unmute Reparty':'Mute Reparty';miniMute.setAttribute('aria-label',miniMute.title);miniMute.setAttribute('aria-pressed',String(p.muted));icon(miniMute,'<path d="M4 9h4l5-5v16l-5-5H4Z"/>'+(p.muted?'<path d="m17 9 5 6m0-6-5 6"/>':'<path d="M17 8a6 6 0 0 1 0 8"/>'));}
  function playbackButton(){const b=button('Reparty playback',()=>{if(companion.matches(':popover-open')){companion.hidePopover();return;}(b.closest('dialog')||document.body).append(companion);const rect=b.getBoundingClientRect();companion.style.top=(rect.bottom+8)+'px';companion.style.right=Math.max(12,innerWidth-rect.right)+'px';companion.showPopover();});b.classList.add('repo-playback-launch');icon(b,'<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>');return b;}
  const playbackLaunch=playbackButton();
  const launch=button('Reparty',()=>open(),'reparty');launch.classList.add('repo-reparty-launch');
  const quickSettings=button('Audio & calls',openSettings,'settings');
  function mount(){const wibsLaunch=document.querySelector('.repo-message-launch'),account=document.querySelector('.account [data-note="Account"]'),destination=wibsLaunch?.parentElement||account?.parentElement;const anchor=destination===account?.parentElement?account:(wibsLaunch||account);if(destination&&launch.parentElement!==destination)destination.insertBefore(launch,anchor);if(launch.parentElement&&playbackLaunch.parentElement!==launch.parentElement)launch.after(playbackLaunch);const game=document.querySelector('#repo-web-game .repo-web-game-controls');if(game&&quickSettings.parentElement!==game)game.prepend(quickSettings);}
  new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});mount();
  window.repoReparty=Object.freeze({open,close,getState:()=>state().reparty,command:(action,value)=>send(action,value)});
  window.repoMedia=Object.freeze({getState:state,command,openSettings});publish();
  const query=new URL(location.href);if(query.searchParams.has('reparty')){const target=query.searchParams.get('reparty');query.searchParams.delete('reparty');history.replaceState(history.state,'',query);open(target);}
})();
