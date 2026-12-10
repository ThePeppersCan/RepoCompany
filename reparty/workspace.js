(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const add = $('focusAdd'), form = $('addVideo');
 function setAdding(open) {
   form.hidden = !open;
   add.setAttribute('aria-expanded', String(open));
   (open ? $('videoUrl') : add).focus();
 }
 add.onclick = () => setAdding(form.hidden);
 $('cancelAdd').onclick = () => setAdding(false);
 const search = $('searchToggle'), searchBox = $('queueSearchBox');
 search.onclick = () => {
   searchBox.hidden = !searchBox.hidden;
   search.setAttribute('aria-expanded', String(!searchBox.hidden));
   if (!searchBox.hidden) $('queueSearch').focus();
   else if ($('queueSearch').value) {
     $('queueSearch').value = '';
     $('queueSearch').dispatchEvent(new Event('input'));
   }
 };
 // The same-origin portal owns the persistent player iframe and site navigation.
 // Style its Reparty dialog only while this room is mounted.
 const portal = window.frameElement?.closest('#repo-reparty');
 const nav = portal?.querySelector('.repo-reparty-bar');
 if (nav) {
   const style = portal.ownerDocument.createElement('link');
   style.rel = 'stylesheet';
   style.href = $('roomPortalStyles').href;
   portal.ownerDocument.head.append(style);
   portal.classList.add('room-view');
   nav.setAttribute('popover', 'auto');
   nav.setAttribute('role', 'dialog');
   nav.setAttribute('aria-label', 'Reparty navigation');
   const hideNav = () => { if (nav.matches(':popover-open')) nav.hidePopover(); };
   const selectNav = event => { if (event.target.closest('button:not([data-nav=more])')) hideNav(); };
   nav.addEventListener('click', selectNav);
   portal.addEventListener('close', hideNav);
   $('roomBrand').onclick = () => { nav.showPopover(); nav.querySelector('button')?.focus(); };
   addEventListener('pagehide', event => {
     if (event.persisted) return;
     hideNav();
     nav.removeEventListener('click', selectNav);
     portal.removeEventListener('close', hideNav);
     portal.classList.remove('room-view');
     for (const attr of ['popover','role','aria-label']) nav.removeAttribute(attr);
     style.remove();
   });
 } else {
   $('roomBrand').onclick = () => $('workspaceRooms').click();
 }
 const names={bg:'bg',surface:'panel',raised:'raised',ink:'ink',muted:'muted',accent:'accent',line:'line','on-accent':'on-accent'};
 addEventListener('message',event=>{
  if(parent===window||event.source!==parent||event.origin!==location.origin||event.data?.type!=='repo-workspace-theme')return;
  const values=event.data.vars;if(!values||typeof values!=='object')return;
  for(const [key,css] of Object.entries(names)){const value=values[key];if(typeof value==='string'&&value.length<200&&CSS.supports('color',value))document.documentElement.style.setProperty('--'+css,value);}
  document.documentElement.style.colorScheme=event.data.light?'light':'dark';
 });
})();
