// Share the launcher shell between the account dialog and the native Library.
// The existing tab handlers, routing and the Electron bridge retain ownership of actions.
(() => {
  'use strict';
  function connect(){
    const dialog=document.querySelector('#account-menu');
    if(!dialog||dialog.classList.contains('royal-index')||!window.RoyalSilk)return;
    const nav=dialog.querySelector('.account-tabs');
    const content=dialog.querySelector('#account-content');
    const header=dialog.querySelector('.account-header');
    const footer=dialog.querySelector('.account-footer');
    if(!nav||!content||!header||!footer)return;

    const paths={
      profile:'M4 21v-2.5a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6V21ZM16 6.6a4 4 0 1 1-8 0a4 4 0 1 1 8 0Z',
      library:'M3 4h4v16H3zM10 4h4v16h-4zM16 5l3-1 3 15-3 1Z',
      friends:'M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M12.5 7.5a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0ZM16 4a3.5 3.5 0 0 1 0 7M18 14a5 5 0 0 1 4 5v2',
      achievements:'M6 3h12v6c0 4-3 7-6 7s-6-3-6-7ZM6 5H2c0 4 1 7 5 8M18 5h4c0 4-1 7-5 8M12 16v5M8 21h8',
      toolshed:'M2 12V9.8L4.7 6h14.6L22 9.8V12h-8.3M10.3 12H2m.7 0v6a1.5 1.5 0 0 0 1.5 1.5h15.6a1.5 1.5 0 0 0 1.5-1.5v-6M8 6V3.5h8V6M10.3 10.6h3.4v4.2h-3.4z',
      settings:'M9.9 2l-.7 2.3-2 1.2L5 5l-2.3 4 1.7 1.7v2.6L2.7 15 5 19l2.2-.5 2 1.2.7 2.3h4.2l.7-2.3 2-1.2 2.2.5 2.3-4-1.7-1.7v-2.6L21.3 9 19 5l-2.2.5-2-1.2L14 2ZM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0Z',
      inventory:'M3 8l9-5 9 5v9l-9 5-9-5ZM3 8l9 5 9-5M12 13v9M7.5 5.5l9 5',
      binder:'M4 20V5q0-2 2-2h14v15H6q-4 0-1 3h15M9 3v15',
      shop:'M4 7h16l1 14H3ZM8 9V6a4 4 0 1 1 8 0v3'
    };
    const element=(tag,cls)=>{
      const el=document.createElement(tag);
      el.className=cls;
      return el;
    };
    const friends=element('aside','royal-roster');
    friends.setAttribute('aria-label','Friends');
    const field=element('div','royal-field');
    field.setAttribute('aria-hidden','true');
    const openLibrary=element('button','royal-open-library');
    openLibrary.type='button';
    openLibrary.textContent='Open library →';
    openLibrary.onclick=()=>dialog.querySelector('#launcher-library-tab')?.click();
    footer.append(openLibrary);
    dialog.classList.add('royal-index');
    header.after(field,friends);
    const silk=new window.RoyalSilk(field);
    // Reparty is a full-window modal. An account page can stay open below
    // it, or be opened on top of an existing room. Follow modal open order,
    // including keyboard navigation, without changing focus or room state.
    function watchRoom(){
      const room=document.getElementById('repo-reparty');
      // The workspace can mount after the account shell.
      if(!room){
        window.addEventListener('repo-media-state',watchRoom,{once:true});
        return;
      }
      let roomOnTop=room.open && !dialog.contains(document.activeElement);
      const updateCover=records=>{
        for(const record of records){
          if(record.oldValue===null)roomOnTop=record.target===room;
        }
        const covered=roomOnTop && room.open && dialog.open;
        if(dialog.hasAttribute('data-royal-covered')===covered)return;
        dialog.toggleAttribute('data-royal-covered',covered);
        window.dispatchEvent(new Event('repo-account-cover'));
      };
      const cover=new MutationObserver(updateCover);
      for(const node of [room,dialog])cover.observe(node,{attributeFilter:['open'],attributeOldValue:true});
      updateCover([]);
    }
    watchRoom();
    const wide=matchMedia('(min-width: 951px) and (min-height: 555px)');
    const items=()=>[...nav.querySelectorAll('[role="tab"]')];
    let lastUser='', ownFriends, slot, cachedRail='', portrait=null;
    function profileCard(page,user){
      const cards=window.RoyalFriends;
      const name=page?.dataset.player?.toLowerCase()||'';
      // Never request a private or failed profile's artwork. Each lookup
      // belongs to a particular visit, including consecutive player visits.
      if(!page||!cards||!user||(name&&page.dataset.state!=='ready')){
        portrait=null;
        return null;
      }
      const current=portrait?.user===user&&portrait.name===name;
      if(!current||Date.now()-portrait.at>60000){
        const visit=portrait={user,name,at:Date.now(),card:current?portrait.card:name?null:cards.mine()};
        const request=name?cards.visit(name):cards.load().then(cards.mine);
        request.then(card=>{
          if(visit!==portrait||!dialog.open||window.repoAccount.state.user?.id!==user)return;
          visit.card=card;
          silk.setCard(card);
        });
      }
      return portrait.card;
    }
    function layout(){
      if(!dialog.open)return;
      const vertical=wide.matches;
      nav.setAttribute('aria-orientation',vertical?'vertical':'horizontal');
      const active=nav.querySelector('[aria-selected="true"]');
      const y=active?.offsetTop||0;
      const full=header.offsetHeight;
      dialog.style.setProperty('--royal-top',full+'px');
      nav.style.setProperty('--selected-top',y+'px');
      nav.style.setProperty('--selected-height',(active?.offsetHeight||0)+'px');
      dialog.style.setProperty('--royal-nav-end',(nav.offsetHeight+nav.offsetTop)+'px');
      if(ownFriends&&slot){
        if(vertical && ownFriends.parentNode!==friends)friends.replaceChildren(ownFriends);
        else if(!vertical && ownFriends.parentNode!==slot)slot.prepend(ownFriends);
      }
    }
    function sync(){
      if(!dialog.open){
        silk.stop();
        portrait=null;
        friends.replaceChildren();
        ownFriends=slot=null;
        return;
      }
      for(const button of items()){
        if(button.querySelector('.royal-tab-icon'))continue;
        const key=button.dataset.tab||'library';
        if(!paths[key])continue;
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('class','royal-tab-icon');
        svg.setAttribute('viewBox','0 0 24 24');
        svg.setAttribute('aria-hidden','true');
        const shape=document.createElementNS(svg.namespaceURI,'path');
        shape.setAttribute('d',paths[key]);
        svg.append(shape);button.prepend(svg);
      }
      const library=dialog.querySelector('#launcher-library-panel');
      const native=library&&dialog.dataset.launcherLibrary==='true';
      const key=native?'library':dialog.dataset.accountTab||'profile';
      const panel=native?library:content;
      const user=window.repoAccount?.state?.user?.id||'';
      if(user!==lastUser){
        friends.replaceChildren();ownFriends=slot=null;lastUser=user;
        portrait=null;
        silk.stop();
      }
      const own=panel.querySelector('.profile-page:not(.player-profile)');
      if(own){
        const container=own.querySelector('.profile-sidebar');
        if(container&&container!==slot){
          slot=container;
          ownFriends=slot.querySelector('section:first-child');
          friends.replaceChildren();
        }
      }
      if(!own){
        ownFriends=slot=null;
        const html=wide.matches&&user?window.repoProfile.profileFriends(window.repoAccount.state):'';
        if(html!==cachedRail || !friends.hasChildNodes()){
          friends.innerHTML=html;
          if(html)window.repoAvatar?.hydrate(friends);
          cachedRail=html;
        }
      }else cachedRail='';
      openLibrary.hidden=!library||!own;
      if(dialog.dataset.royalPage!==key)dialog.dataset.royalPage=key;
      dialog.classList.toggle('royal-owner',!!own);
      layout();
      const player=panel.querySelector('.player-profile');
      const card=profileCard(player||own,user);
      if(!user)silk.stop();
      else silk.show(player?'player':key,panel,()=>panel.querySelector('.profile-identity,.rf-head,.a-top')?.offsetHeight||({library:201,achievements:160,friends:127,settings:132}[key]||166),card);
    }
    window.addEventListener('repo-friend-cards',()=>{
      if(!portrait||portrait.name||portrait.user!==window.repoAccount.state.user?.id)return;
      silk.setCard(portrait.card=window.RoyalFriends.mine());
    });
    // The preload selects Library by changing data-launcher-library. Observe only
    // route changes and direct panel replacements, not avatar/slider mutations.
    // A profile link in the rail can originate on the native Library.
    // Let the launcher deactivate its panel before the menu opens the player.
    friends.addEventListener('click',event=>{
      if(dialog.dataset.launcherLibrary==='true' && event.target.closest('[data-friend-profile],[data-add-friend]')){
        const player=event.target.closest('[data-friend-profile]');
        if(player)player.dataset.fromLibrary='true';
        nav.querySelector('[data-tab="profile"]')?.click();
      }
    },true);
    const watcher=new MutationObserver(sync);
    watcher.observe(dialog,{attributes:true,attributeFilter:['open','data-account-tab','data-launcher-library']});
    watcher.observe(content,{childList:true});
    watcher.observe(nav,{childList:true});
    // Native Library can update selection after the account route has rendered.
    new MutationObserver(layout).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-selected']});
    const size=new ResizeObserver(layout);
    size.observe(header);
    size.observe(nav);
    wide.addEventListener('change',sync);
    nav.addEventListener('keydown',event=>{
      if(!wide.matches||!['ArrowUp','ArrowDown'].includes(event.key))return;
      const list=items();
      event.preventDefault();
      const i=list.indexOf(event.target.closest('[role="tab"]'));
      const target=list[(i+(event.key==='ArrowDown'?1:-1)+list.length)%list.length];
      target?.click();
      target?.focus({preventScroll:true});
    });
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',connect,{once:true});
  else connect();
})();
