// repo-community.js
(() => {
 'use strict';
 const account=window.repoAccount,drawer=document.getElementById('repo-messages');
 if(!account||!drawer||window.repoCommunity)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const glyphs={chat:'<path d="M4 5h16v12H8l-4 4V5Z"/><path d="M8 9h8M8 13h5"/>',voice:'<path d="m11 4-6 5H2v6h3l6 5V4Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',back:'<path d="M20 5v11H4m5-5-5 5 5 5"/>',edit:'<path d="m15 3 6 6-12 12H3v-6L15 3Zm-3 3 6 6"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3H3Z"/>',send:'<path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h15"/>',menu:'<path d="M3 5h18M3 12h18M3 19h18"/>'};
 function icon(name){const n=document.createElementNS('http://www.w3.org/2000/svg','svg');n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true');n.innerHTML=glyphs[name]||glyphs.chat;return n;}
 glyphs.settings='<path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-.5 2 2.5h3l1-3 3-1 2-3-2-2 1-3-2-3-3 .5L12 3H9Z"/><circle cx="11.5" cy="11.5" r="3"/>';
 glyphs.mic='<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>';
 glyphs.sound='<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 12h4v9H5a2 2 0 0 1-2-2v-7Zm18 0h-4v9h2a2 2 0 0 0 2-2v-7Z"/>';
 function btn(label,fn,cls='',glyph){const b=el('button',cls);b.type='button';if(glyph)b.append(icon(glyph));b.append(el('span','',label));b.onclick=fn;return b;}
 function portrait(name,profile){const n=el('span','rc-avatar',String(name||'?').slice(0,2).toUpperCase());if(profile?.avatar&&window.repoAvatar){n.insertAdjacentHTML('beforeend',window.repoAvatar.markup(profile.avatar,name));window.repoAvatar.hydrate(n);}window.repoProfilePhotos?.paint(n,profile?.username,profile?.photo_version);return n;}
 let user=account.state.user?.id||null,epoch=0,channel='general',mode='community',data=null,rows=[],hasMore=false,searchTerm='',loading=false,sending=false,polling=false,lastState=0,signature='',editURL='';
 let channelEpoch=0,editorRevision=0,draftKeys=new Map(),drafts=new Map();const gifKeys=new Map(),latestMessages=new Map();const controllers=new Set();let messageRevision=null,lastPoll=0,portalVisible=document.documentElement.dataset.repoPortalVisible!=='false';
 let channelInbox=new Map(),inboxPolling=false,inboxInitialized=false,lastInbox=0,inboxRevision=0,readingChannel=false,pageSuspended=false;
 const defaultTheme={background:'#0c1913',accent:'#b5d39c'},themeKey=()=>user?'repo-wibs-theme:'+user:null;
 const validHex=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
 const cleanTheme=t=>t&&validHex(t.background)&&validHex(t.accent)?{background:t.background,accent:t.accent}:{...defaultTheme};
 function cachedTheme(){try{return cleanTheme(JSON.parse(localStorage.getItem(themeKey())));}catch{return {...defaultTheme};}}
 let savedTheme=cachedTheme(),themePreview=null;
 const luminance=hex=>{const c=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
 function paintTheme(value){
  const t=cleanTheme(value),light=luminance(t.background)>.179,ink=light?'#18201f':'#f1f1ed',muted=light?'#475450':'#b3beb9';
  const vars={bg:t.background,accent:t.accent,ink,muted,developer:light?'#806300':'#f0de55','on-accent':luminance(t.accent)>.179?'#162019':'#ffffff',surface:`color-mix(in srgb,${t.background} 93%,${ink})`,raised:`color-mix(in srgb,${t.background} 87%,${ink})`,line:`color-mix(in srgb,${ink} 15%,transparent)`,selected:`color-mix(in srgb,${t.accent} 20%,${t.background})`,hover:`color-mix(in srgb,${t.accent} 9%,transparent)`};
  for(const [key,v] of Object.entries(vars))document.documentElement.style.setProperty('--wibs-'+key,v);
  drawer.style.colorScheme=light?'light':'dark';drawer.dataset.lightTheme=String(light);
  dispatchEvent(new CustomEvent('repo-workspace-theme',{detail:{...vars,light}}));
 }
 function acceptTheme(value){savedTheme=cleanTheme(value);try{if(themeKey())localStorage.setItem(themeKey(),JSON.stringify(savedTheme));}catch{}if(!themePreview)paintTheme(savedTheme);}
 function coloredName(node,color){if(validHex(color)){node.style.setProperty('--name-color',color);node.classList.add('has-name-color');}return node;}
 const voiceName=()=>data?.voiceName||'RE-COMP';
 async function api(route,body,blob=false){
  const revision=epoch,id=user;if(!id)throw Error('Sign in to join the community.');
  const {data:{session}}=await account.db.auth.getSession();if(revision!==epoch||session?.user?.id!==id)throw Object.assign(Error('Account changed.'),{stale:true});
  const controller=new AbortController();controllers.add(controller);const timeout=setTimeout(()=>controller.abort(),15000);
  try{const response=await fetch('/api/community/'+route,{method:body===undefined?'GET':'POST',cache:'no-store',signal:controller.signal,headers:{Authorization:'Bearer '+session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const result=response.ok&&blob?await response.blob():await response.json();if(revision!==epoch||id!==user)throw Object.assign(Error('Account changed.'),{stale:true});if(!response.ok)throw Error(result.error||'Community is temporarily unavailable.');return result;
  }finally{clearTimeout(timeout);controllers.delete(controller);}
 }
 function error(e,target=status){if(!e.stale)target.textContent=e.name==='AbortError'?'Connection timed out. Try again.':e.message;}
 const dmAside=drawer.querySelector('.repo-message-sidebar'),dmConversation=drawer.querySelector('.repo-message-conversation'),oldHead=drawer.querySelector('.repo-messages-head');
 const voicePanel=drawer.querySelector('.repo-voice-panel'),voiceForm=drawer.querySelector('.repo-voice-form'),callStage=drawer.querySelector('.repo-call-stage');
 paintTheme(savedTheme);drawer.classList.add('rc-page');drawer.setAttribute('aria-label','RE-COMP community');drawer.removeAttribute('aria-labelledby');
 const home=()=>window.repoCollection.open();
 const top=el('header','rc-topbar'),brand=btn('Repo Company',home,'rc-brand');brand.replaceChildren(el('span','publisher-mark'),el('span','publisher-wordmark'));brand.setAttribute('aria-label','Back to collection');
 const nav=window.repoSectionHeader.create('wibs');top.classList.add('repo-section-bar');top.append(brand,nav);
 const layout=el('div','rc-layout'),sidebar=el('aside','rc-sidebar'),workspace=el('main','rc-workspace');
 sidebar.setAttribute('aria-label','Channels and direct messages');
 const identity=el('div','rc-community-identity'),mascot=el('span','repo-wibs-icon rc-wibs-brand');mascot.setAttribute('aria-hidden','true');identity.tabIndex=0;identity.setAttribute('aria-label','Wibs');identity.append(mascot);sidebar.append(identity);window.repoWibsIntro?.attachHover(mascot,identity,drawer);
 const channelHeading=el('div','rc-section-heading');channelHeading.append(el('span','','TEXT CHANNELS'));
 const addChannel=btn('+',()=>editChannel(),'rc-small');addChannel.title='Create text channel';addChannel.setAttribute('aria-label','Create text channel');addChannel.hidden=true;channelHeading.append(addChannel);
 const channelList=el('nav','rc-channel-list');channelList.setAttribute('aria-label','Text channels');sidebar.append(channelHeading,channelList);
 const dmToggle=btn('Direct messages',()=>show('dm'),'rc-dm-toggle','chat'),dmWrap=el('div','rc-dm-wrap');dmWrap.append(dmAside);dmWrap.hidden=true;sidebar.append(dmToggle,dmWrap);
 const voiceSection=el('section','rc-voice');voiceSection.setAttribute('aria-label','RE-COMP voice channel');
 const voiceHeading=btn('RE-COMP',()=>window.repoVoice?.joinCommunity(),'rc-voice-heading','voice');voiceHeading.setAttribute('aria-label','Join RE-COMP voice');
 const voiceMembers=el('div','rc-voice-members'),voiceNotice=el('p','rc-voice-note');
 const voiceHeadingRow=el('div','rc-voice-heading-row'),voiceSettings=btn('Voice settings',()=>window.repoVoice?.openSettings(),'rc-voice-settings');voiceSettings.setAttribute('aria-label','Voice settings');voiceSettings.title='Voice settings';voiceSettings.replaceChildren(icon('settings'));const voiceRename=btn('Rename voice channel',editVoiceName,'rc-edit-channel rc-edit-voice','edit');voiceRename.setAttribute('aria-label','Rename voice channel');voiceRename.title='Rename voice channel';voiceRename.hidden=true;voiceHeadingRow.append(voiceHeading,voiceRename,voiceSettings);
 voiceSection.append(voiceHeadingRow,voiceMembers,voiceNotice);sidebar.append(voiceSection);
 const bottom=el('div','rc-sidebar-bottom'),back=btn('Back to collection',home,'rc-back','back'),self=el('div','rc-self'),dock=el('div','rc-account-dock'),selfActivity=el('div','rc-own-activity');selfActivity.hidden=true;dock.append(selfActivity);if(voicePanel)dock.append(voicePanel);dock.append(self);bottom.append(dock,back);sidebar.append(bottom);
 const sidebarScroll=el('div','rc-sidebar-scroll');for(const node of [...sidebar.children])if(node!==bottom)sidebarScroll.append(node);sidebar.prepend(sidebarScroll);
 const below=el('div','rc-below'),center=el('div','rc-center'),members=el('aside','rc-members');members.setAttribute('aria-label','Community members');
 const channelView=el('section','rc-channel-view'),channelHead=el('header','rc-channel-head');
 const menu=btn('Channels',()=>drawer.classList.toggle('rc-nav-open'),'rc-mobile-menu','menu');
 const channelName=el('h2','','general'),rename=btn('Edit channel',()=>editChannel(data?.channels.find(c=>c.id===channel)),'rc-edit-channel','edit');rename.setAttribute('aria-label','Edit channel');rename.title='Edit channel';rename.hidden=true;
 const searchForm=el('form','rc-search'),searchInput=el('input');searchInput.type='search';searchInput.placeholder='Search';searchInput.maxLength=100;searchInput.setAttribute('aria-label','Search this channel');searchForm.append(icon('search'),searchInput);
 searchForm.onsubmit=e=>{e.preventDefault();searchTerm=searchInput.value.trim();channelEpoch++;messageRevision=null;rows=[];signature='';loadMessages();};searchInput.oninput=()=>{if(!searchInput.value&&searchTerm){searchTerm='';channelEpoch++;messageRevision=null;rows=[];signature='';loadMessages();}};
 const memberToggle=btn('Members',()=>drawer.classList.toggle('rc-members-open'),'rc-member-toggle','user');memberToggle.setAttribute('aria-label','Show or hide members');
 channelHead.append(menu,el('span','rc-hash','#'),channelName,rename,searchForm,memberToggle);
 const log=el('div','rc-log');log.setAttribute('role','log');log.setAttribute('aria-label','Community messages');log.setAttribute('aria-live','polite');log.tabIndex=0;
 const status=el('p','rc-status');status.setAttribute('role','status');
 const composer=el('form','rc-composer'),input=el('textarea');input.rows=1;input.maxLength=4000;input.placeholder='Message #general';input.setAttribute('aria-label','Community message');
 const send=btn('Send',null,'rc-send','send');send.type='submit';const gifButton=btn('GIF',()=>gifPicker.choose(gifButton),'repo-gif-button');gifButton.replaceChildren(window.repoChatExtras.emote('wibs-wave'));gifButton.setAttribute('aria-label','Emotes and GIFs');gifButton.title='Emotes and GIFs';gifButton.setAttribute('aria-haspopup','dialog');composer.append(input,gifButton,send);
 const imageDraft=window.repoChatImages?.mount({form:composer,input,send,feedback:status,context:()=>({user,scope:'community',target:channel}),onChange:()=>draftKeys.delete(channel)});
 input.oninput=()=>{drafts.set(channel,input.value);draftKeys.delete(channel);input.style.height='auto';input.style.height=Math.min(120,input.scrollHeight)+'px';};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();composer.requestSubmit();}};
 composer.onsubmit=e=>{e.preventDefault();sendMessage(input.value.trim());};
 async function sendMessage(text,keepDraft=false){typing?.stop();const selected=channel,re=channelEpoch,auth=epoch;if((!text&&!(imageDraft?.has()&&!keepDraft))||sending)return;const keys=keepDraft?gifKeys:draftKeys,key=keepDraft?selected+':'+text:selected,clientId=keys.get(key)||crypto.randomUUID();keys.set(key,clientId);sending=true;send.disabled=input.disabled=gifButton.disabled=true;status.textContent='';try{const content=keepDraft?text:await imageDraft?.prepare(text,clientId)||text;await api('messages',{channel:selected,text:content,clientId});keys.delete(key);if(!keepDraft)drafts.delete(selected);if(re===channelEpoch){if(!keepDraft){imageDraft?.clear();input.value='';input.style.height='';}await loadMessages();log.scrollTop=log.scrollHeight;}}catch(e){error(e);if(keepDraft&&!e.stale)status.textContent+=' Choose the GIF again to retry.';}finally{if(auth===epoch){sending=false;send.disabled=input.disabled=gifButton.disabled=false;}}}
 channelView.append(channelHead,log,status,imageDraft?.preview||document.createTextNode(''),composer);const typing=window.repoChatTyping?.mount({form:composer,input,context:()=>({user,target:channel,visible:drawer.open&&portalVisible&&mode==='community'&&drawer.dataset.workspaceView!=='wibsworth'}),send:(target,active)=>api('typing',{channel:target,active})});const chatScroll=window.repoChatScroll?.mount(log);if(callStage)center.append(callStage);center.append(channelView,dmConversation);below.append(center,members);workspace.append(below);layout.append(sidebar,workspace);
 dmConversation.querySelector('.repo-conversation-head').prepend(btn('Channels',()=>drawer.classList.toggle('rc-nav-open'),'rc-mobile-menu','menu'));const atmosphere=el('div','rc-atmosphere');atmosphere.setAttribute('aria-hidden','true');for(let i=0;i<38;i++){const mote=el('i');mote.style.setProperty('--x',((i*47.31)%100)+'%');mote.style.setProperty('--y',((i*29.73)%100)+'%');mote.style.setProperty('--delay',(-i*1.7)+'s');atmosphere.append(mote);}drawer.replaceChildren(atmosphere,top,layout,oldHead);if(voiceForm)drawer.append(voiceForm);
 const reactionPicker=window.repoChatExtras.createPicker(drawer,(m,value)=>react(m,value)),gifPicker=window.repoChatExtras.createGifPicker(drawer,text=>sendMessage(text,true),id=>window.repoChatExtras.insertEmote(input,id));
 const editor=el('dialog','rc-editor');editor.setAttribute('aria-label','Community settings');drawer.append(editor);
 editor.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();closeEditor();});
 function closeEditor(){themePreview=null;paintTheme(savedTheme);editorRevision++;editor.close();editor.replaceChildren();if(editURL){URL.revokeObjectURL(editURL);editURL='';}}
 function openAccount(tab,player=''){closeCard();closeEditor();window.repoMessaging.close();window.accountMenu?.open({tab,player});}
 function openFullProfile(username){openAccount('profile',username);}
 function mySettings(){
  const {form}=editorBase('Your settings');
  const choice=(label,description,action,glyph)=>{const b=btn(label,action,'rc-settings-choice',glyph);b.append(el('small','',description));return b;};
  form.append(choice('Game activity','Recent games and activity sharing',activitySettings,'user'));
  form.append(choice('Listening activity','Reparty, Spotify and music sharing',listeningSettings,'user'));
  form.append(choice('Voice & audio','Microphone, speakers, sensitivity, volume and noise suppression',()=>{closeEditor();window.repoVoice?.openSettings();},'voice'),choice('Profile & appearance','Your name, profile colours, Wibs theme, banner and avatar',()=>myProfile(),'user'));
  if(data?.developer)form.append(choice('Community management','Developer access and voice restrictions',manageCommunity,'settings'));
  const row=el('div','rc-editor-actions');row.append(btn('Done',closeEditor));form.append(row);
 }
 async function myProfile(){
  const revision=++editorRevision,auth=epoch;
  try{const profile=await api('profile');if(revision!==editorRevision||auth!==epoch)return;
   if(profile.settings.bannerVersion){const blob=await api('profile-banner',undefined,true);if(revision!==editorRevision||auth!==epoch)return;editURL=URL.createObjectURL(blob);profile.bannerURL=editURL;}
   editSettings(profile);
  }catch(e){error(e);}
 }
 const gameNames={craftydd:'Craftydd',kure:'KURE',runners:'Repo Runners',broomflight:'Broomflight',moratales:'MoraTales',morogue:'Morogue',manager:'Velmora Manager','comp-run':'COMP-RUN',dragonbound:'Dragonbound',diver:'Repo Diver',goblin:'Goblin',rooftops:'Repo Rooftops',seas:'Repo Seas',sports:'Repo Sports'};
 function gameIcon(game){if(game==='craftydd')return '/original-case-assets/craftydd/prospect.webp';if(game==='comp-run')return '/original-case-assets/comp-run/hero-art.webp';if(/^steam:[1-9][0-9]{0,9}$/.test(game))return 'https://shared.steamstatic.com/store_item_assets/steam/apps/'+game.slice(6)+'/capsule_184x69.jpg';if(game==='runelite')return '/assets/runelite-icon.png';if(/^custom:[a-f0-9]{24}$/.test(game))return '/assets/game-activity.svg';return ['moratales','morogue','manager'].includes(game)?'/account-assets/game-icons/'+game+'.png':'/account-assets/'+game+'-activity-banner-v1.webp';}
 function setGameArt(image,game){if(window.repoGameArtwork?.attach(image,game))return;image.src=gameIcon(game);image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';image.onerror=()=>{image.onerror=null;image.src='/assets/game-activity.svg';};}
 function profileColors(node,colors={}){
  const valid=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f,background=valid(colors.background,'#14231b'),accent=valid(colors.accent,'#b5d39c');
  const rgb=background.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4),light=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179;
  node.style.setProperty('--profile-bg',background);node.style.setProperty('--profile-accent',accent);node.style.setProperty('--profile-ink',light?'#182019':'#f1f4ed');node.style.setProperty('--profile-muted',light?'#394039':'#c3cbbf');
 }
 function activityName(activity){return gameNames[activity?.game]||(/^(?:steam:[1-9][0-9]{0,9}|runelite|custom:[a-f0-9]{24})$/.test(activity?.game)&&typeof activity.title==='string'?activity.title.slice(0,100):'');}
 function activityView(activity,compact=false){
  if(!activity||!activityName(activity)||activity.expiresAt<=Date.now())return null;
  const box=el(compact?'span':'div',compact?'rc-game-inline':'rc-game-activity');box.dataset.activityExpires=activity.expiresAt;
  const image=el('img','rc-game-icon');image.alt='';setGameArt(image,activity.game);
  const copy=el('span','rc-game-copy');if(!compact)copy.append(el('small','','Playing'));
  copy.append(el('span','rc-game-name',(compact?'Playing ':'')+activityName(activity)));
  if(!compact&&Number.isFinite(activity.startedAt)&&activity.startedAt<=Date.now()){const time=el('span','rc-game-time');time.dataset.activityStarted=activity.startedAt;copy.append(time);}
  box.append(image,copy);box.title='Playing '+activityName(activity);return box;
 }
 function paintActivityClocks(){for(const n of drawer.querySelectorAll('[data-activity-expires]')){if(Number(n.dataset.activityExpires)<=Date.now()){n.remove();continue;}for(const t of n.querySelectorAll('[data-activity-started]')){const seconds=Math.max(0,Math.floor((Date.now()-Number(t.dataset.activityStarted))/1000));t.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' elapsed';}}selfActivity.hidden=!selfActivity.childElementCount;}
 const card=el('div','rc-profile-popover');card.popover='auto';card.setAttribute('role','dialog');card.setAttribute('aria-label','Player profile');drawer.append(card);
 let cardRevision=0,cardURL='',cardPoint={x:0,y:0};
 function clearCard(){cardRevision++;card.replaceChildren();card.removeAttribute('style');delete card.dataset.profileUsername;if(cardURL){URL.revokeObjectURL(cardURL);cardURL='';}}
 function closeCard(){if(card.matches(':popover-open'))card.hidePopover();else clearCard();}
 card.addEventListener('beforetoggle',e=>{if(e.newState==='closed')clearCard();});
 function placeCard(){if(!card.matches(':popover-open'))return;const box=card.getBoundingClientRect(),gap=12;let x=cardPoint.x+gap,y=cardPoint.y+gap;if(x+box.width>innerWidth-8)x=cardPoint.x-box.width-gap;if(y+box.height>innerHeight-8)y=cardPoint.y-box.height-gap;card.style.left=Math.max(8,Math.min(x,innerWidth-box.width-8))+'px';card.style.top=Math.max(8,Math.min(y,innerHeight-box.height-8))+'px';}
 new ResizeObserver(placeCard).observe(card);addEventListener('resize',placeCard);drawer.addEventListener('close',closeCard);
 async function profileCard(username,event){
  closeCard();const rect=event?.currentTarget?.getBoundingClientRect();cardPoint=event?.detail?{x:event.clientX,y:event.clientY}:{x:rect?.left||20,y:rect?.bottom||80};
  const revision=++cardRevision,valid=()=>revision===cardRevision&&card.matches(':popover-open');
  const feedback=el('p','rc-card-status','Loading profile…');feedback.setAttribute('role','status');card.append(feedback);card.showPopover();placeCard();
  try{const profile=await api('profile?username='+encodeURIComponent(username));if(!valid())return;card.replaceChildren();card.dataset.profileUsername=profile.username;profileColors(card,profile.colors);const cover=el('div','rc-profile-banner'),content=el('div','rc-card-content');card.append(cover,content);
   const dismiss=btn('×',closeCard,'rc-card-close');dismiss.setAttribute('aria-label','Close profile card');card.append(dismiss);
   const avatar=portrait(profile.display||profile.username,profile);avatar.classList.add('rc-profile-avatar');const nameRow=el('div','rc-profile-name-row');nameRow.append(coloredName(btn(profile.display||profile.username,()=>openFullProfile(profile.username),'rc-profile-name'),profile.nameColor));if(profile.own){const edit=btn('',()=>{closeCard();myProfile();},'rc-profile-edit','edit');edit.setAttribute('aria-label','Edit Wibs profile');edit.title='Edit Wibs profile';nameRow.append(edit);}content.append(avatar,nameRow,el('p','rc-profile-handle','@'+profile.username));
   if(profile.role)content.append(el('span','rc-role',profile.role));if(profile.locked||profile.bio)content.append(el('p','rc-profile-bio',profile.locked?'This player shares their profile with accepted friends only.':profile.bio));
   if(!profile.locked){const score=el('div','rc-profile-score');score.append(el('strong','',Number(profile.repoScore||0).toLocaleString()),el('span','','RepoScore'));content.append(score);}
   const activity=activityView(profile.activity);if(activity)content.append(activity);const listening=window.repoListening?.view(profile.listening);if(listening)content.append(listening);paintActivityClocks();window.repoListening?.tick(card);
   const controls=el('div','rc-profile-actions');if(!profile.own&&profile.friend)controls.append(btn('Message',()=>{closeCard();window.repoMessaging.open(profile.username);}));if(controls.children.length)content.append(controls);
   placeCard();if(!event?.detail)content.querySelector('.rc-profile-name').focus({preventScroll:true});
   if(profile.settings?.bannerVersion){const blob=await api('profile-banner?username='+encodeURIComponent(username),undefined,true);if(!valid())return;cardURL=URL.createObjectURL(blob);const image=el('img');image.alt='';image.src=cardURL;image.style.objectPosition=`${profile.settings.x}% ${profile.settings.y}%`;image.style.transform=`scale(${profile.settings.zoom/100})`;image.style.transformOrigin=image.style.objectPosition;cover.append(image);}
  }catch(e){if(valid()){card.replaceChildren(feedback);error(e,feedback);placeCard();}}
 }
 const personMenu=el('div','rc-person-menu');personMenu.popover='auto';personMenu.setAttribute('role','menu');personMenu.setAttribute('aria-label','Player actions');drawer.append(personMenu);
 let menuPoint={x:0,y:0};
 function closePersonMenu(){if(personMenu.matches(':popover-open'))personMenu.hidePopover();}
 function placePersonMenu(){if(!personMenu.matches(':popover-open'))return;const box=personMenu.getBoundingClientRect();personMenu.style.left=Math.max(8,Math.min(menuPoint.x,innerWidth-box.width-8))+'px';personMenu.style.top=Math.max(8,Math.min(menuPoint.y,innerHeight-box.height-8))+'px';}
 new ResizeObserver(placePersonMenu).observe(personMenu);addEventListener('resize',closePersonMenu);drawer.addEventListener('close',closePersonMenu);drawer.addEventListener('scroll',closePersonMenu,true);addEventListener('repo-account-state',closePersonMenu);
 personMenu.addEventListener('keydown',e=>{const items=[...personMenu.querySelectorAll('button:not(:disabled)')],at=items.indexOf(document.activeElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();items[e.key==='Home'?0:e.key==='End'?items.length-1:(at+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus();}});
 function personActions(username,event){
  closeCard();closePersonMenu();const rect=event.target.closest('[data-voice-name],[data-community-sender]')?.getBoundingClientRect();menuPoint=event.type==='contextmenu'&&event.clientX?{x:event.clientX,y:event.clientY}:{x:rect?.right||20,y:rect?.top||80};
  const label=data?.members.find(m=>m.username===username)?.display_name||username,s=window.repoVoice?.getState(),restriction=s?.community?.restrictions?.find(m=>m.name===username)||s?.community?.members?.find(m=>m.name===username)||{};
  const action=(title,fn,checked)=>{const b=btn(title,fn);b.setAttribute('aria-label',title);b.setAttribute('role',checked===undefined?'menuitem':'menuitemcheckbox');if(checked!==undefined)b.setAttribute('aria-checked',String(checked));personMenu.append(b);return b;};
  const run=async(kind,options={})=>{for(const b of personMenu.querySelectorAll('button'))b.disabled=true;try{await window.repoVoice.moderate(username,kind,options);closePersonMenu();}catch(e){const note=el('p','rc-menu-error');note.setAttribute('role','status');error(e,note);personMenu.append(note);for(const b of personMenu.querySelectorAll('button'))b.disabled=false;placePersonMenu();}};
  personMenu.replaceChildren(el('strong','rc-menu-name',label));
  action('View profile',()=>{closePersonMenu();profileCard(username,event);});
  if(account.state.social?.friends?.some(f=>f.username===username&&f.status==='accepted'))action('Message',()=>{closePersonMenu();window.repoMessaging.open(username);});
  dispatchEvent(new CustomEvent('repo-control-menu',{detail:{menu:personMenu,username,close:closePersonMenu}}));
  if(data?.developer&&username!==data.username&&s?.enabled){
   personMenu.append(el('hr'));action('Server mute',()=>run('mute',{enabled:!restriction.serverMuted}),!!restriction.serverMuted);action('Server deafen',()=>run('deafen',{enabled:!restriction.serverDeafened}),!!restriction.serverDeafened);
   if(s.community.members.some(m=>m.name===username))action('Disconnect from voice',()=>run('disconnect')).classList.add('is-danger');
   if(restriction.bannedUntil>Date.now()){const expiry=el('p','rc-menu-note','Voice banned until '+new Date(restriction.bannedUntil).toLocaleString());personMenu.append(expiry);action('Remove voice ban',()=>run('unban'));}
   else action('Temporarily ban from voice…',()=>{personMenu.replaceChildren(el('strong','rc-menu-name','Voice ban · '+label));for(const [seconds,text]of [[300,'5 minutes'],[3600,'1 hour'],[86400,'24 hours']])action(text,()=>run('ban',{seconds})).classList.add('is-danger');action('Back',()=>personActions(username,event));placePersonMenu();personMenu.querySelector('button')?.focus();}).classList.add('is-danger');
  }
  personMenu.showPopover();placePersonMenu();personMenu.querySelector('button')?.focus({preventScroll:true});
 }
 const personSelector='.rc-voice-person[data-voice-name],.rc-member[data-voice-name],.repo-call-stage-person[data-voice-name],.repo-voice-person[data-voice-name],[data-community-sender]';
 drawer.addEventListener('contextmenu',e=>{const n=e.target.closest(personSelector);if(!n)return;e.preventDefault();personActions(n.dataset.voiceName||n.dataset.communitySender,e);});
 drawer.addEventListener('keydown',e=>{if(e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return;const n=e.target.closest(personSelector);if(!n)return;e.preventDefault();personActions(n.dataset.voiceName||n.dataset.communitySender,e);});
 function show(next, refresh = true) {
  if(next!==mode)typing?.reset();
  gifPicker.clear();
  mode=next;
  drawer.dataset.communityView=mode;
  dispatchEvent(new Event('repo-community-view'));
  channelView.hidden=mode!=='community';
  dmConversation.hidden=dmWrap.hidden=mode!=='dm';
  dmToggle.classList.toggle('is-selected',mode==='dm');
  drawer.classList.remove('rc-nav-open','rc-members-open');
  if(mode==='community'){
   paintChannels();
   if(refresh && drawer.dataset.workspaceView!=='wibsworth') poll(true);
  }else dmAside.querySelector('input')?.focus();
 }
 function selectChannel(id) {
  reactionPicker.clear();
  if(channel!==id){
   typing?.reset();
   imageDraft?.clear();
   drafts.set(channel,input.value);
   channel=id;
   channelEpoch++;
   messageRevision=null;
   loading=false;
   rows=[];
   signature='';
   input.value=drafts.get(channel)||'';
   searchTerm='';
   searchInput.value='';
   paintMessages();
  }
  // A channel switch already has the channel list. Fetch only the new history.
  show('community',false);
  loadMessages();
 }
 function paintChannels(){
  if(!data)return;
  // Keep keyboard focus and the sidebar scroll position across inbox polls.
  const existing = new Map([...channelList.children].map(b => [b.dataset.channelId,b]));
  for(const [index,c] of data.channels.entries()){
   let b=existing.get(c.id);
   if(!b){
    b=btn(c.name,()=>selectChannel(c.id),'rc-channel');
    b.dataset.channelId=c.id;
    b.prepend(el('span','rc-hash','#'));
   }
   existing.delete(c.id);
   if (b.children[1].textContent !== c.name) b.children[1].textContent=c.name;
   const selected=String(c.id===channel && mode==='community');
   if(b.getAttribute('aria-current')!==selected) b.setAttribute('aria-current',selected);
   const unread=channelInbox.get(c.id)?.unread||0;
   let badge=b.querySelector('.rc-channel-unread');
   if(unread){
    if(!badge){badge=el('span','rc-channel-unread');b.append(badge);}
    const count=unread>99?'99+':String(unread);
    if(badge.textContent!==count) badge.textContent=count;
    const label=c.name+', '+unread+' unread';
    if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
   }else if(badge){badge.remove();b.removeAttribute('aria-label');}
   if(channelList.children[index]!==b)channelList.insertBefore(b,channelList.children[index]||null);
  }
  for(const b of existing.values())b.remove();
  const currentName=data.channels.find(c=>c.id===channel)?.name||'general';
  if(channelName.textContent!==currentName)channelName.textContent=currentName;
  if(input.placeholder!=='Message #'+currentName)input.placeholder='Message #'+currentName;
  if(rename.hidden===!!data.developer)rename.hidden=addChannel.hidden=!data.developer;
  const full=data.channels.length>=20;
  if(addChannel.disabled!==full)addChannel.disabled=full;
 }
 let activityExpanded=false,registeredGames=[];
 function relativeActivity(at){const minutes=Math.max(0,Math.floor((Date.now()-at)/60000));return minutes<1?'Just now':minutes<60?minutes+'m ago':minutes<1440?Math.floor(minutes/60)+'h ago':Math.floor(minutes/1440)+'d ago';}
 function paintRecentActivity(){
  const people=data.members.filter(p=>p.recentActivity&&activityName(p.recentActivity)).sort((a,b)=>Number(b.recentActivity.expiresAt>Date.now())-Number(a.recentActivity.expiresAt>Date.now())||b.recentActivity.lastPlayed-a.recentActivity.lastPlayed);
  const section=el('section','rc-recent-activity');section.setAttribute('aria-label','Recent game activity');
  const heading=el('div','rc-activity-heading'),title=el('h3','','Activity');if(people.length)title.append(el('span','',String(people.length)));
  const settings=btn('',activitySettings,'rc-activity-settings','settings');settings.setAttribute('aria-label','Game activity settings');settings.title='Game activity settings';heading.append(title,settings);section.append(heading);
  if(!people.length)section.append(el('p','rc-activity-empty','Recent games will appear here.'));
  for(const p of people.slice(0,activityExpanded?20:3)){
   const a=p.recentActivity,card=btn('',event=>profileCard(p.username,event),'rc-activity-card');card.replaceChildren();card.setAttribute('aria-label',p.display_name+' · '+activityName(a));
   const copy=el('span','rc-activity-copy'),person=el('span','rc-activity-person');person.append(portrait(p.display_name,p),coloredName(el('span','',p.display_name),p.name_color));
   const live=a.expiresAt>Date.now(),meta=el('span','rc-activity-meta',live?'Playing now':relativeActivity(a.lastPlayed));meta.classList.toggle('is-playing',live);
   if(a.playedMs>=60000){const hours=a.playedMs/3600000;meta.append(el('span','',hours<1?Math.floor(a.playedMs/60000)+'m played':(hours<10?Number(hours.toFixed(1)):Math.floor(hours))+'h played'));}
   copy.append(person,el('strong','rc-activity-title',activityName(a)),meta);
   const art=el('img','rc-activity-art');art.dataset.steam=String(a.game.startsWith('steam:'));art.alt='';setGameArt(art,a.game);card.append(copy,art);section.append(card);
  }
  if(people.length>3){const more=btn(activityExpanded?'Show less':'Show more',()=>{activityExpanded=!activityExpanded;paintMembers();},'rc-activity-more');more.setAttribute('aria-expanded',String(activityExpanded));section.append(more);}
  members.append(section);
 }
 async function listeningSettings(){
  const {form,feedback}=editorBase('Listening activity'),revision=editorRevision;
  try{
   const settings=await window.repoListening.settings();if(revision!==editorRevision)return;
   const toggle=(label,description,value)=>{const row=el('label','rc-activity-option'),copy=el('span'),input=el('input');input.type='checkbox';input.checked=value;copy.append(el('strong','',label),el('small','',description));row.append(copy,input);form.append(row);return input;};
   const reparty=toggle('Share Reparty listening','Show the song or video, artwork and progress while you listen.',settings.reparty);
   const spotify=toggle('Share Spotify listening','Show your current Spotify song while your connected website tab is open.',settings.spotify);
   spotify.disabled=!settings.spotifyClientId;
   form.append(el('p','rc-activity-note','Invisible mode hides listening. Private profiles share it with accepted friends only. Reparty takes priority when both are playing.'));
   form.append(el('p','rc-activity-note','No songs or cover images are uploaded. Only your current status is shared, with no listening history.'));
   if(settings.spotifyClientId&&document.documentElement.dataset.repoLauncher==='true'){
    form.append(el('p','rc-activity-note','Connect Spotify on the Repo Company website and keep that tab open. Your listening status will also appear here in the launcher.'));
    const website=el('a','rc-listening-link','Open website');website.href='https://repocompany.uk/Wibs';website.target='_blank';website.rel='noopener noreferrer';form.append(website);
   }else if(settings.spotifyClientId){
    const connected=el('p','rc-activity-note',settings.connected?'Spotify connected for this tab.':'Connect your Spotify account to share listening.');form.append(connected);
    form.append(btn(settings.connected?'Disconnect Spotify':'Connect Spotify',async event=>{event.currentTarget.disabled=true;try{if(settings.connected){await window.repoListening.disconnect();if(revision===editorRevision)listeningSettings();}else{await window.repoListening.save({reparty:reparty.checked,spotify:spotify.checked});await window.repoListening.connect();}}catch(e){error(e,feedback);event.currentTarget.disabled=false;}}));
   }else form.append(el('p','rc-activity-note','Spotify is not enabled on this site yet. Reparty sharing is available now.'));
   if(settings.error)feedback.textContent=settings.error;
   const actions=el('div','rc-editor-actions'),save=btn('Save changes');save.type='submit';actions.append(btn('Cancel',closeEditor),save);form.append(actions);
   form.onsubmit=async event=>{event.preventDefault();save.disabled=true;try{await window.repoListening.save({reparty:reparty.checked,spotify:spotify.checked&&!spotify.disabled});await loadState();if(revision===editorRevision)closeEditor();}catch(e){error(e,feedback);save.disabled=false;}};
  }catch(e){error(e,feedback);form.append(btn('Close',closeEditor));}
 }
 async function activitySettings(){
  const {form,feedback}=editorBase('Game activity'),revision=editorRevision;
  try{
   const settings=await api('activity-settings');if(revision!==editorRevision)return;
   const toggle=(label,description,value)=>{const row=el('label','rc-activity-option'),copy=el('span'),input=el('input');input.type='checkbox';input.checked=value;copy.append(el('strong','',label),el('small','',description));row.append(copy,input);form.append(row);return input;};
   const share=toggle('Share game activity','Show your current and recent games in Wibs.',settings.shareActivity);
   const external=toggle('Detect Steam & RuneLite','While the launcher is open, share recognised games. Only the game name and time played are sent.',settings.externalGames);
   form.append(el('p','rc-activity-note','Invisible mode hides your activity. Private profiles share it with accepted friends only. Time is recorded from now on; Steam lifetime hours are not imported.'));
   if(document.documentElement.dataset.repoLauncher==='true'){
    const custom=el('div','rc-registered-games');custom.dataset.activityRegistry='true';form.append(custom);paintRegisteredGames();
    const name=field(form,'Other game name','',100);name.id='rc-registered-game-name';name.placeholder='Name to show in Wibs';const add=btn('Choose game…',null,'rc-register-game');add.dataset.launcherActivityAction='add';form.append(add);
   }else form.append(el('p','rc-activity-note','Open the Repo Company launcher to detect games on your computer. Shared activity is visible here on the website too.'));
   const actions=el('div','rc-editor-actions'),save=btn('Save changes');save.type='submit';actions.append(btn('Cancel',closeEditor),save);form.append(actions);
   form.onsubmit=async event=>{event.preventDefault();save.disabled=true;try{await api('activity-settings',{shareActivity:share.checked,externalGames:external.checked});dispatchEvent(new Event('repo-activity-refresh'));await loadState();if(revision===editorRevision)closeEditor();}catch(e){error(e,feedback);save.disabled=false;}};
  }catch(e){error(e,feedback);form.append(btn('Close',closeEditor));}
 }
 function paintRegisteredGames(){const box=editor.querySelector('[data-activity-registry]');if(!box)return;box.replaceChildren();for(const game of registeredGames){const row=el('div','rc-registered-game');row.append(el('span','',game.title));const remove=btn('Remove',null);remove.dataset.launcherActivityAction='remove';remove.dataset.activityGame=game.game;remove.setAttribute('aria-label','Remove '+game.title+' from detected games');row.append(remove);box.append(row);}}
 addEventListener('repo-registered-games',event=>{registeredGames=Array.isArray(event.detail)?event.detail.filter(g=>/^custom:[a-f0-9]{24}$/.test(g.game)&&typeof g.title==='string').slice(0,40):[];paintRegisteredGames();});
 function paintListeningCard(){
  if(!card.matches(':popover-open'))return;const content=card.querySelector('.rc-card-content');if(!content)return;
  content.querySelector('.rc-listening-card')?.remove();const person=data?.members.find(p=>p.username===card.dataset.profileUsername),listening=window.repoListening?.view(person?.listening);
  if(listening)content.insertBefore(listening,content.querySelector('.rc-profile-actions'));window.repoListening?.tick(card);
 }
 function paintMembers(){
  paintListeningCard();
  members.replaceChildren();paintRecentActivity();for(const role of ['Developer','Member']){const group=data.members.filter(m=>(m.role||'Member')===role);if(!group.length)continue;members.append(el('h3','rc-members-heading',`${role==='Developer'?'DEVELOPER':'MEMBERS'} — ${group.length}`));for(const m of group){const row=btn('',event=>profileCard(m.username,event),'rc-member'),avatar=portrait(m.display_name,m);row.replaceChildren();row.setAttribute('aria-label','View '+m.display_name+' profile card');row.dataset.voiceName=m.username;avatar.classList.toggle('is-online',!!m.online);const copy=el('span','rc-member-copy');copy.append(coloredName(el('span','rc-member-name',m.display_name),m.name_color));const activity=activityView(m.activity,true);if(activity)copy.append(activity);const listening=window.repoListening?.view(m.listening,true);if(listening)copy.append(listening);row.append(avatar,copy);if(m.role)row.append(el('span','rc-role',m.role));members.append(row);}}
  if(!data.members.length)members.append(el('p','','Members appear here when they visit.'));
  const settings=btn('',mySettings,'rc-account-settings','settings');settings.setAttribute('aria-label','Your settings');settings.title='Voice & profile settings';
  const me=data.members.find(m=>m.username===data.username),identity=btn('',event=>profileCard(data.username,event),'rc-self-profile'),copy=el('span','rc-self-copy');identity.setAttribute('aria-label','Your profile');identity.replaceChildren(portrait(me?.display_name||data.username,me||account.state.social?.profile));copy.append(coloredName(el('span','rc-self-name',me?.display_name||data.username),me?.name_color),el('span','rc-self-role',data.developer?'Developer':'Member'));identity.append(copy);
  const leave=btn('',()=>window.repoVoice?.leave(),'rc-self-leave');leave.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15c4-5 14-5 18 0l-2 4-4-2v-3M3 15l2 4 4-2v-3"/></svg>';leave.hidden=true;
  const controls=el('div','rc-self-controls');controls.append(btn('',()=>window.repoVoice?.toggleMute(),'rc-self-mic','mic'),btn('',()=>window.repoVoice?.toggleDeafen(),'rc-self-sound','sound'),settings,leave);
  self.dataset.voiceName=data.username;self.replaceChildren(identity,controls);selfActivity.replaceChildren();const activity=activityView(me?.activity);if(activity)selfActivity.append(activity);paintActivityClocks();paintAccountControls();paintSpeaking();
 }
 function fitBanner(node,img,s){node.style.setProperty('--rc-banner-height',s.height+'px');node.style.setProperty('--rc-banner-ratio',`1300 / ${s.height}`);img.style.objectPosition=`${s.x}% ${s.y}%`;img.style.transform=`scale(${s.zoom/100})`;img.style.transformOrigin=`${s.x}% ${s.y}%`;}
 async function loadState(){const result=await api('state');data=result;window.repoProfilePhotos?.sync(data.members);acceptTheme(data.appearance);voiceHeading.querySelector('span').textContent=voiceName();voiceHeading.setAttribute('aria-label','Join '+voiceName()+' voice');voiceSection.setAttribute('aria-label',voiceName()+' voice channel');voiceRename.hidden=!data.developer;paintVoice();dispatchEvent(new Event('repo-community-voice-name'));if(!data.channels.some(c=>c.id===channel))channel=data.channels[0]?.id||'general';paintChannels();paintMembers();rows=rows.map(m=>{const person=data.members.find(p=>p.username===m.sender);return person?{...m,display:person.display_name||m.sender,nameColor:person.name_color,role:person.role}:m;});paintMessages();}
 async function loadMessages(older=false){
  if(loading||!user||mode!=='community')return;loading=true;const selected=channel,re=channelEpoch,auth=epoch;
  try{const result=await api('messages?channel='+encodeURIComponent(selected)+(older&&rows.length?'&before='+rows[0].id:'')+(searchTerm?'&search='+encodeURIComponent(searchTerm):'')+(!older&&messageRevision!==null?'&revision='+encodeURIComponent(messageRevision):''));if(re!==channelEpoch)return;if(!older)typing?.update(result);if(result.unchanged){markChannelRead();return;}const newMessage=!older&&result.messages.some(m=>m.id>(rows.at(-1)?.id||0));if(!older)messageRevision=result.revision??null;
   if(!older&&!searchTerm){const previous=latestMessages.get(selected),last=Math.max(0,...result.messages.map(m=>m.id));const incoming=result.messages.filter(m=>m.id>(previous||0)&&!m.mine).at(-1);if(previous!==undefined&&incoming)window.repoMessaging?.messageSound('community:'+incoming.id);latestMessages.set(selected,Math.max(previous||0,last));}
   if(older){rows=[...result.messages,...rows.filter(m=>!result.messages.some(n=>m.id===n.id))];hasMore=result.hasMore;}else{const first=result.messages[0]?.id||0;rows=[...rows.filter(m=>m.id<first),...result.messages];if(rows.length<=50)hasMore=result.hasMore;}
   if(rows.length>500){rows=rows.slice(-500);hasMore=true;}paintMessages(older,newMessage);status.textContent='';markChannelRead();
  }catch(e){if(re===channelEpoch)error(e);}finally{if(auth===epoch&&re===channelEpoch){loading=false;markChannelRead();}}
 }
 function paintMessages(older=false,newMessage=false){
  const next=JSON.stringify([rows,hasMore,searchTerm,data?.developer,data?.members.map(m=>[m.username,m.avatar,m.photo_version])]);if(next===signature)return;signature=next;if(older)chatScroll?.pause();
  const near=log.scrollHeight-log.scrollTop-log.clientHeight<100,oldHeight=log.scrollHeight,oldTop=log.scrollTop;log.replaceChildren();
  if(hasMore){const more=btn('Earlier messages',()=>loadMessages(true),'rc-older');log.append(more);}
  if(!rows.length){const empty=el('div','rc-empty');empty.append(el('span','rc-empty-hash','#'),el('h3','',searchTerm?'No matching messages.':'Welcome to #'+(data?.channels.find(c=>c.id===channel)?.name||'general')),el('p','',searchTerm?'Try another word or clear your search.':'This is the beginning of the conversation. Make yourself at home.'));log.append(empty);}
  let day='',previous=null,previousArticle=null;for(const m of rows){const d=new Date(m.createdAt),label=d.toLocaleDateString([],{day:'numeric',month:'long',year:'numeric'}),grouped=!searchTerm&&previous?.sender===m.sender&&label===day&&m.createdAt>=previous.createdAt&&m.createdAt-previous.createdAt<300000;if(label!==day){if(d.toDateString()!==new Date().toDateString())log.append(el('div','rc-day',label));day=label;}
   const article=el('article','rc-message'+(grouped?' is-continuation':''));article.dataset.communityMessageId=m.id;article.dataset.communitySender=m.sender;article.setAttribute('aria-label',m.display+', '+d.toLocaleString());
   if(grouped){previousArticle.classList.add('has-continuation');const stamp=el('time','rc-group-time',d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));stamp.dateTime=d.toISOString();stamp.title=d.toLocaleString();article.append(stamp);}else article.append(portrait(m.display,data?.members.find(p=>p.username===m.sender)));
   const content=el('div','rc-message-content');if(!grouped){const meta=el('header','rc-message-meta');meta.append(coloredName(btn(m.display,event=>profileCard(m.sender,event),'rc-author'+(m.role?' is-developer':'')),m.nameColor));if(m.role)meta.append(el('span','rc-role',m.role));const time=el('time','',(d.toDateString()===new Date().toDateString()?'Today at ':'')+d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));time.dateTime=d.toISOString();time.title=d.toLocaleString();meta.append(time);content.append(meta);}const textNode=el('p','rc-message-text');window.repoChatExtras.renderText(textNode,m.text,'community:'+m.id);content.append(textNode);
   const reactions=el('div','rc-reactions');for(const r of m.reactions||[]){const b=btn('',()=>react(m,r.mine?null:r.emoji),'rc-reaction');b.replaceChildren(window.repoChatExtras.emote(r.emoji),el('span','',String(r.count)));b.setAttribute('aria-label',window.repoChatExtras.label(r.emoji)+' · '+r.count);b.title=window.repoChatExtras.label(r.emoji);b.setAttribute('aria-pressed',String(!!r.mine));reactions.append(b);}content.append(reactions);
   const actions=el('div','rc-message-actions'),add=btn('',()=>reactionPicker.choose(m,add),'rc-reaction-add');add.replaceChildren(window.repoChatExtras.emote('wibs-wave'));add.title='Add Wibs reaction';add.setAttribute('aria-label','Add Wibs reaction');add.setAttribute('aria-haspopup','dialog');actions.append(add);
   if(m.mine||data?.developer)actions.append(btn('Delete',async()=>{try{await api('delete',{id:m.id});rows=rows.filter(r=>r.id!==m.id);signature='';paintMessages();}catch(e){error(e);}},'rc-delete'));
   article.append(content,actions);log.append(article);previous=m;previousArticle=article;
  }
  if(older)log.scrollTop=oldTop+log.scrollHeight-oldHeight;else if(near){log.scrollTop=log.scrollHeight;chatScroll?.follow();}else log.scrollTop=oldTop;
 }
 async function react(m,emoji){try{await api('reaction',{id:m.id,emoji});await loadMessages();}catch(e){error(e);}}
 function paintSpeaking(){const speaking=window.repoVoice?.getState().speaking||[];for(const row of drawer.querySelectorAll('.rc-member[data-voice-name],.rc-voice-person[data-voice-name],.rc-self[data-voice-name]')){const active=speaking.includes(row.dataset.voiceName);row.classList.toggle('is-speaking',active);const avatar=row.querySelector('.rc-avatar');if(avatar)avatar.title=active?'Speaking':'';}}
 function paintAccountControls(){const s=window.repoVoice?.getState();if(!s)return;const leave=self.querySelector('.rc-self-leave');if(leave){leave.hidden=!s.callActive;leave.title=s.leaveLabel||'Leave call';leave.setAttribute('aria-label',leave.title);}for(const [selector,label,pressed,enabled]of [['.rc-self-mic',s.serverMuted||s.serverDeafened?'Server muted':s.muted?'Unmute':'Mute',s.muted,s.canMute],['.rc-self-sound',s.serverDeafened?'Server deafened':s.deafened?'Undeafen':'Deafen',s.deafened,s.canDeafen]]){const b=self.querySelector(selector);if(!b)continue;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(!!pressed));b.title=s.callActive?label:'Join voice to '+label.toLowerCase();b.disabled=!enabled;}}
 function paintVoice(){paintAccountControls();const s=window.repoVoice?.getState();if(!s)return;voiceMembers.replaceChildren();for(const m of s.community?.members||[]){const row=el('div','rc-voice-person');row.dataset.voiceName=m.name;row.tabIndex=0;row.setAttribute('aria-label',m.display+' in voice');row.append(portrait(m.display,data?.members.find(p=>p.username===m.name)),coloredName(el('span','rc-voice-name',data?.members.find(p=>p.username===m.name)?.display_name||m.display),data?.members.find(p=>p.username===m.name)?.name_color),el('small','',m.serverDeafened?'Deafened':m.serverMuted?'Server muted':m.muted?'Muted':''));voiceMembers.append(row);}const ban=s.community?.mine?.bannedUntil>Date.now()?s.community.mine.bannedUntil:0;voiceHeading.disabled=!s.available||s.callActive||!!ban;voiceHeading.classList.toggle('is-connected',s.currentKind==='community'&&s.callActive);voiceHeading.title=ban?'Temporarily banned from '+voiceName()+' voice':s.callActive?'Leave your current call before joining':s.available?'Click to join '+voiceName():'Voice is currently unavailable';voiceNotice.textContent=ban?'Voice access returns '+new Date(ban).toLocaleString():s.callActive||s.serviceError?'':!s.enabled?'Voice is connecting…':!s.available?'Voice is paused until the allowance renews.':'';voiceNotice.hidden=!voiceNotice.textContent;paintSpeaking();}
 function isReading(id=channel){return drawer.open&&drawer.dataset.workspaceView!=='wibsworth'&&!drawer.hasAttribute('data-wibs-opening')&&mode==='community'&&channel===id&&portalVisible&&!document.hidden&&!searchTerm&&log.scrollHeight-log.scrollTop-log.clientHeight<100;}
 function publishUnread(){window.repoMessaging?.setCommunityUnread([...channelInbox.values()].reduce((n,c)=>n+c.unread,0));if(data)paintChannels();}
 async function openChannel(id){window.repoMessaging.open();await loadState();if(data.channels.some(c=>c.id===id))selectChannel(id);}
 async function markChannelRead(){
  const through=rows.at(-1)?.id||0,selected=channel,auth=epoch,entry=channelInbox.get(selected);
  if(readingChannel||loading||!isReading()||!through||!entry||through<=entry.readThrough)return;
  readingChannel=true;
  try{const result=await api('read',{channel:selected,through});if(auth!==epoch)return;inboxRevision++;const current=channelInbox.get(selected);if(current){current.readThrough=Math.max(current.readThrough,result.readThrough);if(!current.lastMessage||current.lastMessage.id<=current.readThrough)current.unread=0;}publishUnread();lastInbox=0;}catch{}finally{if(auth===epoch)readingChannel=false;}
 }
 async function pollInbox(){
  if(inboxPolling||!user||pageSuspended)return;
  const take=window.repoMessaging?.takeCommunityInbox;
  const pending=take?.(user);
  if(take ? !pending : Date.now()-lastInbox<5000)return;
  inboxPolling=true;lastInbox=Date.now();const auth=epoch,revision=inboxRevision;
  try{
   // Older servers ignore the optional community flag. Keep their independent
   // endpoint, but never retry a stale or rejected identity.
   const shared=await pending;
   if(shared===false||auth!==epoch||pageSuspended||revision!==inboxRevision)return;
   const result=shared??await api('inbox');
   if(auth!==epoch||pageSuspended)return;if(revision!==inboxRevision){lastInbox=0;return;}
   channelInbox=new Map(result.channels.map(c=>[c.id,c]));
   for(const c of result.channels){const m=c.lastMessage,previous=latestMessages.get(c.id);if(m){if(inboxInitialized&&m.id>(previous||0))window.repoMessaging?.notifyCommunity({username:m.sender,display:m.display,channel:c.id,channelName:c.name,lastMessage:m});latestMessages.set(c.id,Math.max(previous||0,m.id));}}
   inboxInitialized=true;publishUnread();markChannelRead();
  }catch{}finally{if(auth===epoch)inboxPolling=false;}
 }
 log.addEventListener('scroll',markChannelRead);
 addEventListener('repo-background-messages',()=>{lastInbox=0;pollInbox();});
 addEventListener('online',()=>{lastInbox=0;pollInbox();});
 addEventListener('pagehide',()=>{pageSuspended=true;});
 addEventListener('pageshow',()=>{pageSuspended=false;lastInbox=0;pollInbox();});
 async function poll(force=false){
  if (polling || !user || pageSuspended || document.hidden || !portalVisible) return;
  if (!force && (!drawer.open || drawer.dataset.workspaceView==='wibsworth' || Date.now()-lastPoll<5000)) return;
  lastPoll=Date.now();
  polling=true;
  const e=epoch;
  try {
   if(force||Date.now()-lastState>30000){
    await loadState();
    if(e!==epoch)return;
    lastState=Date.now();
   }
   if(drawer.open && drawer.dataset.workspaceView!=='wibsworth' && mode==='community' &&
       !pageSuspended && !document.hidden && portalVisible) await loadMessages();
  }catch(err){if(e===epoch)error(err);}
  finally{if(e===epoch)polling=false;}
 }
 function editorBase(title){themePreview=null;paintTheme(savedTheme);closeCard();editorRevision++;editor.replaceChildren();editor.append(el('h2','',title));const form=el('form'),feedback=el('p','rc-editor-status');feedback.setAttribute('role','status');editor.append(form,feedback);editor.showModal();return{form,feedback};}
 function field(form,label,value,max=48){const wrap=el('label','rc-field'),i=el('input');i.value=value;i.maxLength=max;wrap.append(el('span','',label),i);form.append(wrap);return i;}
 function actions(form,label='Save changes'){const row=el('div','rc-editor-actions'),save=btn(label,null,'rc-primary');save.type='submit';row.append(btn('Cancel',closeEditor),save);form.append(row);return save;}
 function editChannel(c){if(!data?.developer)return;const {form,feedback}=editorBase(c?'Edit text channel':'Create text channel'),name=field(form,'Channel name',c?.name||'',32),save=actions(form);form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await api('channel',{id:c?.id,name:name.value});await loadState();closeEditor();}catch(e){error(e,feedback);}finally{save.disabled=false;}};name.focus();}
 function editVoiceName(){if(!data?.developer)return;const {form,feedback}=editorBase('Rename voice channel'),name=field(form,'Voice channel name',voiceName(),32),save=actions(form);form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await api('voice-name',{name:name.value});await loadState();closeEditor();}catch(e){error(e,feedback);}finally{save.disabled=false;}};name.focus();}
 function editSettings(profile=null){
  if(!profile)return;const original={...profile.settings},s={...original,title:profile.display};const {form,feedback}=editorBase('Edit Wibs profile');
  const photoEditor=window.repoProfilePhotos?.editor(form,profile,feedback);
  const title=field(form,'Wibs display name',s.title,32);const preview=el('div','rc-banner rc-banner-preview'),img=el('img','rc-banner-image');img.alt='Banner preview';const source=profile.bannerURL;img.hidden=!source;if(source)img.src=source;const text=el('h3','rc-preview-title',s.title);preview.append(img,text);form.append(preview);fitBanner(preview,img,s);title.oninput=()=>{text.textContent=title.value;};
  let bio,colors,nameColor=profile?.nameColor||null,draftTheme={...savedTheme}; if(profile){
   colors={background:profile.colors?.background||'#14231b',accent:profile.colors?.accent||'#b5d39c'};
   const bioWrap=el('label','rc-field');bio=el('textarea');bio.rows=3;bio.maxLength=300;bio.value=profile.bio||'';bioWrap.append(el('span','','Wibs bio'),bio);form.insertBefore(bioWrap,preview);
   const colourFields=el('div','rc-profile-colors');for(const [key,label]of [['background','Profile colour'],['accent','Accent colour']]){const wrap=el('label','rc-field'),input=el('input');input.type='color';input.value=colors[key];input.setAttribute('aria-label',label);input.oninput=()=>{colors[key]=input.value;profileColors(preview,colors);};wrap.append(el('span','',label),input);colourFields.append(wrap);}form.insertBefore(colourFields,preview);preview.classList.add('rc-profile-color-preview');profileColors(preview,colors);
   const nameFields=el('div','rc-name-colour'),nameLabel=el('label','rc-field'),nameInput=el('input');nameInput.type='color';nameInput.value=nameColor||(profile.role?'#f0de55':'#8ad9e7');nameInput.setAttribute('aria-label','Name colour');
   const nameSample=el('strong','rc-name-sample',profile.display),resetName=btn('Use role colour',()=>{nameColor=null;nameSample.style.removeProperty('--name-color');nameSample.classList.remove('has-name-color');nameInput.value=profile.role?'#f0de55':'#8ad9e7';},'rc-colour-reset');coloredName(nameSample,nameColor);nameInput.oninput=()=>{nameColor=nameInput.value;coloredName(nameSample,nameColor);};nameLabel.append(el('span','','Name colour'),nameInput);nameFields.append(nameLabel,nameSample,resetName);form.insertBefore(nameFields,preview);
   const theme=el('section','rc-theme-settings');theme.setAttribute('aria-label','Wibs theme');theme.append(el('h3','','Wibs theme'),el('p','','Your personal colours for Wibs. Saved with your account.'));
   const presets=[['Forest','#0c1913','#b5d39c'],['Midnight','#101827','#a9c5fa'],['Charcoal','#1b1c22','#c1baff'],['Plum','#231827','#e0b6ec'],['Rose','#281c22','#edb7c4'],['Daylight','#f1eee6','#566c50']],swatches=el('div','rc-theme-presets');
   const themeInputs={},updateTheme=()=>{themePreview={...draftTheme};paintTheme(themePreview);for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.background===draftTheme.background&&b.dataset.accent===draftTheme.accent));for(const [key,i]of Object.entries(themeInputs))i.value=draftTheme[key];};
   for(const [label,background,accent]of presets){const b=btn(label,()=>{draftTheme={background,accent};updateTheme();},'rc-theme-swatch');b.dataset.background=background;b.dataset.accent=accent;b.style.setProperty('--swatch-bg',background);b.style.setProperty('--swatch-accent',accent);b.setAttribute('aria-pressed',String(background===draftTheme.background&&accent===draftTheme.accent));swatches.append(b);}theme.append(swatches);
   const custom=el('div','rc-profile-colors');for(const [key,label]of [['background','Wibs background'],['accent','Wibs accent']]){const wrap=el('label','rc-field'),i=el('input');i.type='color';i.value=draftTheme[key];i.setAttribute('aria-label',label);i.oninput=()=>{draftTheme[key]=i.value;updateTheme();};themeInputs[key]=i;wrap.append(el('span','',label),i);custom.append(wrap);}theme.append(custom);form.append(theme);
   form.insertBefore(el('p','rc-profile-edit-note','Your Wibs name and bio are separate from your Repo Company account.'),preview);
  }
  const upload=el('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp,image/gif';upload.setAttribute('aria-label','Upload profile banner');const fileLabel=el('label','rc-field');fileLabel.append(el('span','','Profile banner image or GIF'),upload,el('small','','One banner · PNG, JPG, WebP or GIF · up to 1 MB'));form.append(fileLabel);
  let pending=undefined,decoding=false,fileRevision=0;const revision=editorRevision;
  upload.onchange=async()=>{const fileToken=++fileRevision;const valid=()=>revision===editorRevision&&fileToken===fileRevision&&editor.open;const file=upload.files[0];if(!file)return;if(file.size>1048576){feedback.textContent='Choose a file up to 1 MB.';upload.value='';return;}decoding=true;save.disabled=true;try{const raw=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});if(!valid())return;const probe=new Image();probe.src=raw;await probe.decode();if(!valid())return;if(probe.naturalWidth*probe.naturalHeight>40000000)throw Error('Choose an image below 40 megapixels.');pending=raw.split(',')[1];if(editURL)URL.revokeObjectURL(editURL);editURL=URL.createObjectURL(file);img.src=editURL;img.hidden=false;feedback.textContent='Preview ready. Save to publish this banner.';}catch(e){if(valid())feedback.textContent=e.message||'That image could not be opened.';}finally{if(valid()){decoding=false;save.disabled=false;}}};
  form.append(btn('Remove banner',()=>{pending=null;img.hidden=true;upload.value='';},'rc-remove-banner'));
  for(const [key,label,min,max,suffix]of [['height','Banner height',140,360,'px'],['zoom','Zoom',100,250,'%'],['x','Horizontal position',0,100,'%'],['y','Vertical position',0,100,'%']]){const wrap=el('label','rc-slider'),range=el('input'),out=el('output','',s[key]+suffix);range.type='range';range.min=min;range.max=max;range.value=s[key];range.setAttribute('aria-label',label);range.oninput=()=>{s[key]=Number(range.value);out.textContent=s[key]+suffix;fitBanner(preview,img,s);};wrap.append(el('span','',label),range,out);form.append(wrap);}
  form.append(btn('Edit account avatar',()=>openFullProfile(profile.username),'rc-manage-roles'),btn('Account & privacy settings',()=>openAccount('settings'),'rc-manage-roles'));const save=actions(form);
  form.onsubmit=async e=>{e.preventDefault();if(decoding)return;save.disabled=true;try{await photoEditor?.save(api);if(profile)await api('profile-details',{display:title.value,bio:bio.value,...colors,nameColor,theme:draftTheme});if(pending!==undefined)await api('profile-banner',{data:pending});await api('profile-settings',{title:title.value,height:s.height,zoom:s.zoom,x:s.x,y:s.y});await loadState();if(revision===editorRevision)closeEditor();}catch(e){if(revision===editorRevision)error(e,feedback);}finally{save.disabled=false;}};
 }
 function manageCommunity(){if(!data?.developer)return;const {form}=editorBase('Community management');form.append(btn('Manage Developer access',editRoles,'rc-manage-roles'),btn('Manage voice restrictions',editVoiceRestrictions,'rc-manage-roles'),btn('Done',closeEditor,'rc-manage-roles'));}
 function editVoiceRestrictions(){
  if(!data?.developer)return;
  const {form,feedback}=editorBase('Voice restrictions'),revision=editorRevision,restrictions=window.repoVoice?.getState().community?.restrictions||[];
  form.append(el('p','','Restrictions apply to '+voiceName()+' voice.'));
  for(const r of restrictions){
   const row=el('div','rc-voice-restriction');row.append(el('strong','',r.display||r.name));
   const remove=(label,action,options={})=>{const button=btn(label,async()=>{button.disabled=true;try{await window.repoVoice.moderate(r.name,action,options);if(revision===editorRevision){closeEditor();editVoiceRestrictions();}}catch(err){if(revision===editorRevision)error(err,feedback);}finally{button.disabled=false;}});button.disabled=r.name===data.username;row.append(button);};
   if(r.serverMuted)remove('Remove server mute','mute',{enabled:false});
   if(r.serverDeafened)remove('Remove server deafen','deafen',{enabled:false});
   if(r.bannedUntil>Date.now()){row.append(el('p','','Banned until '+new Date(r.bannedUntil).toLocaleString()));remove('Remove voice ban','unban');}
   if(r.name===data.username)row.append(el('p','','Another Developer can lift your restriction.'));
   form.append(row);
  }
  if(!restrictions.length)form.append(el('p','','No active voice restrictions.'));form.append(btn('Close',closeEditor));
 }
 function editRoles(){if(!data?.developer)return;const {form,feedback}=editorBase('Developer access');form.append(el('p','','Developers can manage channels, voice moderation and Developer access.'));const list=el('div','rc-role-list');for(const person of data.developers){const row=el('div');row.append(el('span','',person.display_name||person.username));if(person.username!==data.username)row.append(btn('Remove role',async()=>{try{await api('role',{username:person.username,enabled:false});await loadState();closeEditor();editRoles();}catch(e){error(e,feedback);}}));list.append(row);}form.append(list);const name=field(form,'Repo Company username','',16),save=actions(form,'Grant Developer role');form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await api('role',{username:name.value.trim(),enabled:true});await loadState();closeEditor();editRoles();}catch(e){error(e,feedback);}finally{save.disabled=false;}};}
 addEventListener('repo-account-state',()=>{const next=account.state.user?.id||null;if(next!==user){typing?.accountChanged();epoch++;channelEpoch++;controllers.forEach(c=>c.abort());reactionPicker.clear();gifPicker.clear();gifKeys.clear();latestMessages.clear();channelInbox.clear();inboxPolling=inboxInitialized=readingChannel=false;lastInbox=0;inboxRevision++;user=next;window.repoMessaging?.setCommunityUnread(0);savedTheme=cachedTheme();themePreview=null;paintTheme(savedTheme);voiceRename.hidden=true;data=null;rows=[];drafts.clear();draftKeys.clear();input.value='';sending=loading=polling=false;input.disabled=send.disabled=gifButton.disabled=false;lastState=lastPoll=0;messageRevision=null;signature='';members.replaceChildren();channelList.replaceChildren();self.replaceChildren();log.replaceChildren();closeCard();closeEditor();rename.hidden=addChannel.hidden=true;status.textContent='';}});
 addEventListener('repo-voice-state',paintVoice);addEventListener('repo-voice-speaking',paintSpeaking);addEventListener('repo-messaging-state',()=>{if(drawer.open)poll();});
 function syncVisibility(){
  const visible = !document.hidden && portalVisible;
  drawer.classList.toggle('rc-ambient-paused',!visible);
  if (visible && drawer.open && drawer.dataset.workspaceView!=='wibsworth') poll(true);
 }
 document.addEventListener('visibilitychange',syncVisibility);
 addEventListener('repo-launcher-portal-visibility',e=>{
  portalVisible=e.detail?.visible!==false;
  syncVisibility();
 });
 addEventListener('repo-profile-picture',()=>{if(user&&drawer.open)loadState().catch(()=>{});});
 window.repoCommunity=Object.freeze({show,voiceName,openChannel,isReading,pollInbox,refresh:()=>poll(true)});
 paintVoice();
 show('community');
 // Keep notifications alive when a game covers the portal. Skip hidden UI work.
 setInterval(()=>{
  pollInbox();
  if(pageSuspended || !drawer.open || document.hidden || !portalVisible || drawer.dataset.workspaceView==='wibsworth')return;
  poll();
  paintActivityClocks();
 },1000);
 pollInbox();
})();

