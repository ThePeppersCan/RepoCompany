// Included inside the room module. Keep the same YouTube iframe, current time and
// room connection. YouTube owns selection, availability and persistence of its formats.
function createQualityControls() {
  const root = document.documentElement, tv = $('television');
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'studioQuality';
  button.className = 'studio-quality icon-button dark';
  button.hidden = true;
  button.setAttribute('aria-controls','qualityBar');
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-keyshortcuts','Q');
  button.innerHTML = '<svg viewBox="0 0 26 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="1.75" y="3" width="22.5" height="16" rx="3"/><path d="M6.5 8v6m5-6v6m-5-3h5M15 8v6h1.8a3 3 0 0 0 0-6Z"/></svg>';
  $('fullscreen').before(button);
  const bar = document.createElement('div');
  bar.id = 'qualityBar';
  bar.setAttribute('role','region');
  bar.setAttribute('aria-label','YouTube quality');
  bar.hidden = true;
  bar.innerHTML = '<div><strong>Video quality</strong><span id="currentResolution" aria-live="polite"></span><div>In YouTube, choose ⚙ Settings → Quality.</div></div><button type="button" id="qualityDone">Done</button>';
  tv.append(bar);
  const done = bar.querySelector('button');
  const names = {tiny:'144p',small:'240p',medium:'360p',large:'480p',hd720:'720p',hd1080:'1080p',hd1440:'1440p',hd2160:'2160p',hd2880:'2880p',hd4320:'4320p',highres:'High resolution'};
  let selectedId = null;
  function report(value) {
    const format = Object.hasOwn(names,value) ? names[value] : '';
    $('currentResolution').textContent = format ? ' · '+format : '';
    button.title = 'YouTube quality'+(format?' · '+format:'')+' (Q)';
    button.setAttribute('aria-label',button.title);
  }
  function display(open,focus=true) {
    if (open && button.hidden) return;
    bar.hidden = !open;
    button.setAttribute('aria-expanded',String(open));
    root.classList.toggle('studio-native-controls',open);
    tv.classList.remove('controls-asleep');
    if (focus) (open ? done : button).focus({preventScroll:true});
  }
  function update() {
    const pb=room?.playback;
    const id=playerReady && pb?.video_id && !sunoActive() && !vdoActive() ? pb.video_id : null;
    if (selectedId === id) return;
    selectedId=id;
    if (!bar.hidden) display(false,false);
    button.hidden=!id;
    report('');
  }
  button.onclick=()=>display(true);
  done.onclick=()=>display(false);
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.closest?.('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
    if ((!bar.hidden && e.key==='Escape')||(!button.hidden && e.key.toLowerCase()==='q')) {
      e.preventDefault();e.stopImmediatePropagation();display(bar.hidden);
    }
  },true);
  return {update,report};
}
const qualityControls=createQualityControls();
