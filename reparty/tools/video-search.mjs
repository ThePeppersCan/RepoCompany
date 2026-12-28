// One composer. Pasted links always use the room's original provider parsers.
// Only an explicit search sends a phrase to YouTube.
export function installVideoSearch({token, parseVideo, add, error}) {
  const $ = id => document.getElementById(id);
  const panel = $('playlistPanel'), queue = $('queue'), form = $('addVideo');
  const input = $('videoUrl'), action = $('addButton'), open = $('focusAdd');
  const node = (tag, cls, parent, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent?.append(el);
    return el;
  };
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const magnifier = icon('M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5');
  const check = action.innerHTML;
  const heading = node('div', 'video-search-title');
  const back = node('button', '', heading);
  back.type = 'button';
  back.id = 'videoSearchBack';
  back.setAttribute('aria-label','Return to playlist');
  back.innerHTML = icon('M19 12H4m6-6-6 6 6 6');
  node('strong', '', heading, 'YouTube');
  const count = node('span','',heading);
  heading.hidden = true;
  $('playlistHeading').before(heading);
  const matches = node('section','video-matches');
  matches.id = 'videoMatches';
  matches.setAttribute('aria-label','YouTube videos');
  matches.hidden = true;
  const status = node('div','video-search-status',matches);
  status.setAttribute('role','status');
  const list = node('div','video-results',matches);
  queue.after(matches);
  let enabled = false, checking, request, adding = false, scroll = 0;
  // The identifying part or day number often falls just beyond line two.
  // Surface that suffix beside the channel only when the title is clipped.
  const titles = new ResizeObserver(entries => {
    for (const {target} of entries) {
      const suffix = target.nextElementSibling.querySelector('.match-episode');
      if (suffix) suffix.hidden = target.scrollHeight <= target.clientHeight + 1;
    }
  });
  // A plain eleven-letter word (e.g. "documentary") also parses as a
  // YouTube ID. Prefer search for words and retain URL and mixed-ID entry.
  const isLink = text => (parseVideo(text) && !/^(?:[A-Za-z][a-z]{10}|[A-Z]{11})$/.test(text)) ||
    /(?:[a-z][a-z\d+.-]*:\/\/|(?:https?|mailto|javascript|data):|(?:^|[\s(<])(?:\/\/|www\.|(?:[\p{L}\d-]+\.)+\p{L}{2,}(?=[:/?#\s)>]|$)))/iu.test(text);
  function updateAction() {
    const value = input.value.trim();
    const search = enabled && (!value || !isLink(value));
    const label = search ? 'Search YouTube' : 'Add to playlist';
    if (action.title !== label) {
      action.title = label;
      action.setAttribute('aria-label', label);
      action.innerHTML = search ? magnifier : check;
      input.enterKeyHint = search ? 'search' : 'go';
    }
  }
  async function capability() {
    if (enabled || checking || !token()) return checking;
    checking = (async () => {
      try {
        const response = await fetch('/reparty/search', {
          headers:{Authorization:'Bearer '+token()}, signal:AbortSignal.timeout(6500), cache:'no-store'
        });
        if (!response.ok || !(await response.json()).enabled) return;
        enabled = true;
        open.innerHTML = icon('M12 4v16M4 12h16')+'Add video';
        open.title = 'Search YouTube or paste a link';
        input.inputMode = 'text';
        input.placeholder = 'Search YouTube or paste link';
        input.setAttribute('aria-label','Search YouTube or paste a YouTube, Suno or VDO.Ninja link');
        updateAction();
      } catch { /* Keep link entry available offline. */ }
      finally { checking = null; }
    })();
    return checking;
  }
  function dismiss(focus = false) {
    request?.abort();
    request = null;
    if (matches.hidden) return;
    heading.hidden = matches.hidden = true;
    panel.classList.remove('show-video-results');
    matches.removeAttribute('aria-busy');
    titles.disconnect();
    list.replaceChildren();
    status.textContent = count.textContent = '';
    queue.scrollTop = scroll;
    if (focus) { input.focus({preventScroll:true}); input.select(); }
    updateAction();
  }
  function showStatus(message, loading = false) {
    matches.setAttribute('aria-busy',String(loading));
    status.classList.toggle('searching',loading);
    status.textContent = message;
    count.textContent = '';
    titles.disconnect();
    list.replaceChildren();
  }
  function duration(seconds) {
    const n = Math.floor(seconds);
    if (!Number.isFinite(n) || n <= 0) return '';
    const pad = num => String(num).padStart(2,'0');
    return (n >= 3600 ? Math.floor(n/3600)+':'+pad(Math.floor(n/60)%60) : Math.floor(n/60))+':'+pad(n%60);
  }
  async function choose(item, button) {
    if (adding || action.disabled || matches.hidden || !button.isConnected) return;
    adding = true;
    input.readOnly = true;
    button.setAttribute('aria-busy','true');
    try {
      await add({id:item.id, title:item.title.slice(0,160)});
    } catch (e) { error(e); }
    finally {
      adding = false;
      input.readOnly = false;
      button.removeAttribute('aria-busy');
    }
  }
  function render(items) {
    const valid = items.filter(item => /^[\w-]{11}$/.test(item?.id) && typeof item.title === 'string' && item.title).slice(0,15);
    if (!valid.length) { showStatus('No videos found. Try another search.'); return; }
    showStatus('');
    count.textContent = valid.length+' '+(valid.length === 1 ? 'video' : 'videos');
    const fragment = document.createDocumentFragment();
    for (const [index,item] of valid.entries()) {
      const row = node('button','video-match',fragment);
      row.type = 'button';
      row.title = item.title;
      row.style.setProperty('--index',Math.min(index,6));
      row.setAttribute('aria-label','Add '+item.title+(item.channel?' by '+item.channel:'')+' to playlist');
      const cover = node('span','match-cover',row);
      const img = node('img','',cover);
      img.alt = ''; img.loading = index < 10 ? 'eager' : 'lazy'; img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => img.hidden = true;
      img.src = 'https://i.ytimg.com/vi/'+item.id+'/mqdefault.jpg';
      const time = duration(item.duration);
      if (time) node('small','',cover,time);
      const text = node('span','match-copy',row);
      const title = node('b','',text,item.title);
      const meta = node('small','',text);
      node('span','match-channel',meta,item.channel);
      const part = item.title.match(/\b(?:part|day|episode|pt\.?|ep\.?)\s*#?\d{1,4}\b/i);
      if (part) {
        node('span','match-episode',meta,part[0]).hidden = true;
        titles.observe(title);
      }
      node('span','match-plus',row).innerHTML = icon('M12 5v14M5 12h14');
      row.onclick = () => choose(item,row);
    }
    list.append(fragment);
    matches.scrollTop = 0;
  }
  async function search(value) {
    request?.abort();
    const controller = request = new AbortController();
    if (matches.hidden) scroll = queue.scrollTop;
    heading.hidden = matches.hidden = false;
    panel.classList.add('show-video-results');
    matches.scrollTop = 0;
    if ([...value].length > 120) { showStatus('Shorten your search to 120 characters.'); return; }
    showStatus('Searching YouTube…',true);
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/reparty/search?q='+encodeURIComponent(value), {
        headers:{Authorization:'Bearer '+token()}, cache:'no-store', signal:controller.signal
      });
      const data = await response.json();
      if (request !== controller) return;
      if (!response.ok) {
        showStatus(response.status === 429 && typeof data.error === 'string' ? data.error :
          'Search unavailable. Try again or paste a link.');
      } else render(Array.isArray(data.items) ? data.items : []);
    } catch {
      if (request === controller) showStatus('Search unavailable. Try again or paste a link.');
    } finally {
      clearTimeout(timeout);
      if (request === controller) request = null;
    }
  }
  back.onclick = () => dismiss(true);
  input.addEventListener('input', () => { dismiss(); updateAction(); });
  input.addEventListener('keydown', event => {
    if (event.isComposing || matches.hidden || !list.childElementCount) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      (event.key === 'ArrowDown' ? list.firstElementChild : list.lastElementChild).focus();
    }
  });
  list.addEventListener('keydown', event => {
    const row = event.target.closest('.video-match');
    if (!row || !['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    ((event.key === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling) || input).focus();
  });
  const visibility = new MutationObserver(() => {
    if (panel.hidden || form.hidden) dismiss();
    if (!panel.hidden) { capability(); updateAction(); }
  });
  for (const target of [panel,form]) visibility.observe(target,{attributeFilter:['hidden']});
  return {
    async submit(value) {
      if (adding) return true;
      if (!value || isLink(value)) return false;
      if (!enabled) await capability();
      if (form.hidden || panel.hidden || input.value.trim() !== value) return true;
      if (!enabled) return false;
      if (!request) search(value);
      return true;
    },
    reset() { dismiss(); input.value = ''; updateAction(); }
  };
}