;
// repo-panel-resize.js
// Local layout preferences only; resizing never remounts chat or call media.
(() => {
 'use strict';
 const drawer=document.getElementById('repo-messages'),layout=drawer?.querySelector('.rc-layout'),below=drawer?.querySelector('.rc-below'),center=drawer?.querySelector('.rc-center'),stage=drawer?.querySelector('.repo-call-stage');
 if(!layout||!below||!center||!stage)return;
 const key='wibs-panel-sizes-v1',clamp=(n,min,max)=>Math.max(min,Math.min(max,n));let saved={},drag=null,frame=0;
 try{const value=JSON.parse(localStorage.getItem(key)||'{}');for(const name of ['left','right','voice','screen'])if(Number.isFinite(value?.[name]))saved[name]=value[name];}catch{}
 const persist=()=>{try{localStorage.setItem(key,JSON.stringify(saved));}catch{}};
 const mode=()=>stage.querySelector('.repo-screen-viewer,.repo-camera-tile')?'screen':'voice';
 function separator(name,orientation,parent){const node=document.createElement('div');node.className='repo-panel-divider';node.dataset.resize=name;node.tabIndex=0;node.setAttribute('role','separator');node.setAttribute('aria-label',name==='left'?'Resize channels sidebar':name==='right'?'Resize activity and members':'Resize call area');node.setAttribute('aria-orientation',orientation);parent.append(node);return node;}
 const left=separator('left','vertical',layout),right=separator('right','vertical',below),call=separator('call','horizontal',stage);
 function metrics(){
  const width=layout.clientWidth,hasRight=innerWidth>960,leftDefault=innerWidth<=1100?226:innerWidth>=1600?300:260,rightDefault=innerWidth<=1100?226:innerWidth>=1600?310:274;
  const rightWidth=hasRight?clamp(saved.right??rightDefault,220,Math.min(480,width-540)):0;
  const leftMax=Math.max(220,Math.min(480,width-320-rightWidth)),leftWidth=clamp(saved.left??leftDefault,220,leftMax);
  const rightMax=Math.max(220,Math.min(480,width-leftWidth-320));
  const cssMax=parseFloat(getComputedStyle(stage).maxHeight);
  const callMax=Math.max(130,Math.min(center.clientHeight-180,Number.isFinite(cssMax)?cssMax:Infinity)),callMin=Math.min(mode()==='screen'?240:190,callMax);
  return {width,hasRight,leftWidth,rightWidth,leftMax,rightMax,callMin,callMax};
 }
 function aria(node,value,min,max){node.setAttribute('aria-valuenow',Math.round(value));node.setAttribute('aria-valuemin',Math.round(min));node.setAttribute('aria-valuemax',Math.round(max));node.setAttribute('aria-valuetext',Math.round(value)+' pixels');}
 function apply(){
  frame=0;if(!drawer.open||!layout.clientWidth)return;
  const m=metrics();left.hidden=innerWidth<=640;right.hidden=!m.hasRight;
  if(innerWidth>640){layout.style.setProperty('--wibs-sidebar-width',m.leftWidth+'px');left.style.left=(m.leftWidth-4)+'px';}
  if(m.hasRight){below.style.setProperty('--wibs-members-width',m.rightWidth+'px');right.style.right=(m.rightWidth-4)+'px';}
  aria(left,m.leftWidth,220,m.leftMax);aria(right,m.rightWidth,220,m.rightMax);
  const preference=saved[mode()];stage.dataset.resized=String(Number.isFinite(preference));
  if(Number.isFinite(preference))stage.style.setProperty('--wibs-call-height',clamp(preference,m.callMin,m.callMax)+'px');
  else stage.style.removeProperty('--wibs-call-height');
  call.hidden=stage.hidden||stage.classList.contains('is-collapsed');
  aria(call,stage.getBoundingClientRect().height,m.callMin,m.callMax);
 }
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(apply);};
 function value(name){return name==='left'?layout.querySelector('.rc-sidebar').getBoundingClientRect().width:name==='right'?below.querySelector('.rc-members').getBoundingClientRect().width:stage.getBoundingClientRect().height;}
 function set(name,size){const m=metrics(),property=name==='call'?mode():name;const min=name==='call'?m.callMin:220,max=name==='left'?m.leftMax:name==='right'?m.rightMax:m.callMax;saved[property]=clamp(size,min,max);apply();}
 function finish(){if(!drag)return;const old=drag;drag=null;old.node.classList.remove('is-dragging');delete drawer.dataset.resizing;if(old.node.hasPointerCapture(old.id))old.node.releasePointerCapture(old.id);persist();}
 for(const node of [left,right,call]){
  const name=node.dataset.resize;
  node.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();finish();drag={node,id:event.pointerId,start:name==='call'?event.clientY:event.clientX,size:value(name)};node.setPointerCapture(event.pointerId);node.classList.add('is-dragging');drawer.dataset.resizing=name==='call'?'row':'column';node.focus({preventScroll:true});});
  node.addEventListener('pointermove',event=>{if(!drag||drag.node!==node||drag.id!==event.pointerId)return;const delta=(name==='call'?event.clientY:event.clientX)-drag.start;set(name,drag.size+(name==='right'?-delta:delta));});
  node.addEventListener('pointerup',finish);node.addEventListener('pointercancel',finish);node.addEventListener('lostpointercapture',finish);
  node.addEventListener('dblclick',()=>{delete saved[name==='call'?mode():name];persist();apply();});
  node.addEventListener('keydown',event=>{
   const arrows=name==='call'?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight'];
   if(event.key==='Enter'){delete saved[name==='call'?mode():name];persist();apply();event.preventDefault();return;}
   if(!arrows.includes(event.key))return;event.preventDefault();
   const direction=(event.key===arrows[1]?1:-1)*(name==='right'?-1:1);set(name,value(name)+direction*(event.shiftKey?40:10));persist();
  });
 }
 addEventListener('blur',finish);addEventListener('resize',()=>{finish();schedule();});drawer.addEventListener('close',finish);
 new ResizeObserver(schedule).observe(center);new ResizeObserver(schedule).observe(layout);
 new MutationObserver(schedule).observe(drawer,{attributes:true,attributeFilter:['open']});
 new MutationObserver(schedule).observe(stage,{attributes:true,attributeFilter:['hidden','class']});
 const media=stage.querySelector('.repo-call-stage-media');if(media)new MutationObserver(schedule).observe(media,{attributes:true,attributeFilter:['hidden']});
 const content=stage.querySelector('.repo-call-stage-content');if(content)new MutationObserver(schedule).observe(content,{childList:true,subtree:true});
 schedule();
})();

