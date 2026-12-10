(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const layout = document.querySelector('.watch-layout');
 const minQueue = 44;
 const pane = window.repoPaneResize.mount({
   host:layout, edge:'bottom', key:'reparty-room-playlist-height', label:'Resize video and room playlist',
   min:minQueue, max:1600,
   initial:() => layout.clientHeight < 420 ? 84 : 122,
   available:() => layout.clientHeight - Math.min(218, Math.round(layout.clientHeight * .58)) - 30,
   inset:() => 14, // Bottom padding plus half of the gap between the two panes.
   apply:height => {
     layout.style.setProperty('--queue-height', height + 'px');
     $('queue').hidden = height <= minQueue;
   }
 });
 pane.setAttribute('aria-controls', 'playlistPanel');
 pane.title = 'Drag to resize video and playlist. Double-click to reset.';

 const roster = $('roomRoster'), people = $('participants'), more = $('morePeople'), dialog = $('rosterDialog');
 function fitPeople() {
   if (dialog.open) return;
   const members = [...people.children];
   if (!members.length) { more.hidden = true; return; }
   const styles = getComputedStyle(roster);
   const width = parseFloat(styles.getPropertyValue('--member-width'));
   const gap = parseFloat(styles.columnGap);
   const available = roster.clientWidth;
   const fits = Math.floor((available + gap) / (width + gap));
   const shown = fits >= members.length ? members.length : Math.max(0, Math.floor((available - 52) / (width + gap)));
   members.forEach((member, i) => { member.hidden = i >= shown; });
   more.hidden = shown === members.length;
   more.textContent = '+' + (members.length - shown);
   more.setAttribute('aria-label', 'Show all ' + members.length + ' people in this room');
   more.title = more.getAttribute('aria-label');
 }
 new ResizeObserver(fitPeople).observe(roster);
 new MutationObserver(fitPeople).observe(people, {childList:true});
 more.onclick = () => {
   $('rosterList').append(people);
   for (const member of people.children) member.hidden = false;
   dialog.showModal();
 };
 dialog.addEventListener('close', () => {
   roster.prepend(people);
   fitPeople();
   (more.hidden ? $('workspaceRooms') : more).focus({preventScroll:true});
 });
 const add = $('focusAdd'), form = $('addVideo');
 function revealQueue() {
   if ($('playlistPanel').offsetHeight < 100) pane.dispatchEvent(new Event('repo-reset-pane'));
 }
 function setAdding(open) {
   if (open) {
     revealQueue();
     if (!searchBox.hidden) search.click();
   }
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
   if (!searchBox.hidden) {
     revealQueue();
     if (!form.hidden) setAdding(false);
     $('queueSearch').focus();
   }
   else if ($('queueSearch').value) {
     $('queueSearch').value = '';
     $('queueSearch').dispatchEvent(new Event('input'));
   }
 };
 document.addEventListener('keydown', event => {
   if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
   if (form.contains(document.activeElement)) { event.preventDefault(); setAdding(false); }
   else if (searchBox.contains(document.activeElement) && !$('queueSearch').value) {
     event.preventDefault(); search.click(); search.focus();
   }
 });
 const portal = window.frameElement?.closest('#repo-reparty');
 if (portal) {
   const style = portal.ownerDocument.createElement('link');
   style.rel = 'stylesheet';
   style.href = $('roomPortalStyles').href;
   portal.ownerDocument.head.append(style);
   portal.classList.add('room-view');
   addEventListener('pagehide', event => {
     if (event.persisted) return;
     portal.classList.remove('room-view');
     style.remove();
   });
 }
 const names={bg:'bg',surface:'panel',raised:'raised',ink:'ink',muted:'muted',accent:'accent',line:'line','on-accent':'on-accent'};
 addEventListener('message',event=>{
  if(parent===window||event.source!==parent||event.origin!==location.origin||event.data?.type!=='repo-workspace-theme')return;
  const values=event.data.vars;if(!values||typeof values!=='object')return;
  for(const [key,css] of Object.entries(names)){const value=values[key];if(typeof value==='string'&&value.length<200&&CSS.supports('color',value))document.documentElement.style.setProperty('--'+css,value);}
  document.documentElement.style.colorScheme=event.data.light?'light':'dark';
 });
})();
