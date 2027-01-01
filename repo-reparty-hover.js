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