;
// repo-reparty-intro.js
'use strict';
// Reparty Afterglow. The launcher also ships the icon and hover part of this file.
(()=>{
 const clamp=v=>Math.min(1,Math.max(0,v)),fraction=(t,a,b)=>clamp((t-a)/(b-a)),ease=(t,a,b)=>{const x=fraction(t,a,b);return x*x*x*(x*(x*6-15)+10)},fade=(t,a,b,c)=>ease(t,a,b)*(1-ease(t,b,c)),out=(t,a,b)=>1-(1-fraction(t,a,b))**4;
 const find=(target,key)=>target.querySelector('.'+key);
 const stroke=(d,c,w,o)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round"/>`;
 let count=0;
 function logo(size=36,animated=true,token='ag'+(++count)){
  const small=size<=26,full=size>42;
  const shade=(name,x,y,w,h,stops)=>`<linearGradient id="@${name}" x1="${x}" y1="${y}" x2="${w}" y2="${h}">`+stops.map(([loc,c,a=1])=>`<stop offset="${loc}" stop-color="#${c}" stop-opacity="${a}"/>`).join('')+'</linearGradient>';
  const violet=shade('v',.08,0,.78,1,[[0,'e2d9ff'],[.26,'c5adff'],[.56,'a58aff'],[.82,'8565f4'],[1,'7057d2']]);
  const blue=shade('b',.88,0,.23,1,[[0,'b6fcff'],[.23,'74e8fa'],[.52,'4ecbf9'],[.8,'419ef1'],[1,'4469d3']]);
  const pearl=shade('p',.16,0,.8,.9,[[0,'ffffff',.56],[.36,'f1f2ff',.21],[.66,'b9edff',.12],[1,'ecfbff',.46]]);
  const light=shade('shine',0,0,1,0,[[0,'ffffff',0],[.32,'fff8ff',.13],[.55,'ffffff',.73],[.6,'fcfeff',.52],[.72,'defaff',.25],[1,'ffffff',0]]);
  const fold=shade('fold',0,0,1,.04,[[0,'f8faff',.25],[.08,'f0f7ff',.05],[.24,'dac6ff',0],[1,'fdfaff',0]]);
  const left='M64 36.3C46 36.3 30.3 32 16.1 27.1C11.9 25.6 9 27.5 9 32.3V82C9 95 13.6 100.8 24.2 103L64 110Z';
  const right='M64 36.3C82 36.3 97.7 32 111.9 27.1C116.1 25.6 119 27.5 119 32.3V82C119 95 114.4 100.8 103.8 103L64 110C53.6 90 51.9 61.2 64 36.3Z';
  const observer=(x,n)=>{
   const r=small?16.25:15.35,cy=small?79.8:79.6;
   const start=cy+r-.75;
   return `<g class="ag-person${n}" fill="black"><circle cx="${x}" cy="${cy}" r="${r}"/><path d="M${x-24} 141V114C${x-24} 102 ${x-13} ${start} ${x} ${start}C${x+13} ${start} ${x+24} 102 ${x+24} 114V141Z"/></g>`;
  };
  const figures=observer(small?41:41.55,0)+observer(small?87:86.45,1);
  const clip=`<clipPath id="@l"><path d="${left}"/></clipPath><clipPath id="@r"><path d="${right}"/></clipPath>`;
  const mask=`<mask id="@view" x="-30" y="-30" width="200" height="200" maskUnits="userSpaceOnUse"><rect x="-30" y="-30" width="200" height="200" fill="white"/>${figures}</mask>`;
  const ref=i=>`url(#@${i})`;
  const polish=`<path d="M5 24Q19 53 56.7 57.5Q99 61.5 123 26V10H5Z" fill="${ref('p')}" opacity="${small?.62:.95}"/>`;
  const edges=stroke("M10.25 30C12 25.6 15 27.4 19 28.7C46 38.2 79 41.3 110.5 28.1Q117 25.8 118 30","#fff",1.25,.63)+stroke('M9.5 33V81Q9.5 95 16.3 99M118.5 33V81Q118.5 95 112.2 99','#ffffff',.82,.44);
  const wing=(ix,d,id,col)=>{
   const trim=full?`<path d="M0 5H128V133H0Z" fill="${ix?ref('fold'):'none'}" opacity=".92"/>`+edges:'';
   const hair=full&&ix?stroke('M64 36.8C52 61.2 54 90 64.4 109','#ebf7ff',.87,.56):'';
   return `<g class="ag-wing${ix}"><path d="${d}" fill="${ref(col)}"/><g clip-path="${ref(id)}">${polish}${trim}${hair}</g></g>`;
  };
  const shine=animated?`<g clip-path="${ref("h")}"><g class="ag-sheen" opacity="0" transform="translate(-141 0)"><rect x="0" y="10" width="52" height="126" fill="${ref('shine')}" transform="skewX(-21)"/></g></g>`:'';
  const beam=animated?`<clipPath id="@h"><path d="${left}"/><path d="${right}"/></clipPath>`+light:'';
  const mark=`<g mask="${ref('view')}">${wing(0,left,'l','v')}${wing(1,right,'r','b')}${shine}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128" class="ag-logo" aria-label="Reparty" role="img"><defs>${violet}${blue}${pearl}${full?fold:''}${clip}${mask}${beam}</defs><g transform="${small?'translate(-2.4 -2.4) scale(1.0375)':'translate(0 0)'}"><g class="ag-core">${mark}</g></g></svg>`.replaceAll('@',token+'-');
 }
 const setMatrix=(move,el,sx,sy,skew,x=64,y=65,dx=0,dy=0)=>{
  move(el,`translate(${(x*(1-sx)+dx)*100/128}%,${(y*(1-sy)-skew*x+dy)*100/128}%) matrix(${sx},${skew},0,${sy},0,0)`);
 };
 function rig(node){
  const core=find(node,'ag-core'),wings=[find(node,'ag-wing0'),find(node,'ag-wing1')],people=[find(node,'ag-person0'),find(node,'ag-person1')],sheen=find(node,'ag-sheen'),halo=find(node,'ag-halo');
  return function draw(ms,opening,move,show){
   const t=ms;
   const breathe=opening?0:fade(t,0,142,450);
   const lift=opening?out(t,215,805):1;
   const scale=opening?.77+.23*lift:1+.067*breathe;
   setMatrix(move,core,scale,scale,0,64,64,0,opening?(1-lift)*5:-1.35*breathe);
   show(core,opening?ease(t,176,331):1);
   if(halo){show(halo,.88*fade(t,0,133,434));move(halo,`scale(${1+.16*breathe})`)}
   for(let k=0;k<2;k++){
    const local=t-k*(opening?22:18),sign=k?1:-1;
    const open=opening?1-(1-fraction(local,222,684))**1.93:1;
    const angle=1.52*(1-open);
    const w=Math.cos(angle),turn=Math.sin(angle);
    const v=opening?0:fade(local,0,145,430);
    setMatrix(move,wings[k],.036+.964*w+.035*v,1-.245*turn+.018*v,sign*(.181*turn-.049*v),64,66,0,0);
    const reveal=opening?out(t-43*k,592,924):1;
    const stretch=opening?0:fade(t-17*k,37,184,410);
    move(people[k],`translate(${-.6*sign*stretch*100/128}%,${(42*(1-reveal)-.86*stretch)*100/128}%)`);
   }
   const scan=fraction(t,opening?662:38,opening?1110:416);
   move(sheen,`translateX(${(207*scan-35)*100/128}%)`);
   show(sheen,(opening?.79:.94)*Math.sin(Math.PI*scan)**1.12);
  };
 }
 // Sample a short, bounded set of keyframes only when the user requests motion.
 // SVG units are normalized against the 128x128 viewBox, including the mask.
 function tracks(draw,ms,rate=40){
  const frames=new Map(),total=Math.ceil(ms*rate/1000);
  function write(el,property,value){
   let item=frames.get(el);
   if(!item){item={};frames.set(el,item)}
   (item[property]??=[]).push(value);
  }
  const move=(node,value)=>write(node,'transform',value);
  const show=(node,value)=>write(node,'opacity',clamp(value).toFixed(4));
  const animations=[];
  for(let i=0;i<=total;i++)draw(ms*i/total,move,show);
  try{
   for(const [el,props] of frames){
    for(const [property,values] of Object.entries(props)){
     if(values.length!==total+1)throw Error('Afterglow track length');
     if(values.every(v=>v===values[0])){
      el.style[property]=values[0];
      delete props[property];
     }
    }
    if(Object.keys(props).length)animations.push(el.animate(props,{duration:ms,fill:'both'}));
   }
   return animations;
  }catch(error){
   animations.forEach(a=>a.cancel());throw error;
  }
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const activeHover=new Set();
 const hidden=()=>document.hidden||document.documentElement.dataset.repoPortalVisible==='false';
 function cancelHovers(){for(const stop of activeHover)stop()}
 document.addEventListener('visibilitychange',()=>{if(hidden())cancelHovers()});
 document.addEventListener('repo-workspace-view',cancelHovers);
 window.addEventListener('repo-launcher-portal-visibility',()=>{if(hidden())cancelHovers()});
 reduced.addEventListener('change',()=>{if(reduced.matches)cancelHovers()});
 const iconSheet=new CSSStyleSheet();
 iconSheet.replaceSync(`
  :host{display:block;position:relative;isolation:isolate;overflow:visible;pointer-events:none;line-height:0}
  .ag-logo{width:100%;height:100%;overflow:visible;display:block}
  .ag-halo{position:absolute;inset:-32%;z-index:-1;opacity:0;background:radial-gradient(ellipse closest-side at 39% 51%,#896aff6b,transparent),radial-gradient(ellipse closest-side at 65% 48%,#67dfff4f,transparent)}
  svg g{transform-origin:0 0;transform-box:view-box}
 `);
 function mount(host,size=host.classList.contains('ws-rp-mascot')?66:34){
  if(host.shadowRoot)return;
  const trigger=host.closest('button,a')||host;
  const root=host.attachShadow({mode:'open'});
  root.adoptedStyleSheets=[iconSheet];
  root.innerHTML='<span class="ag-halo"></span>'+logo(size);
  root.querySelector('svg').setAttribute('aria-hidden','true');
  host.style.translate='none';
  if(trigger===host)host.style.pointerEvents='auto';
  const draw=rig(root);
  let pending=null;
  function stop(){
   if(!pending)return;
   const current=pending;pending=null;
   current.forEach(a=>a.cancel());
   activeHover.delete(stop);host.dataset.animating='false';
  }
  function wake(){
   if(pending||reduced.matches||hidden()||!host.isConnected||host.closest('dialog:not([open])'))return;
   pending=tracks((t,m,s)=>draw(t,false,m,s),450);
   activeHover.add(stop);host.dataset.animating='true';
   pending[0].onfinish=stop;
   pending[0].oncancel=stop;
  }
  host.dataset.animating='false';
  trigger.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')wake()});
  trigger.addEventListener('focus',()=>{if(trigger.matches(':focus-visible'))wake()});
  trigger.addEventListener('click',stop);
 }
 window.repoRepartyHover={mount};
 // Room entrance only.
 function title(){
  return '<div class="ag-name name" aria-label="Reparty"><span aria-hidden="true">'+[...'Reparty'].map(c=>`<i>${c}</i>`).join('')+'</span></div>';
 }
 function curtain(){
  return `<div class="ag-curtain stage" aria-hidden="true"><div class="ag-aurora"></div><div class="ag-drape"><div class="ag-beam"></div></div><div class="ag-slit"></div><div class="ag-flare"></div><div class="ag-lock"><div class="ag-glyph">${logo(512)}</div>${title()}</div></div>`;
 }
 function sequence(host){
  const stage=find(host,'ag-curtain'),mark=find(stage,'ag-glyph'),name=find(stage,'ag-name'),aurora=find(stage,'ag-aurora'),lock=find(stage,'ag-lock');
  const line=find(stage,'ag-slit'),flare=find(stage,'ag-flare'),ribbon=find(stage,'ag-drape'),beam=find(stage,'ag-beam'),letters=[...name.querySelectorAll('i')],draw=rig(mark);
  return (ms,move,show)=>{
   const t=ms,slide=out(t,230,1500);
   show(stage,1-ease(t,1290,1550));
   const flash=fade(t,83,244,526),burn=fade(t,183,594,1540);
   show(aurora,.24+.74*burn);move(aurora,`scale(${.58+.52*slide}) translateY(${2*burn}%)`);
   show(line,flash*.9);move(line,`scaleX(${.035+out(t,84,648)})`);
   show(flare,flash*.91);move(flare,`scale(${.3+1.37*out(t,88,632)},${.55+2.1*flash})`);
   const pulse=fade(t,235,988,1510);
   show(ribbon, ease(t,215,957)*(.72+.26*pulse));
   move(ribbon,`translate3d(${(-2.5+4*fraction(t,140,1550)).toFixed(3)}%,${24*(1-slide)}%,0)`);
   const glide=fraction(t,265,1540);
   move(beam,`translate3d(${(glide*181-65).toFixed(3)}%,0,0)`);show(beam,pulse*.83);
   const travel=1-ease(t,587,1000),exit=ease(t,1222,1422);
   show(lock,1-exit);
   move(lock,`translateY(${travel*13-3*exit}%) scale(${1+.04*exit})`);
   draw(t,true,move,show);
   for(let i=0;i<letters.length;i++){
    const u=t-i*13,first=out(u,839,1163);
    show(letters[i],ease(u,834,1012));
    move(letters[i],`translateY(${.31*(1-first)}em)`);
   }
  };
 }

 // Keep the one-time introduction outside the room iframe. Its media session,
 // queue and shortcuts remain mounted throughout the transition.
 const stageSheet=new CSSStyleSheet();
 stageSheet.replaceSync(`:host{position:absolute;inset:0;outline:0;z-index:1000;display:block;isolation:isolate;overflow:hidden;--silk:url("/account-assets/toolshed/afterglow.webp");--silk-wide:url("/account-assets/toolshed/afterglow-wide.webp")}
svg g{transform-box:view-box;transform-origin:0 0}
.ag-logo{display:block;width:100%;height:100%;overflow:visible;pointer-events:none}
.ag-name{margin-top:-1.1cqh;font:730 min(12.8cqw,9cqh,78px)/1.24 'Reparty Manrope',Manrope,'Segoe UI',sans-serif;letter-spacing:-.055em;color:#f5f6ff;white-space:nowrap;position:relative}
.ag-name span{display:inline-flex;align-items:baseline}
.ag-name i{display:inline-block;font-style:normal}
.ag-curtain{position:absolute;inset:0;isolation:isolate;overflow:hidden;container-type:size;background:radial-gradient(ellipse 82% 73% at 50% 53%,#0f1c36 0%,#090e22 29%,#040915 62%,#02040a 100%);display:grid;place-items:center;pointer-events:none}
.ag-lock{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;margin-top:-7cqh}
.ag-glyph{position:relative;width:min(42.5cqw,32.5cqh,275px);aspect-ratio:1}
.ag-aurora,.ag-drape,.ag-slit,.ag-flare{position:absolute;pointer-events:none}
.ag-aurora{inset:-7%;background:radial-gradient(ellipse 25% 37% at 40% 43%,#7057e637,transparent),radial-gradient(ellipse 21% 31% at 62% 44%,#05b5ef2d,transparent)}
.ag-slit{top:46%;width:min(82%,720px);height:1px;opacity:0;background:linear-gradient(90deg,transparent,#9f84ff 26%,#f7fcff 50%,#74ddff 71%,transparent);box-shadow:0 0 12px #9e9aff75}
.ag-flare{top:46%;width:55%;height:12%;translate:0 -50%;background:radial-gradient(ellipse closest-side,#f3fcff 0%,#88cbffa1 4%,#9977ff3b 20%,transparent 76%);opacity:0}
.ag-drape{inset:auto -6% -1%;height:min(37cqh,62cqw);background-image:var(--silk);background-size:100% 100%;mix-blend-mode:screen;mask-image:linear-gradient(transparent,#000 15%);overflow:hidden}
.ag-beam{position:absolute;height:100%;width:66%;left:0;top:0;background:linear-gradient(110deg,#000 10%,#292639 37%,#8d8695 54%,#28283a 67%,#000 87%);mix-blend-mode:color-dodge}
@container (aspect-ratio > 1/1){
 .ag-drape{background-image:var(--silk-wide);height:39cqh}
 .ag-lock{margin-top:-8cqh}
}
`);
 let introduced=false,active=null;
 function play(drawer){
  if(!drawer.open||introduced||active||reduced.matches||hidden())return;
  introduced=true;cancelHovers();
  if('FontFace' in window){
   const font=new FontFace('Reparty Manrope','url("/rc041-studio-8f0d4877beac82c6-manrope.woff2")',{weight:'200 800',display:'swap'});
   document.fonts.add(font);font.load().catch(()=>document.fonts.delete(font));
  }
  const host=document.createElement('div');
  host.className='repo-reparty-opening';host.tabIndex=-1;
  host.setAttribute('role','status');host.setAttribute('aria-label','Opening Reparty');
  const shadow=host.attachShadow({mode:'open'});
  shadow.adoptedStyleSheets=[stageSheet];
  shadow.innerHTML=curtain();
  const previous=document.activeElement,siblings=[...drawer.children].map(n=>[n,n.inert]);
  const animations=[];
  let done=false;
  function finish(restore=true){
   if(done)return;
   done=true;
   const focused=document.activeElement===host;
   for(const a of animations){a.onfinish=a.oncancel=null;a.cancel()}
   for(const [node,inert] of siblings)node.inert=inert;
   host.remove();
   drawer.removeEventListener('close',close);
   window.removeEventListener('repo-launcher-portal-visibility',visibility);
   document.removeEventListener('visibilitychange',visibility);
   reduced.removeEventListener('change',preference);
   active=null;
   if(restore&&drawer.open&&focused){
    const target=drawer.contains(previous)&&previous.getClientRects().length?previous:drawer.querySelector('iframe,button');
    target?.focus?.({preventScroll:true});
   }
  }
  function close(){finish(false)}
  function visibility(){
   const pause=hidden();
   for(const a of animations){
    if(pause&&a.playState==='running')a.pause();
    else if(!pause&&a.playState==='paused')a.play();
   }
  }
  function preference(){if(reduced.matches)finish()}
  try{
   const scene=sequence(shadow);
   drawer.append(host);
   animations.push(...tracks(scene,1550));
   animations.push(drawer.animate([{opacity:0},{opacity:1}],{duration:235,easing:'cubic-bezier(.32,0,.33,1)'}));
   for(const [node] of siblings){
    node.inert=true;
    animations.push(node.animate([{opacity:0},{opacity:0}],{duration:247}));
   }
   const leader=animations[0];
   leader.onfinish=leader.oncancel=()=>finish();
   active=finish;
   drawer.addEventListener('close',close);
   document.addEventListener('visibilitychange',visibility);
   window.addEventListener('repo-launcher-portal-visibility',visibility);
   reduced.addEventListener('change',preference);
   host.focus({preventScroll:true});
  }catch{finish()}
 }
 window.repoRepartyIntro=Object.freeze({play,stop(){active?.(false)},duration:1550});
})();

;
// repo-reparty.js
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const empty = () => ({active:false,open:false,playing:false,paused:false,muted:false,volume:70,canControl:false,canVolume:true,connected:false,room:'',title:''});
  let playback=empty(),frame=null,ready=false,pendingRoom='',previousFocus=null,accountId=window.repoAccount?.state.user?.id||null,lastState='';
  const glyphs={download:'<path d="M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6"/>',account:'<circle cx="12" cy="7" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3H3Z"/>',settings:'<path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-.5 2 2.5h3l1-3 3-1 2-3-2-2 1-3-2-3-3 .5L12 3H9Z"/><circle cx="11.5" cy="11.5" r="3"/>'};
  function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
  function button(label,fn,icon){const b=element('button','repo-media-button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;if(icon==='reparty'||icon==='wibs'){b.classList.add('repo-icon-'+icon);const img=element('img');img.src=icon==='reparty'?'/rc041-studio-9c009ec9a3ef1868-afterglow.svg':'/assets/wibs-icon.svg';img.alt='';b.append(img);}else if(glyphs[icon]){b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">'+glyphs[icon]+'</svg>';}else b.textContent=label;return b;}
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

;
// repo-reparty-hover.js
'use strict';
// Preserve each action's own hit target and accessible name. The static asset
// is also the fallback for very old browsers without animation support.
(()=>{
 const hover=window.repoRepartyHover;
 if(!hover)return;
 function apply(button){
  const old=button.querySelector('img');
  if(!old)return;
  const host=document.createElement('span');
  const main=button.classList.contains('repo-reparty-launch');
  const tiny=button.classList.contains('repo-mini-track');
  const px=main?40:tiny?24:34;
  host.className='ws-nav-tv';
  host.style.cssText=`display:block;flex:none;width:${px}px;height:${px}px`;
  old.replaceWith(host);
  hover.mount(host,px);
 }
 for(const button of document.querySelectorAll('.repo-icon-reparty,.repo-section-nav [data-nav="reparty"]'))apply(button);
 for(const host of document.querySelectorAll('[data-reparty-mascot]'))hover.mount(host);
})();

;
// repo-pane-resize.js
// Pointer capture and persisted pane widths, shared by the parent shell and player.
(() => {
 'use strict';
 function mount({host,edge,key,label,initial,min=210,max=520,available,apply,inset=()=>0}){
  const horizontal=edge==='top'||edge==='bottom',coordinate=e=>horizontal?e.clientY:e.clientX,forward=edge==='left'||edge==='top'?1:-1;
  let saved=null,drag=null;try{const v=Number(localStorage.getItem(key));if(v>=min&&v<=max)saved=v;}catch{}
  const bar=document.createElement('div');bar.className='ws-divider';bar.dataset.edge=edge;bar.tabIndex=0;bar.setAttribute('role','separator');bar.setAttribute('aria-orientation',horizontal?'horizontal':'vertical');bar.setAttribute('aria-label',label);host.append(bar);
  const limit=()=>Math.max(min,Math.min(max,available()));
  const width=()=>Math.max(min,Math.min(limit(),saved??initial()));
  function paint(){const n=width();apply(n);bar.style[edge]=(n+inset())+'px';bar.setAttribute('aria-valuemin',min);bar.setAttribute('aria-valuemax',limit());bar.setAttribute('aria-valuenow',Math.round(n));}
  function store(){try{if(saved===null)localStorage.removeItem(key);else localStorage.setItem(key,String(saved));}catch{}}
  function finish(){if(!drag)return;drag=null;host.classList.remove('ws-resizing');document.documentElement.classList.remove('ws-dragging','ws-dragging-row');store();}
  bar.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();drag={position:coordinate(e),width:width()};bar.setPointerCapture(e.pointerId);host.classList.add('ws-resizing');document.documentElement.classList.add(horizontal?'ws-dragging-row':'ws-dragging');});
  bar.addEventListener('pointermove',e=>{if(!drag)return;saved=Math.max(min,Math.min(limit(),drag.width+(coordinate(e)-drag.position)*forward));paint();});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(name,finish);addEventListener('blur',finish);
  function reset(){saved=null;store();paint();}bar.addEventListener('dblclick',reset);bar.addEventListener('repo-reset-pane',reset);
  bar.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();reset();return;}const negative=horizontal?'ArrowUp':'ArrowLeft',positive=horizontal?'ArrowDown':'ArrowRight';if(![negative,positive,'Home','End'].includes(e.key))return;e.preventDefault();saved=e.key==='Home'?min:e.key==='End'?limit():width()+(e.key===positive?1:-1)*forward*(e.shiftKey?40:10);saved=Math.max(min,Math.min(limit(),saved));store();paint();});
  new ResizeObserver(paint).observe(host);paint();return bar;
 }
 window.repoPaneResize=Object.freeze({mount});
})();

;
// repo-wibsworth-logo.js
// Sidebar-only cream-and-opal mark, using the supplied ai-mark-animation.html renderer. The response and welcome mascots keep their own rig.
(() => {
  'use strict';
  function mount(host) {
    if(host.wibsworthLogo)return host.wibsworthLogo;
    const canvas=document.createElement('canvas'),fallback=document.createElement('span');
    canvas.className='ws-logo-canvas';canvas.setAttribute('aria-hidden','true');
    fallback.className='ws-logo-fallback';fallback.setAttribute('aria-hidden','true');
    fallback.innerHTML='<svg viewBox="-103 -75 206 150" xmlns="http://www.w3.org/2000/svg"><path transform="translate(-83 -42)" fill="#f3ead3" d="M35 7 C46 5 52 15 55 29 C57 37 60 41 65 39 C70 37 72 29 78 25 C82 21 87 21 92 24 C99 28 102 40 109 40 C115 40 115 32 117 24 C119 14 126 8 132 9 C144 8 152 20 154 33 C157 48 146 65 132 70 C115 79 101 67 94 53 L86 40 C80 48 77 56 68 65 C57 77 40 74 28 62 C16 50 13 39 20 23 C23 14 28 8 35 7 Z"/></svg>';
    host.replaceChildren(canvas,fallback);host.dataset.motion='idle';canvas.hidden=true;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)'),life=new AbortController();
    const listen=(target,event,handler)=>target.addEventListener(event,handler,{signal:life.signal});
    let searching=false,hovered=false,focused=false,visible=false,inViewport=true,destroyed=false;
    let clock=0,activity=0,searchMix=0,px=0,py=0,targetX=0,targetY=0,last=0,raf=0,width=132,height=93,dpr=1;
    let attempted=false;
    let gl=null,program=null,buffer=null,texture=null,uniforms={},ready=false;

    const markPath=new Path2D('M35 7 C46 5 52 15 55 29 C57 37 60 41 65 39 C70 37 72 29 78 25 C82 21 87 21 92 24 C99 28 102 40 109 40 C115 40 115 32 117 24 C119 14 126 8 132 9 C144 8 152 20 154 33 C157 48 146 65 132 70 C115 79 101 67 94 53 L86 40 C80 48 77 56 68 65 C57 77 40 74 28 62 C16 50 13 39 20 23 C23 14 28 8 35 7 Z');
    function makeDistanceField(){
      const w=1328,h=672,s=8,source=document.createElement('canvas');source.width=w;source.height=h;
      const ctx=source.getContext('2d',{willReadFrequently:true});ctx.scale(s,s);ctx.fill(markPath);
      const pixels=ctx.getImageData(0,0,w,h).data,n=w*h,inside=new Uint8Array(n),dist=new Float32Array(n);
      for(let i=0;i<n;i++){inside[i]=pixels[i*4+3]>127?1:0;dist[i]=10000;}
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=y*w+x,v=inside[i];
        if(v!==inside[i-1]||v!==inside[i+1]||v!==inside[i-w]||v!==inside[i+w])dist[i]=Math.max(.05,Math.abs(pixels[i*4+3]/255-.5));
      }
      const d=Math.SQRT2;
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=y*w+x;dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-w]+1,dist[i-w-1]+d,dist[i-w+1]+d);
      }
      for(let y=h-2;y>0;y--)for(let x=w-2;x>0;x--){
        const i=y*w+x;dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+w]+1,dist[i+w+1]+d,dist[i+w-1]+d);
      }
      const data=new Uint8Array(n*4);
      for(let i=0;i<n;i++){
        const signed=dist[i]/s*(inside[i]?-1:1),v=Math.round(Math.max(0,Math.min(1,signed/128+.5))*65535);
        data[i*4]=v>>8;data[i*4+1]=v&255;data[i*4+3]=255;
      }
      return{data,w,h};
    }
    const vertex=`attribute vec2 a_position;varying vec2 v_uv;void main(){v_uv=a_position*.5+.5;gl_Position=vec4(a_position,0.,1.);}`;
    const fragment=`precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_field;
    uniform vec2 u_size,u_pointer;
    uniform float u_time,u_activity,u_search,u_depth,u_opal,u_scale,u_pixel;
    float field(vec2 p){
      vec2 uv=(p+vec2(83.,42.))/vec2(166.,84.);
      vec2 rg=texture2D(u_field,clamp(uv,vec2(.001),vec2(.999))).rg;
      float sdf=(dot(rg,vec2(65280.,255.))/65535.-.5)*128.;
      return sdf+length(max(abs(p)-vec2(82.8,41.8),0.));
    }
    vec2 flow(vec2 p,float t,float strength){
      float a=u_activity*u_depth;
      float s=u_search*u_depth*strength;
      float roll=a*(.025*sin(t*.83)+u_pointer.x*.018);
      p=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*p;
      p/=1.+.008*sin(t*.7)+a*.018+s*.026*sin(t*.72);
      // Local counter-rotating curls roll each lobe into the connecting ribbon.
      vec2 left=p-vec2(-39.,1.);
      float turnL=s*(.35+.85*sin(t*.88))*exp(-dot(left,left)/1350.);
      p=vec2(-39.,1.)+mat2(cos(turnL),-sin(turnL),sin(turnL),cos(turnL))*left;
      vec2 right=p-vec2(41.,1.);
      float turnR=s*(-.35+.85*sin(t*.88+2.2))*exp(-dot(right,right)/1350.);
      p=vec2(41.,1.)+mat2(cos(turnR),-sin(turnR),sin(turnR),cos(turnR))*right;
      p.x+=a*(1.1+u_search*1.3)*sin(p.y*.063+t*.8)*strength;
      p.y+=a*(2.4+u_search*5.2)*sin(p.x*.057-t*1.25)*strength;
      p.y+=a*.7*sin(p.x*.115+t*.75)*strength;
      p.x+=s*3.7*sin(p.y*.075+t*.72)*exp(-p.x*p.x/2300.);
      return p;
    }
    vec3 pearl(float phase){
      return .80+.20*cos(6.28318*(vec3(.03,.35,.61)+phase));
    }
    void main(){
      vec2 screen=(v_uv-.5)*u_size;screen.y=-screen.y;
      vec2 p=screen/u_scale-u_pointer*vec2(2.4,1.4)*u_activity;
      if(abs(p.x)>108.||abs(p.y)>73.){gl_FragColor=vec4(0.);return;}
      float t=u_time;
      vec2 q=flow(p,t,1.);
      float d=field(q);
      float aa=1.1/(u_scale*u_pixel);
      float mask=1.-smoothstep(-aa,aa,d);
      float outside=max(d,0.);
      float aura=exp(-outside*outside/65.)*(.014+.025*u_activity)*(1.-mask);
      vec3 color=vec3(.85,.84,.74)*aura;
      float alpha=aura;
      // Partial, tapered strokes peel off the moving edge like a loaded brush.
      for(int i=1;i<=4;i++){
        float f=float(i);
        vec2 echoP=p/(1.+f*.021*u_activity);
        echoP+=u_search*vec2(sin(t*.9+f*.2),cos(t*.7+f*.2))*f*.5;
        vec2 echoQ=flow(echoP,t-f*.18,1.);
        float e=field(echoQ);
        float angle=atan(echoQ.y*.9,echoQ.x);
        float sweep=.5+.5*sin(angle*2.-t*1.1-f*.34);
        float taper=smoothstep(.37,.86,sweep);
        float brushWidth=(1.35-f*.22)*(.20+.80*taper);
        float stroke=exp(-e*e/(brushWidth*brushWidth+aa*aa*.45));
        float line=stroke*(.34-f*.057)*taper*u_activity*(.08+.92*u_search)*(1.-mask);
        vec3 echo=mix(vec3(.96,.918,.80),pearl(f*.16+t*.035),u_opal*.22);
        color+=echo*line;alpha+=line;
      }
      // A small, staggered dusting follows the two brush tips; no particle burst.
      for(int i=0;i<10;i++){
        float f=float(i),seed=fract(sin(f*13.73+1.2)*381.17);
        float life=fract(t*(.16+seed*.025)+f*.618034);
        float side=mod(f,2.)*2.-1.;
        vec2 tip=vec2(side*(64.+15.*life+3.*sin(life*3.14159)),side*(-14.-16.*life));
        tip.y+=sin(life*4.2+f)*3.5;
        float radius=(.32+seed*.46)*(1.-life*.48);
        float point=1.-smoothstep(radius,radius+aa*.72,length(q-tip));
        float fade=smoothstep(0.,.15,life)*(1.-smoothstep(.36,1.,life));
        float dust=point*fade*(.24+seed*.28)*u_search*u_search*(1.-mask);
        color+=vec3(.96,.92,.82)*dust;alpha+=dust;
      }
      if(mask>.001){
        float eps=.35;
        vec2 grad=vec2(field(q+vec2(eps,0.))-field(q-vec2(eps,0.)),field(q+vec2(0.,eps))-field(q-vec2(0.,eps)))/(2.*eps);
        float bevel=exp(min(d,0.)/2.7);
        vec3 n=normalize(vec3(grad*.52*bevel,1.));
        vec3 light=normalize(vec3(-.42,-.64,1.1));
        float diffuse=dot(n,light);
        vec3 cream=vec3(.957,.919,.809);
        vec3 body=cream*(.91+.105*diffuse);
        body+=.026*(.5-.5*q.y/42.);
        float wave=q.x*.043+q.y*.047+sin(q.y*.071-t*.45)*.9-t*.65;
        float ribbon=pow(.5+.5*sin(wave),5.);
        float counter=pow(.5+.5*sin(wave*1.4+q.x*.026+t*.9),12.);
        float opal=u_opal*(.10+.90*u_activity);
        vec3 interference=pearl(wave*.11+t*.018);
        body=mix(body,interference,opal*(.35*ribbon+.12*counter));
        body+=u_activity*(ribbon*.026-counter*.017);
        // Broad cream ribbons and a soft occlusion seam suggest an actual fold.
        float folding=u_search*u_depth;
        float fold=q.y+12.*sin(q.x*.047-t*.91)+4.*sin(q.x*.093+t*.44);
        float seam=exp(-pow((fold-1.8)/2.5,2.));
        float underside=exp(-pow((fold-5.)/6.8,2.));
        float crest=exp(-pow((fold+3.9)/4.1,2.));
        float curlFade=.38+.62*pow(.5+.5*sin(q.x*.038+t*.65),2.);
        body-=folding*curlFade*(seam*.10+underside*.095)*vec3(.83,.80,.73);
        body+=folding*curlFade*crest*vec3(.065,.061,.047);
        float brush=pow(.5+.5*sin(fold*1.9+sin(q.x*.052-t*.5)),16.);
        body-=folding*brush*.012*(1.-smoothstep(-12.,-3.,d));
        float satin=pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),22.);
        body+=satin*.037;
        body+=vec3(.05,.044,.032)*bevel*max(0.,-grad.y*.7-grad.x*.3);
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
        body+=grain*.0025;
        color=color*(1.-mask)+body*mask;alpha=alpha*(1.-mask)+mask;
      }
      gl_FragColor=vec4(color,min(alpha,1.));
    }`;
    function compile(type,source){
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(message);}
      return shader;
    }
    function init(){
      gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'low-power'});
      if(!gl)throw Error('WebGL unavailable');
      const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
      program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
      const position=gl.getAttribLocation(program,'a_position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      for(const name of ['field','size','pointer','time','activity','search','depth','opal','scale','pixel'])uniforms[name]=gl.getUniformLocation(program,'u_'+name);
      const field=makeDistanceField();texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,field.w,field.h,0,gl.RGBA,gl.UNSIGNED_BYTE,field.data);gl.uniform1i(uniforms.field,0);
      ready=true;
    }

    function useFallback(){ready=false;canvas.hidden=true;fallback.hidden=false;host.dataset.renderer='static';}
    function scale(){return Math.min(width/206,height/150);}
    function draw(){
      if(!ready)return;
      // Freeze the supplied motion at its original pose when idle. Fade its
      // clock back only below hover strength, so full motion matches the source.
      const amount=reduced.matches?0:activity;
      const rest=Math.min(1,amount/.62),time=clock*rest*rest*(3-2*rest);
      gl.uniform2f(uniforms.size,width,height);gl.uniform2f(uniforms.pointer,px,py);
      gl.uniform1f(uniforms.time,time);gl.uniform1f(uniforms.activity,amount);
      gl.uniform1f(uniforms.search,reduced.matches?0:searchMix);
      gl.uniform1f(uniforms.depth,1);gl.uniform1f(uniforms.opal,.32);
      gl.uniform1f(uniforms.scale,scale());gl.uniform1f(uniforms.pixel,dpr);
      gl.drawArrays(gl.TRIANGLES,0,6);
    }
    function resize(){
      const bounds=canvas.getBoundingClientRect();width=bounds.width||host.clientWidth*1.5||132;height=bounds.height||host.clientHeight*1.5||93;
      dpr=Math.min(devicePixelRatio||1,2);
      const w=Math.round(width*dpr),h=Math.round(height*dpr);
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;if(ready)gl.viewport(0,0,w,h);}
      draw();
    }
    function updateState(){
      host.dataset.motion=reduced.matches?'idle':searching?'searching':hovered||focused?'hover':activity>0?'settling':'idle';
    }
    function active(){return searching||hovered||focused||activity>0||searchMix>0;}
    function tick(now){
      raf=0;if(destroyed||!visible||!inViewport||document.hidden||document.documentElement.dataset.repoPortalVisible==='false')return;
      if(reduced.matches){updateState();draw();return;}
      const dt=last?Math.min((now-last)/1000,.045):0;last=now;
      const blend=1-Math.exp(-dt*3.8),pointerBlend=1-Math.exp(-dt*5.5);
      const target=searching?1:(hovered||focused)?.62:0;
      activity+=(target-activity)*blend;searchMix+=((searching?1:0)-searchMix)*blend;
      px+=(targetX-px)*pointerBlend;py+=(targetY-py)*pointerBlend;
      if(!target&&activity<.001)activity=0;
      if(!searching&&searchMix<.001)searchMix=0;
      if(active())clock+=dt;else{clock=px=py=0;}
      updateState();draw();if(active())raf=requestAnimationFrame(tick);
    }
    function start(){
      if(destroyed)return;
      if(raf)cancelAnimationFrame(raf);raf=0;last=0;
      if(!visible||!inViewport||document.hidden||document.documentElement.dataset.repoPortalVisible==='false')return;
      if(!attempted){attempted=true;try{init();canvas.hidden=false;fallback.hidden=true;host.dataset.renderer='webgl';resize();}catch{useFallback();}}
      updateState();draw();
      if(ready&&active()&&!reduced.matches)raf=requestAnimationFrame(tick);
    }
    function setSearching(value){
      const next=Boolean(value);if(next===searching)return;
      searching=next;
      updateState();start();
    }
    function setVisible(value){
      const next=Boolean(value);if(next===visible)return;visible=next;
      if(!visible){hovered=focused=false;targetX=targetY=px=py=0;if(!searching){activity=searchMix=clock=0;}}
      updateState();start();
    }
    listen(host,'pointerenter',event=>{if(event.pointerType==='touch')return;hovered=true;start();});
    listen(host,'pointerleave',()=>{hovered=false;targetX=targetY=0;start();});
    listen(host,'pointermove',event=>{const bounds=host.getBoundingClientRect();targetX=Math.max(-1,Math.min(1,(event.clientX-bounds.left)/bounds.width*2-1));targetY=Math.max(-1,Math.min(1,(event.clientY-bounds.top)/bounds.height*2-1));});
    listen(host,'focus',()=>{focused=host.matches(':focus-visible');start();});
    listen(host,'blur',()=>{focused=false;start();});
    listen(document,'visibilitychange',start);
    listen(window,'repo-launcher-portal-visibility',start);
    listen(reduced,'change',()=>{if(reduced.matches){activity=searchMix=clock=px=py=0;}updateState();start();});
    listen(canvas,'webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(raf);raf=0;useFallback();});
    listen(canvas,'webglcontextrestored',()=>{if(destroyed)return;try{init();canvas.hidden=false;fallback.hidden=true;host.dataset.renderer='webgl';resize();start();}catch{useFallback();}});
    const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
    const intersection=new IntersectionObserver(entries=>{inViewport=entries[0].isIntersecting;start();});intersection.observe(host);
    const dialog=host.closest('dialog');if(dialog)listen(dialog,'close',()=>setVisible(false));
    const controller={setSearching,setVisible,destroy(){
      destroyed=true;cancelAnimationFrame(raf);life.abort();resizeObserver.disconnect();intersection.disconnect();
      if(gl){gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);}
      canvas.remove();fallback.remove();delete host.wibsworthLogo;
    }};
    host.wibsworthLogo=controller;return controller;
  }
  window.repoWibsworthLogo=Object.freeze({mount});
})();

;
// repo-workspace.js
// The three workspaces retain their DOM, drafts, call streams and player iframe.
(() => {
  'use strict';
  const wibs=document.getElementById('repo-messages'),reparty=document.getElementById('repo-reparty');
  if(!wibs||!reparty)return;
  const sidebar=wibs.querySelector('.rc-sidebar'),scroll=sidebar.querySelector('.rc-sidebar-scroll'),bottom=sidebar.querySelector('.rc-sidebar-bottom');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text)n.textContent=text;return n;};
  const button=(label,action,cls='')=>{const n=el('button',cls,label);n.type='button';n.onclick=action;return n;};
  let view='wibs',transitioning=false,activeTransition=null;
  const aiSide=el('div','ws-ai-sidebar');
  const identity=el('div','ws-identity'),sideMascot=el('span','ws-ai-mascot');sideMascot.tabIndex=0;sideMascot.setAttribute('aria-label','Wibsworth');identity.append(sideMascot,el('span','ws-identity-label','Wibsworth'));
  const newChat=button('+  New conversation',()=>{input.value='';saveDraft();input.focus();},'ws-new-chat');
  aiSide.append(identity,newChat,el('p','ws-section-label','CONVERSATIONS'),el('p','ws-empty-history','Your conversations will appear here.'));
  const sidePages=el('div','ws-side-pages');sidebar.insertBefore(sidePages,bottom);sidePages.append(scroll,aiSide);
  const ai=el('section','ws-ai');ai.setAttribute('aria-label','Wibsworth');
  const head=el('header','ws-pane-head');const menu=button('☰',()=>wibs.classList.toggle('rc-nav-open'),'ws-mobile-menu');menu.setAttribute('aria-label','Open sidebar');
  head.append(menu,el('h1','','Wibsworth'),el('span','ws-status','AI not connected yet'));
  const body=el('div','ws-ai-body'),welcome=el('div','ws-welcome'),welcomeMascot=el('span','ws-welcome-mascot');welcomeMascot.tabIndex=0;welcomeMascot.setAttribute('aria-label','Wibsworth');
  welcome.append(welcomeMascot,el('h2','','Let’s Wibs something up.'));
  const form=el('form','ws-compose'),input=el('textarea');input.rows=2;input.maxLength=12000;input.placeholder='Ask Wibsworth…';input.setAttribute('aria-label','Draft a question for Wibsworth');
  const tools=el('div','ws-compose-tools'),send=button('↑',()=>{});send.disabled=true;send.setAttribute('aria-label','Send — AI is not connected yet');send.title='AI is not connected yet';
  tools.append(el('span','','Wibsworth'),send);form.append(input,tools);form.onsubmit=e=>e.preventDefault();
  body.append(welcome,form,el('p','ws-compose-note','AI chat is coming soon. Your draft stays on this device.'));ai.append(head,body);wibs.querySelector('.rc-center').append(ai);
  sideMascot.wibsworthLogo=window.repoWibsworthLogo?.mount(sideMascot);
  welcomeMascot.wibsworthRig=window.repoWibsworthMascot?.mount(welcomeMascot);
  function draftKey(){return 'repo-wibsworth-draft:'+ (window.repoAccount?.state.user?.id||'signed-out');}
  function saveDraft(){try{localStorage.setItem(draftKey(),input.value);}catch{}}
  function restoreDraft(){try{input.value=localStorage.getItem(draftKey())||'';}catch{input.value='';}}
  input.addEventListener('input',saveDraft);restoreDraft();
  // This is the same account dock, not a copy with stale account/usage values.
  reparty.classList.add('rc-page');
  const rpBody=el('div','repo-reparty-body'),rpSide=el('aside','ws-rp-sidebar');rpSide.setAttribute('aria-label','Reparty rooms');
  const rpScroll=el('div','ws-rp-scroll'),rpIdentity=el('div','ws-identity'),tv=el('span','ws-rp-mascot');tv.tabIndex=0;tv.setAttribute('aria-label','Reparty');tv.dataset.repartyMascot='';window.repoRepartyHover?.mount(tv);
  rpIdentity.append(tv,el('span','ws-identity-label','Reparty'));
  const control=(action,value)=>window.repoRepartyUI?.send(action,value);
  rpScroll.append(rpIdentity,button('+  Create a room',()=>control('create'),'ws-new-chat'),button('↗  Join with a link',()=>control('join-link'),'ws-room-link'));
  const roomsHeading=el('div','ws-rooms-heading');roomsHeading.append(el('span','ws-section-label','YOUR ROOMS'),button('↻',()=>control('rooms-refresh'),'ws-room-refresh'));roomsHeading.lastChild.setAttribute('aria-label','Refresh rooms');
  const roomList=el('nav','ws-room-list');roomList.setAttribute('aria-label','Open rooms');roomList.append(button('Browse rooms',()=>control('rooms')));
  rpScroll.append(roomsHeading,roomList);rpSide.append(rpScroll);rpBody.append(rpSide);reparty.append(rpBody);
  window.repoPaneResize?.mount({host:rpBody,edge:'left',key:'repo-reparty-left-v1',label:'Resize rooms sidebar',initial:()=>innerWidth>=1600?300:innerWidth<=1100?226:260,min:210,max:480,available:()=>rpBody.clientWidth-520,apply:n=>rpBody.style.setProperty('--rp-left',n+'px')});
  function media(){
    const active=String(!!window.repoMedia?.getState().voice?.active);
    if(wibs.dataset.callActive!==active)wibs.dataset.callActive=active;
    if(reparty.dataset.callActive!==active)reparty.dataset.callActive=active;
  }
  function syncTheme(){const style=getComputedStyle(document.documentElement),vars={};for(const name of ['bg','surface','raised','ink','muted','accent','line','selected','hover','on-accent'])vars[name]=style.getPropertyValue('--wibs-'+name).trim();reparty.dataset.lightTheme=wibs.dataset.lightTheme||'false';reparty.style.colorScheme=wibs.style.colorScheme;reparty.querySelector('iframe')?.contentWindow?.postMessage({type:'repo-workspace-theme',vars,light:wibs.dataset.lightTheme==='true'},location.origin);}
  function select(nextView){
    const changed=view!==nextView;view=nextView;wibs.dataset.workspaceView=view;reparty.dataset.workspaceView=view;
    const isAI=view==='wibsworth';
    sideMascot.wibsworthLogo?.setVisible(isAI&&wibs.open);
    for(const [node,active] of [[scroll,!isAI],[aiSide,isAI],[ai,isAI],[wibs.querySelector('.rc-members'),!isAI],...[...wibs.querySelector('.rc-center').children].filter(n=>n!==ai).map(n=>[n,!isAI])]){node.inert=!active;node.setAttribute('aria-hidden',String(!active));}
    sidebar.setAttribute('aria-label',isAI?'Wibsworth conversations':'Channels and direct messages');
    wibs.querySelector('.repo-section-nav').dataset.section=isAI?'wibsworth':'wibs';
    const target=view==='reparty'?rpSide:sidebar;if(bottom.parentNode!==target)target.append(bottom);
    for(const b of wibs.querySelectorAll('.repo-section-nav [data-nav]')){if(b.dataset.nav===(isAI?'wibsworth':'wibs'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
    if(view==='reparty'){syncTheme();control('rooms-refresh');window.repoCommunity?.refresh();}
    if(changed){window.repoWibsworthMascot?.stop();document.dispatchEvent(new Event('repo-workspace-view'));}
    media();
  }
  function transition(target,action){
    if(transitioning||view===target||!(wibs.open||reparty.open)||(!reparty.open&&target!=='reparty')||reduced.matches||!document.startViewTransition)return false;
    activeTransition?.skipTransition();
    activeTransition=document.startViewTransition(()=>{transitioning=true;try{action();}finally{transitioning=false;}});
    activeTransition.finished.catch(()=>{});return true;
  }
  function openAI(){if(transition('wibsworth',openAI))return;window.repoMessaging.open('',{intro:false,workspace:'wibsworth'});if(!wibs.open)return;select('wibsworth');window.repoRoutes?.enter('wibsworth');window.accountMenu?.close({route:false});input.focus({preventScroll:true});}
  // The dock's original editor lives in Wibs; Reparty uses the existing shared settings dialog.
  bottom.addEventListener('click',event=>{if(view!=='reparty')return;if(event.target.closest('.rc-account-settings')){event.stopImmediatePropagation();window.repoMedia.openSettings();}else if(event.target.closest('.rc-self-profile')){event.stopImmediatePropagation();window.repoReparty.close();window.accountMenu?.open({tab:'profile'});}},true);
  (function rooms(roomList, reparty, button, control, el) {
  let current = '';
  function select(id) {
    if (id === current) return;
    current = id;
    for (const item of roomList.children) {
      if (item.dataset.roomId) item.classList.toggle('is-current', item.dataset.roomId === current);
    }
  }
  // Changing rooms and receiving the next lobby snapshot are independent.
  // Position samples in the same room do no DOM work.
  addEventListener('repo-media-state', event => {
    if (event.detail?.reparty) select(event.detail.reparty.roomId || '');
  });
  addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== reparty.querySelector('iframe')?.contentWindow) return;
    if (event.data?.type !== 'repo-reparty-rooms' || !Array.isArray(event.data.rooms)) return;
    select(window.repoReparty?.getState().roomId || '');
    const rows = new Map();
    for (const room of event.data.rooms.slice(0, 60)) {
      if (typeof room?.id === 'string' && /^[a-f0-9]{12}$/.test(room.id) && typeof room.name === 'string') {
        rows.set(room.id, room);
      }
    }
    const previous = new Map();
    for (const item of Array.from(roomList.children)) {
      const id = item.dataset.roomId;
      if (rows.has(id)) previous.set(id, item);
      else if (id || rows.size) item.remove();
    }
    if (!rows.size && !roomList.childElementCount) {
      roomList.append(button('Browse rooms', () => control('rooms')));
    }
    let index = 0;
    for (const [id, room] of rows) {
      let item = previous.get(id);
      if (!item) {
        item = button('', () => control('join', id));
        item.dataset.roomId = id;
        item.classList.toggle('is-current', id === current);
        item.append(el('span'), el('small'));
      }
      const title = '◖  ' + room.name.slice(0, 80);
      const people = Number.isSafeInteger(room.people) && room.people > 0 ? room.people + ' listening' : 'Open room';
      if (item.firstChild.textContent !== title) item.firstChild.textContent = title;
      if (item.lastChild.textContent !== people) item.lastChild.textContent = people;
      const next = roomList.children[index++] || null;
      if (item === next) continue;
      // A local count or title change never replaces the button. Preserve
      // keyboard focus even when the server also sends a different order.
      if (item.parentNode === roomList && roomList.moveBefore) roomList.moveBefore(item, next);
      else {
        const focused = document.activeElement === item;
        roomList.insertBefore(item, next);
        if (focused) item.focus({preventScroll:true});
      }
    }
  });
})(roomList,reparty,button,control,el);
  addEventListener('repo-media-state',media);addEventListener('repo-voice-state',media);addEventListener('repo-workspace-theme',syncTheme);
  addEventListener('repo-account-state',()=>{restoreDraft();if(!window.repoAccount?.state.user){roomList.replaceChildren();input.value='';select('wibs');}});
  // Attach Afterglow to every actual navigation button.
  for(const nav of document.querySelectorAll('.repo-section-nav [data-nav=reparty]')){const host=el('span','ws-nav-tv');nav.replaceChildren(host);window.repoRepartyHover?.mount(host);}
  window.repoWorkspace=Object.freeze({select,syncTheme,transition});window.repoWibsworth=Object.freeze({open:openAI});select('wibs');
})();

;
// repo-wibsworth-chat.js
// Wibsworth uses the existing workspace; switching sections never rebuilds it.
(() => {
  'use strict';
  const shell=document.getElementById('repo-messages'),ai=shell?.querySelector('.ws-ai'),account=window.repoAccount;
  if(!ai||!account)return;
  const q=s=>ai.querySelector(s),el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text!==undefined)n.textContent=text;return n;};
  const btn=(text,action,cls='')=>{const n=el('button',cls,text);n.type='button';n.onclick=action;return n;};
  const body=q('.ws-ai-body'),welcome=q('.ws-welcome'),form=q('.ws-compose'),input=q('textarea'),send=q('.ws-compose-tools button'),note=q('.ws-compose-note'),status=q('.ws-status');
  const sidebar=shell.querySelector('.ws-ai-sidebar'),newChat=sidebar.querySelector('.ws-new-chat'),empty=sidebar.querySelector('.ws-empty-history');
  let user=account.state.user?.id||null,epoch=0,state=null,threads=[],active=null,busy=false,controller=null,requestId=0,lastState=0,loadingState=false,usageTimer=null,revealing=false,replyView=null,revealFinish=null;
  let retryUntil=0,retryTimer=null;
  const messageRigs=new Set();
  const requests=new Set(),history=el('nav','ws-chat-history'),transcript=el('div','ws-transcript');
  history.setAttribute('aria-label','Conversations');empty.replaceWith(history);transcript.setAttribute('role','log');transcript.setAttribute('aria-label','Conversation with Wibsworth');transcript.setAttribute('aria-live','polite');
  body.insertBefore(transcript,form);input.maxLength=2000;input.setAttribute('aria-label','Ask Wibsworth');send.type='submit';send.onclick=null;send.title='Send question';send.setAttribute('aria-label','Send question');
  const stop=btn('Stop',()=>revealFinish?revealFinish():controller?.abort(),'ws-stop');stop.hidden=true;send.before(stop);
  const options=el('label','ws-spoilers'),spoilers=el('input');spoilers.type='checkbox';options.append(spoilers,document.createTextNode('Allow story spoilers'));q('.ws-compose-tools').firstElementChild.replaceWith(options);
  const errorLine=el('p','ws-chat-error');errorLine.setAttribute('role','status');form.after(errorLine);
  const sourcesPanel=el('aside','ws-sources');sourcesPanel.hidden=true;sourcesPanel.setAttribute('aria-label','Answer sources');ai.append(sourcesPanel);
  const meter=el('section','ws-ai-usage'),meterTitle=el('div','ws-ai-usage-heading','Daily usage'),meterTrack=el('div','ws-ai-usage-track'),meterFill=el('span'),meterDetail=el('div','ws-ai-usage-detail');
  meterTrack.setAttribute('role','progressbar');meterTrack.setAttribute('aria-label','Shared daily AI allowance');meterTrack.setAttribute('aria-valuemin','0');meterTrack.setAttribute('aria-valuemax','100');meterTrack.append(meterFill);meter.append(meterTitle,meterTrack,meterDetail);shell.querySelector('.rc-account-dock')?.prepend(meter);
  function key(){return 'repo-wibsworth-conversations-v1:'+user;}
  function store(){if(!user)return;try{localStorage.setItem(key(),JSON.stringify(threads.slice(0,30)));}catch{errorLine.textContent='This device could not save the conversation. You can still read it here.';}}
  function load(){threads=[];if(user)try{const v=JSON.parse(localStorage.getItem(key())||'[]');if(Array.isArray(v))threads=v.filter(t=>typeof t.id==='string'&&typeof t.title==='string'&&Array.isArray(t.messages)).slice(0,30).map(t=>({...t,title:t.title.slice(0,70),messages:t.messages.filter(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string').slice(-24).map(m=>({...m,content:m.content.slice(0,16000),sources:validSources(m.sources)}))}));}catch{}active=null;render();}
  function validSources(value){return Array.isArray(value)?value.slice(0,12).filter(s=>{if(!s||typeof s.title!=='string'||typeof s.url!=='string')return false;try{const u=new URL(s.url,location.origin);return u.protocol==='https:'&&(u.hostname==='repocompany.uk'||u.hostname.endsWith('.repocompany.uk')||u.hostname==='repo-company-games.pages.dev'||u.hostname==='www.exmoor-nationalpark.gov.uk');}catch{return false;}}).map(s=>({id:String(s.id||'').slice(0,100),title:s.title.slice(0,160),url:new URL(s.url,location.origin).href,version:String(s.version||'').slice(0,100),status:s.status==='historical'?'historical':'current'})):[];}
  function inline(target,text){for(const piece of text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*)/g)){if(piece.startsWith('**')&&piece.endsWith('**'))target.append(el('strong','',piece.slice(2,-2)));else if(piece.startsWith('`')&&piece.endsWith('`'))target.append(el('code','',piece.slice(1,-1)));else if(piece.startsWith('*')&&piece.endsWith('*'))target.append(el('em','',piece.slice(1,-1)));else target.append(document.createTextNode(piece));}}
  function prose(text){const out=el('div','ws-answer-text');let list=null;for(const line of text.split('\n')){if(/^\s*[-*_]{3,}\s*$/.test(line)){list=null;out.append(el('hr'));continue;}const item=line.match(/^\s*(?:[-*]|\d+\.)\s+(.+)/);if(item){if(!list){list=el('ul');out.append(list);}const li=el('li');inline(li,item[1]);list.append(li);}else{list=null;if(!line.trim())continue;const p=el(/^#{1,3}\s/.test(line)?'h3':'p');inline(p,line.replace(/^#{1,3}\s+/,''));out.append(p);}}return out;}
  function sourceVersion(source){const date=source.version.match(/(20\d{2}-\d{2}-\d{2})/);if(source.version.startsWith('web-')&&date)return 'Web game · reviewed '+new Date(date[1]+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});if(source.version.includes('preview.'))return 'Launcher · '+(source.version.match(/\d+\.\d+\.\d+-preview\.\d+/)?.[0]||source.version);return date?'Reviewed '+new Date(date[1]+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):source.version;}
  function showSources(sources){sourcesPanel.replaceChildren();const heading=el('div','ws-sources-heading');heading.append(el('h2','','Sources'),btn('×',()=>{sourcesPanel.hidden=true;ai.classList.remove('has-sources');},'ws-text-button'));heading.lastChild.setAttribute('aria-label','Close sources');sourcesPanel.append(heading);for(const s of validSources(sources)){const item=el('article'),link=el('a','',s.title);link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';item.append(link,el('small','',(s.status==='historical'?'Historical · ':'')+sourceVersion(s)));sourcesPanel.append(item);}sourcesPanel.hidden=false;ai.classList.add('has-sources');}
  function renderHistory(){history.replaceChildren();if(!threads.length)history.append(el('p','ws-empty-history','Your conversations will appear here.'));for(const t of threads){const row=el('div','ws-history-row'),open=btn(t.title,()=>{if(busy)return;active=t;spoilers.checked=false;errorLine.textContent='';sourcesPanel.hidden=true;ai.classList.remove('has-sources');render();shell.classList.remove('rc-nav-open');});open.setAttribute('aria-current',String(active?.id===t.id));open.disabled=busy;const remove=btn('×',()=>{if(busy)return;threads=threads.filter(v=>v.id!==t.id);if(active?.id===t.id)active=null;store();render();},'ws-delete-chat');remove.setAttribute('aria-label','Delete conversation: '+t.title);remove.disabled=busy;row.append(open,remove);history.append(row);}}
  function messageView(message,mode='idle'){
    const article=el('article','ws-chat-message ws-chat-'+message.role),heading=el('div','ws-chat-author'),answer=prose(message.content),footer=el('div');
    let rig=null;
    if(message.role==='assistant'){
      const icon=el('span','ws-chat-mascot');icon.setAttribute('aria-hidden','true');heading.append(icon);
      rig=window.repoWibsworthMascot?.mount(icon);if(rig){messageRigs.add(rig);rig.set(mode);}
    }
    heading.append(el('span','',message.role==='user'?'You':'Wibsworth'));article.append(heading,answer,footer);transcript.append(article);
    const view={article,answer,footer,rig};answerSources(view,message.sources);return view;
  }
  function answerSources(view,sources){view.footer.replaceChildren();if(sources?.length)view.footer.append(btn(sources.length+(sources.length===1?' source':' sources'),()=>showSources(sources),'ws-answer-sources'));}
  function render(){
    for(const rig of messageRigs)rig.destroy?.();messageRigs.clear();replyView=null;
    const messages=active?.messages||[];welcome.hidden=messages.length>0;transcript.hidden=messages.length===0;body.classList.toggle('has-conversation',messages.length>0);transcript.replaceChildren();
    for(const message of messages)messageView(message);
    if(busy){replyView=messageView({role:'assistant',content:''},'thinking');replyView.answer.append(el('p','ws-thinking','Having a think…'));}
    renderHistory();controls();requestAnimationFrame(()=>{transcript.scrollTop=transcript.scrollHeight;});
  }
  function revealAnswer(view,text,signal){
    view.answer.replaceChildren(...prose(text).childNodes);
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    if(motion.matches||document.hidden||!shell.open||shell.dataset.workspaceView!=='wibsworth')return Promise.resolve();
    const walker=document.createTreeWalker(view.answer,NodeFilter.SHOW_TEXT),parts=[];let node,total=0;
    while((node=walker.nextNode())){parts.push({node,text:node.textContent,start:total});total+=node.textContent.length;node.textContent='';}
    const blocks=[...view.answer.querySelectorAll('p,h3,ul,li,hr')];blocks.forEach(block=>block.hidden=true);
    return new Promise(resolve=>{
      let frame=0,finished=false;const started=performance.now(),duration=Math.min(7000,Math.max(450,total*7));
      const finish=()=>{
        if(finished)return;finished=true;cancelAnimationFrame(frame);signal.removeEventListener('abort',finish);document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',finish);
        const follow=transcript.scrollHeight-transcript.scrollTop-transcript.clientHeight<80;
        if(view.article.isConnected){parts.forEach(part=>part.node.textContent=part.text);blocks.forEach(block=>block.hidden=false);if(follow)transcript.scrollTop=transcript.scrollHeight;}
        if(revealFinish===finish)revealFinish=null;resolve();
      };
      const visibility=()=>{if(document.hidden)finish();};
      const step=now=>{
        if(signal.aborted||!view.article.isConnected){finish();return;}
        const shown=Math.min(total,Math.ceil(total*(now-started)/duration)),follow=transcript.scrollHeight-transcript.scrollTop-transcript.clientHeight<80;
        for(const part of parts){if(part.start>=shown)break;const value=part.text.slice(0,shown-part.start);if(part.node.textContent!==value)part.node.textContent=value;for(let parent=part.node.parentElement;parent&&parent!==view.answer;parent=parent.parentElement)parent.hidden=false;}
        if(follow)transcript.scrollTop=transcript.scrollHeight;
        if(shown>=total)finish();else frame=requestAnimationFrame(step);
      };
      revealFinish=finish;signal.addEventListener('abort',finish,{once:true});document.addEventListener('visibilitychange',visibility);motion.addEventListener('change',finish);frame=requestAnimationFrame(step);
    });
  }
  const allowanceReset=()=>Math.max(Number(state?.allowanceResetAt)||0,state?.usage?.available===false?Number(state.usage.blockedUntil)||0:0);
  const canAsk=()=>!!user&&(state?.available||allowanceReset()>0);
  const localDateTime=when=>new Date(when).toLocaleString('en-GB',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
  const allowanceReply=when=>({answer:"You're out of usage until "+localDateTime(when)+'.',sources:[],allowanceExhausted:true});
  function thinkUntil(when,signal){return new Promise((resolve,reject)=>{
    const stop=()=>{clearTimeout(timer);signal.removeEventListener('abort',stop);reject(new DOMException('Stopped','AbortError'));};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve();},Math.max(0,when-performance.now()));
    if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});
  });}
  function controls(){sidebar.querySelector('.ws-ai-mascot')?.wibsworthLogo?.setSearching(busy);send.disabled=busy||retryUntil>Date.now()||!canAsk()||!input.value.trim();input.disabled=busy;stop.hidden=!busy;stop.textContent=revealing?'Show answer':'Stop';send.hidden=busy;transcript.setAttribute('aria-busy',String(busy));newChat.disabled=busy;status.textContent=busy?(revealing?'Writing…':'Having a think…'):canAsk()?'Your Repo Company companion':'Connection pending';note.textContent=canAsk()?'Conversations stay on this device. Wibsworth can make mistakes; check his sources.':state?.reason||'Checking Wibsworth’s connection…';}
  function showRetry(error){
    clearTimeout(retryTimer);retryUntil=error.retryAt;
    function tick(){
      const seconds=Math.max(0,Math.ceil((retryUntil-Date.now())/1000));
      errorLine.textContent=seconds?error.message+' Try again in '+seconds+'s.':error.message+' You can try again now.';
      controls();if(seconds)retryTimer=setTimeout(tick,250);else retryUntil=0;
    }
    tick();
  }
  function paintUsage(usage){
    const local=usage?.provider==='self-hosted',daily=local?usage:usage?.daily,used=Number(daily?.used)||0,limit=Number(daily?.limit)||0,percent=limit?Math.max(0,Math.min(100,used/limit*100)):0;
    meterTitle.textContent='Daily usage';meterTrack.setAttribute('aria-label',local?'Your daily AI allowance':'Shared daily AI allowance');
    meterFill.style.width=percent+'%';meterTrack.setAttribute('aria-valuenow',String(Math.round(percent)));meterTrack.setAttribute('aria-valuetext',limit?Math.round(100-percent)+'% of '+(local?'your':'shared')+' daily allowance remaining':'Daily allowance not connected');
    meterDetail.replaceChildren(el('span','',limit?local?Math.max(0,limit-used).toLocaleString()+' / '+limit.toLocaleString()+' messages left':Math.round(100-percent)+'% remaining · shared AI':'Not connected'));
    if(daily?.resetAt&&Number.isFinite(new Date(daily.resetAt).getTime())){const time=el('time','','Resets '+localDateTime(daily.resetAt));time.dateTime=new Date(daily.resetAt).toISOString();meterDetail.append(time);}
    if(local){meter.title='Your own 100-message allowance, refreshed at midnight UTC. Other members do not use your allowance. No per-message AI fee.';}
    if(usage?.exhaustedPeriod==='month'&&usage.blockedUntil)meterDetail.append(el('span','ws-ai-daily-pause','Monthly allowance reached · back '+localDateTime(usage.blockedUntil)));
  }
  async function api(route,payload,signal){const revision=epoch,id=user;if(!id)throw Error('Sign in to talk to Wibsworth.');const session=(await account.db.auth.getSession()).data?.session;if(revision!==epoch||id!==user||session?.user?.id!==id)throw Object.assign(Error('Account changed.'),{stale:true});const own=new AbortController();requests.add(own);const timeout=setTimeout(()=>own.abort(),115000),combined=signal?AbortSignal.any([signal,own.signal]):own.signal;try{const response=await fetch('/api/wibsworth/'+route,{method:payload===undefined?'GET':'POST',cache:'no-store',signal:combined,headers:{Authorization:'Bearer '+session.access_token,...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)})});let data;try{data=await response.json();}catch{throw Error('Wibsworth’s connection is unavailable. Please try again shortly.');}if(revision!==epoch||id!==user)throw Object.assign(Error('Account changed.'),{stale:true});if(data.usage){if(state){state.usage=data.usage;if(data.usage.available===false){state.available=false;state.reason=data.error||data.reason||'Wibsworth’s allowance is resting until the reset.';}}paintUsage(data.usage);scheduleReset();}if(route==='chat'&&response.status===429&&Number(data.allowanceResetAt)>Date.now()){if(state)state.allowanceResetAt=Number(data.allowanceResetAt);scheduleReset();return {...allowanceReply(Number(data.allowanceResetAt)),usage:data.usage};}if(!response.ok)throw Object.assign(Error(data.error||'Wibsworth could not answer just now.'),{retryAt:route==='chat'&&Number.isFinite(data.retryAt)?Math.min(data.retryAt,Date.now()+120000):0});if(route==='chat'&&state&&data.usage?.available===true){state.available=true;state.reason='';delete state.allowanceResetAt;}return data;}finally{clearTimeout(timeout);requests.delete(own);}}
  function scheduleReset(){clearTimeout(usageTimer);const when=allowanceReset()||state?.usage?.daily?.resetAt||state?.usage?.resetAt;if(!user||!when)return;const revision=epoch;usageTimer=setTimeout(()=>{if(revision===epoch)refresh(true);},Math.min(2147483647,Math.max(1000,Number(when)-Date.now()+250)));}
  async function refresh(force=false){if(!user||loadingState||(!force&&Date.now()-lastState<30000))return;const revision=epoch;loadingState=true;try{state=await api('state');lastState=Date.now();paintUsage(state.usage);controls();}catch(e){if(!e.stale&&revision===epoch){state={available:false,reason:e.message};controls();}}finally{if(revision===epoch){loadingState=false;scheduleReset();}}}
  function recentHistory(messages){const result=[],encoder=new TextEncoder();const compact=m=>({role:m.role,content:new TextDecoder().decode(encoder.encode(m.content).slice(0,1400),{stream:true})});for(let i=messages.length-1;i>=0&&result.length<8;){let pair;if(messages[i].role==='assistant'&&messages[i-1]?.role==='user'){pair=[compact(messages[i-1]),compact(messages[i])];i-=2;}else if(messages[i].role==='user'){pair=[compact(messages[i])];i--;}else{i--;continue;}if(encoder.encode(JSON.stringify([...pair,...result])).length>8000)break;result.unshift(...pair);}return result;}
  function animate(mode){for(const host of shell.querySelectorAll('.ws-welcome-mascot'))host.wibsworthRig?.set(mode);}
  async function submit(event){
    event.preventDefault();const question=input.value.trim();if(busy||retryUntil>Date.now()||!question||!canAsk())return;
    const revision=epoch,id=++requestId,started=performance.now();controller=new AbortController();const signal=controller.signal;busy=true;revealing=false;errorLine.textContent='';let answered=false;
    if(!active){active={id:crypto.randomUUID(),title:question.slice(0,70),messages:[]};threads.unshift(active);threads=threads.slice(0,30);}
    const thread=active,previous=recentHistory(thread.messages);thread.messages.push({role:'user',content:question});input.value='';input.dispatchEvent(new Event('input'));store();render();animate('thinking');
    try{
      const reset=allowanceReset();
      const result=reset>Date.now()?allowanceReply(reset):await api('chat',{question,history:previous,context:thread.context,spoilers:spoilers.checked},signal);
      if(result.allowanceExhausted)await thinkUntil(started+2200,signal);
      if(revision!==epoch||id!==requestId)return;
      if(typeof result.answer!=='string'||!result.answer.trim())throw Error('Wibsworth did not finish that answer. Please try again.');
      const message={role:'assistant',content:result.answer.slice(0,16000),sources:validSources(result.sources)};
      thread.context=result.context??null;thread.messages.push(message);thread.messages=thread.messages.slice(-24);store();answered=true;revealing=true;controls();animate('found');
      const view=replyView;view.rig?.set('found');await revealAnswer(view,message.content,signal);
      if(revision!==epoch||id!==requestId)return;answerSources(view,message.sources);
      if(!signal.aborted)window.dashboardAudio?.effect('wibsworthComplete');
    }catch(e){
      if(!e.stale&&revision===epoch&&id===requestId){
        if(!answered){thread.messages.pop();input.value=question;input.dispatchEvent(new Event('input'));store();}
        errorLine.textContent=e.name==='AbortError'?'Stopped. Your question is back in the box.':e.message;if(e.retryAt>Date.now())showRetry(e);animate('idle');
      }
    }finally{
      if(revision===epoch&&id===requestId){busy=false;revealing=false;controller=null;revealFinish=null;if(answered){renderHistory();controls();}else render();input.focus({preventScroll:true});}
    }
  }
  form.onsubmit=submit;input.addEventListener('input',controls);input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
  newChat.onclick=()=>{if(busy)return;active=null;spoilers.checked=false;input.value='';input.dispatchEvent(new Event('input'));errorLine.textContent='';sourcesPanel.hidden=true;ai.classList.remove('has-sources');render();input.focus();};
  const dialog=el('dialog','ws-settings rc-page');dialog.setAttribute('aria-label','Wibsworth settings');shell.append(dialog);
  function field(label,control){const n=el('label','ws-setting-field');n.append(el('span','',label),control);return n;}
  function openSettings(){if(busy)return;dialog.replaceChildren();const header=el('header');header.append(el('h2','','Wibsworth settings'),btn('×',()=>dialog.close(),'ws-text-button'));header.lastChild.setAttribute('aria-label','Close Wibsworth settings');dialog.append(header);const message=el('p','ws-setting-status');message.setAttribute('role','status');const enabled=el('input');enabled.type='checkbox';enabled.checked=!!state?.settings?.memoryEnabled;const preference=el('textarea');preference.rows=4;preference.maxLength=600;preference.value=state?.settings?.preferences||'';preference.placeholder='For example: I prefer beginner-friendly builds and short answers.';preference.disabled=!enabled.checked;enabled.onchange=()=>{preference.disabled=!enabled.checked;};const memoryLabel=el('label','ws-setting-check');memoryLabel.append(enabled,document.createTextNode('Remember my preferences'));dialog.append(memoryLabel,el('p','ws-settings-note','Only preferences you save here are remembered. Turning this off deletes them. Chat history is kept on this device, separately from memory.'),field('My preferences',preference));const save=btn('Save preferences',async()=>{save.disabled=true;try{const data=await api('memory',{enabled:enabled.checked,preferences:enabled.checked?preference.value:''});state={...state,settings:data.settings||data};message.textContent=enabled.checked?'Preferences saved.':'Memory is off and saved preferences have been removed.';}catch(e){if(!e.stale)message.textContent=e.message;}finally{save.disabled=false;}},'ws-primary');dialog.append(save,message);const privacy=el('details','ws-settings-details');privacy.append(el('summary','','About your questions'),el('p','','Your question, recent conversation and enabled preferences are processed by Repo Company’s self-hosted Wibsworth model. Private Wibs messages are not included. Conversations do not automatically become shared knowledge. Each member has 100 messages per day, resetting at midnight UTC; an accepted request counts even if the answer fails or is stopped.'),btn('Clear conversations on this device',()=>{threads=[];active=null;store();render();message.textContent='Conversations cleared on this device.'},'ws-text-button'));dialog.append(privacy);
    const correction=el('details','ws-settings-details');correction.append(el('summary','','Suggest a correction'));const product=el('select');for(const [id,name]of[['site','Website / launcher'],['account','Account'],['wibs','Wibs'],['wibsworth','Wibsworth'],['reparty','Reparty'],['morogue','Morogue'],['moratales','Moratales'],['manager','Velmora Manager']]){const o=el('option','',name);o.value=id;product.append(o);}const text=el('textarea');text.rows=3;text.maxLength=1200;const source=el('input');source.type='url';source.placeholder='https://repocompany.uk/…';correction.append(field('About',product),field('Suggested fact or correction',text),field('Official source link',source),el('p','ws-settings-note','I’ll check it against the available official references. A developer must approve new shared facts before I use them.'));const suggest=btn('Send for review',async()=>{suggest.disabled=true;try{const data=await api('correction',{product:product.value,text:text.value,sourceUrl:source.value});message.textContent='Thank you — your suggestion is saved for review. '+(data.verification?.summary||'It hasn’t changed shared knowledge yet.');text.value='';source.value='';}catch(e){if(!e.stale)message.textContent=e.message;}finally{suggest.disabled=false;}},'ws-primary');correction.append(suggest);dialog.append(correction);if(state?.developer){const review=el('details','ws-settings-details');review.append(el('summary','','Developer review'));if(state.maintenance?.pricingReviewDueAt){const date=new Date(state.maintenance.pricingReviewDueAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});review.append(el('p','','AI pricing review due '+date+'. Answers pause then until the provider’s free allowance and cost estimate have been checked.'));}const rows=el('div');review.append(btn('Load pending suggestions',async()=>{try{const data=await api('corrections');rows.replaceChildren();for(const entry of (data.corrections||data.items||[])){const row=el('article','ws-review-row');row.append(el('strong','',entry.product),el('p','',entry.text),el('p','',entry.sourceUrl||entry.source_url||''));if(entry.verification){const evidence=el('details','ws-settings-details');evidence.append(el('summary','','Reference check'),el('p','',entry.verification.summary||'Needs review'));for(const ref of entry.verification.references||[]){evidence.append(el('strong','',ref.title),el('p','',ref.text),el('p','',ref.url));}row.append(evidence);}const spoiler=el('input');spoiler.type='checkbox';spoiler.checked=true;const spoilerLabel=el('label','ws-setting-check');spoilerLabel.append(spoiler,document.createTextNode('Contains story spoilers'));row.append(spoilerLabel);for(const action of ['approve','reject'])row.append(btn(action==='approve'?'Approve fact':'Reject',async()=>{try{await api('review',{id:entry.id,action,spoiler:spoiler.checked});row.remove();message.textContent=action==='approve'?'Fact approved.':'Suggestion rejected.';}catch(e){if(!e.stale)message.textContent=e.message;}},'ws-text-button'));rows.append(row);}if(!rows.children.length)rows.append(el('p','','No pending suggestions.'));}catch(e){if(!e.stale)message.textContent=e.message;}},'ws-text-button'),rows);dialog.append(review);}if(!dialog.open)dialog.showModal();}
  shell.querySelector('.rc-sidebar-bottom')?.addEventListener('click',event=>{if(shell.dataset.workspaceView==='wibsworth'&&event.target.closest('.rc-account-settings')){event.stopImmediatePropagation();openSettings();}},true);
  document.addEventListener('repo-workspace-view',()=>{if(revealing&&shell.dataset.workspaceView!=='wibsworth')revealFinish?.();if(shell.dataset.workspaceView==='wibsworth'){refresh();if(busy&&!revealing){animate('thinking');replyView?.rig?.set('thinking');}}});
  addEventListener('focus',()=>{if(shell.open&&shell.dataset.workspaceView==='wibsworth')refresh();});
  addEventListener('repo-account-state',()=>{const id=account.state.user?.id||null;if(id===user)return;epoch++;requestId++;clearTimeout(usageTimer);clearTimeout(retryTimer);retryUntil=0;for(const r of requests)r.abort();controller?.abort();controller=null;user=id;busy=false;revealing=false;loadingState=false;state=null;lastState=0;sourcesPanel.hidden=true;ai.classList.remove('has-sources');dialog.close();dialog.replaceChildren();try{input.value=user?localStorage.getItem('repo-wibsworth-draft:'+user)||'':'';}catch{input.value='';}spoilers.checked=false;errorLine.textContent='';animate('idle');paintUsage(null);load();if(user&&shell.dataset.workspaceView==='wibsworth')refresh(true);});
  load();paintUsage(null);if(shell.dataset.workspaceView==='wibsworth')refresh(true);
})();
