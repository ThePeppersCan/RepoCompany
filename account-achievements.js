(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = n => Number(n).toLocaleString('en-GB');
  const model = window.achievementModel;
  const state = () => window.repoAchievementState;
  const motion = () => window.RoyalMixer?.motion || matchMedia('(prefers-reduced-motion: reduce)');
  const pageSize = 40;
  const gameOrder = ['morogue','comp-run','craftydd','moratales','manager'];
  let games, awards, pending, failed = false, panel, host, context, owner;
  let game = '', filter = 'All', page = 0, selected = '', search, revealAll = false;
  const revealed = new Set();
  const get = selector => panel.querySelector(selector);
  const byGame = id => games.find(g => g.id === id);
  const records = id => id ? byGame(id).achievements : awards;
  const item = id => awards.find(a => a.id === id);
  const mine = a => state()?.mine?.[a.id];
  const unlocked = a => !!mine(a)?.unlocked_at;
  const visible = a => unlocked(a) || model.visible(a, revealAll, revealed);
  const name = a => visible(a) ? a.name : 'Secret achievement';
  const description = a => visible(a) ? a.description : 'Reveal this achievement to see its name and requirement.';
  const totalScore = () => state()?.repoScore ?? context.state.social?.profile?.repo_score;
  const earned = () => totalScore() == null ? '—' : fmt(totalScore());
  const percentage = a => {
    const n = state()?.global?.[a.id]?.percent;
    return n == null ? '—' : n > 0 && n < .1 ? '<0.1%' : Number(n).toFixed(1) + '%';
  };
  const icons = {
    cup:'M6 3h12v6c0 4-3 7-6 7s-6-3-6-7ZM6 5H2c0 4 1 7 5 8M18 5h4c0 4-1 7-5 8M12 16v5M8 21h8',
    lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3',
    search:'M17.5 10.3a7.2 7.2 0 1 1-14.4 0 7.2 7.2 0 0 1 14.4 0ZM15.4 15.4 21 21',
    ok:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l2.5 2.5L16 9',
    tick:'M4.5 12.5 10 18l10-11', next:'m9 5 7 7-7 7', prev:'m15 5-7 7 7 7',
    arrow:'M4 12h16m-7-7 7 7-7 7', back:'M20 12H4m7-7-7 7 7 7'
  };
  function icon(key, width=18) {
    return `<svg class="a-icon" aria-hidden="true" viewBox="0 0 24 24" width="${width}" height="${width}"><path d="${icons[key]}"/></svg>`;
  }
  const score = (n,full=true) => `<span class="a-mini"><img alt="" src="account-assets/royal-wibs-small.svg">${n}${full?' RepoScore':''}</span>`;
  const notice = () => {
    const text = state()?.error || (state()?.signedIn ? '' : 'Sign in and play to earn achievements and build your RepoScore.');
    return text ? `<p class="a-note" role="status">${esc(text)}</p>` : '';
  };

  function load() {
    if (pending || games) return;
    pending = fetch('/assets/achievements/catalogue.json').then(r => {
      if (!r.ok) throw Error();
      return r.json();
    }).then(data => {
      games = gameOrder.map(id => data.games.find(g => g.id === id)).filter(Boolean)
        .map(g=>({...g,achievements:g.achievements.map(a=>({...a,game:g.id}))}));
      awards = games.flatMap(g => g.achievements);
      if (!awards.length) throw Error();
      if (!byGame(game)) game = '';
      failed = false;
    }).catch(() => {
      games = awards = null;
      failed = true;
    }).finally(() => {
      pending = null;
      if (panel?.isConnected) paint();
    });
  }

  // The sheet is only requested once an unlocked or visible badge approaches the viewport.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      loadBadge(entry.target);
      observer.unobserve(entry.target);
    }
  }, {root:document.getElementById('account-content'),rootMargin:'400px'});
  function loadBadge(el) {
    el.style.backgroundImage = `url("${el.dataset.sheet}")`;
  }
  function badge(a) {
    const art = visible(a) && a.art;
    if (!art) return `<span class="a-item a-hidden" aria-hidden="true">${icon('lock',26)}</span>`;
    const {sheet,sheetWidth:w,sheetHeight:h,width,height,x,y} = art;
    const size = `${w/width*100}% ${h/height*100}%`;
    const position = `${x/(w-width||1)*100}% ${y/(h-height||1)*100}%`;
    return `<span class="a-item" aria-hidden="true" data-sheet="${esc(sheet)}" style="background-size:${size};background-position:${position}"></span>`;
  }
  function artwork(g) {
    const motion = window.repoGameBanners?.artwork(g.id);
    if (motion) return motion;
    if (g.id==='craftydd') return '<span class="profile-game-banner banner-craftydd" aria-hidden="true"><img class="profile-banner-art" src="/original-case-assets/craftydd/prospect.webp" alt=""><img class="profile-banner-logo" src="/original-case-assets/craftydd/wordmark.png" alt=""></span>';
    const logo = g.id === 'manager'
      ? '<svg class="profile-banner-logo" viewBox="57 178 2073 432"><image width="2167" height="725" href="original-case-assets/manager-logo-clean.png"/></svg>'
      : `<img class="profile-banner-logo" src="original-case-assets/${g.id==='comp-run'?'comp-run/comp-run':g.id}-logo.png" alt="">`;
    const art = g.id === 'comp-run' ? 'original-case-assets/comp-run/hero-art.webp' : `account-assets/${g.id}-activity-banner-v1.png`;
    return `<span class="profile-game-banner banner-${g.id}" aria-hidden="true"><img class="profile-banner-art" src="${art}" alt="">${logo}</span>`;
  }
  function progress(a) {
    const record = mine(a);
    if (record?.unlocked_at) {
      const date = new Date(record.unlocked_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
      return `<span class="a-ok">${icon('ok',17)}Unlocked ${esc(date)}</span>`;
    }
    const target = a.progress?.target;
    if (!visible(a) || !state()?.signedIn || !(target>1)) return `<span class="a-off">${icon('lock',15)} Locked</span>`;
    const value = Math.min(target,Math.max(0,record?.progress||0));
    return `<span class="a-progress"><progress value="${value}" max="${target}" aria-label="${esc(name(a))} progress"></progress>
      <span>${fmt(value)} / ${fmt(target)} ${esc(a.progress.unit)}</span></span>`;
  }
  function reveal(a) {
    return visible(a) ? '' : `<button class="a-cta" data-ach-reveal="${a.id}">Reveal secret</button>`;
  }
  function sharedStats(id) {
    const list = records(id);
    const total = id ? byGame(id).totalRepoScore : games.reduce((sum,g)=>sum+g.totalRepoScore,0);
    const count = list.filter(unlocked).length;
    const points = id ? state()?.summary?.(id)?.score : totalScore();
    return `${count} / ${list.length} unlocked · ${points==null?'—':fmt(points)} / ${fmt(total)} RepoScore`;
  }
  function matching(id,status) {
    const list = records(id);
    if (status==='Unlocked') return list.filter(unlocked).sort((a,b) =>
      new Date(mine(b).unlocked_at)-new Date(mine(a).unlocked_at) || b.number-a.number);
    if (status==='Locked') return list.filter(a => !unlocked(a));
    if (status==='In progress') return list.filter(a => !unlocked(a) && visible(a) && mine(a)?.progress>0);
    return list;
  }
  function mosaicList() {
    if (game || filter!=='All') return matching(game,filter);
    // Interleave four at a time. A shorter series simply drops out when exhausted.
    const groups = games.map(g => matching(g.id,'Unlocked').concat(matching(g.id,'Locked')));
    const list = [];
    for (let start=0;start<Math.max(...groups.map(group=>group.length));start+=4) {
      for (const group of groups) list.push(...group.slice(start,start+4));
    }
    return list;
  }
  function tile(a) {
    const active = selected===a.id;
    const done = unlocked(a);
    return `<button data-tile="${a.id}" aria-pressed="${active}" tabindex="${active?0:-1}" class="${done?'lit':''}"
        aria-label="${esc(name(a))}, ${esc(byGame(a.game).name)}, ${done?'Unlocked':'Locked'}">
        ${badge(a)}${visible(a)?icon(done?'tick':'lock',15):''}</button>`;
  }
  function info(a) {
    const g = byGame(a.game);
    return `<div class="a-ti-top">
        <span class="visually-hidden">${esc(g.name)}</span>${artwork(g)}
        <button class="a-emblem" data-ach-detail="${a.id}" aria-label="Inspect ${esc(name(a))}">${badge(a)}</button>
      </div>
      <div class="a-ti-low">
        <div class="a-over">${visible(a)?esc(a.category):'Secret'}</div>
        <h3>${esc(name(a))}</h3><p>${esc(description(a))}</p>${reveal(a)}
        <div class="a-result">${progress(a)}${score('+'+a.repoScore)}</div>
      </div>`;
  }
  function mosaic() {
    const list = mosaicList();
    const pages = Math.max(1, Math.ceil(list.length/pageSize));
    page = Math.min(page,pages-1);
    const start = page*pageSize;
    const group = list.slice(start,start+pageSize);
    if (!group.some(a => a.id===selected)) selected = group[0]?.id || '';
    const count = state()?.signedIn && state().repoScore==null ? '—' : awards.filter(unlocked).length;
    return `<section class="a-base${game?' ach-game-view':''}" data-ach-game-view="${game}">
      <header class="a-top">
        <div class="a-line"><h2>Achievements</h2>
          <button class="a-total" data-ach-search="all" title="${esc(sharedStats(''))}">
            <span class="a-unlocked">${icon('cup',19)}<b>${count}</b> / ${awards.length} unlocked</span><i></i>${score(earned())}
          </button>
        </div>
        <div class="a-line">
          <nav class="a-switch ach-breadcrumb" aria-label="Filter by game">
            <button data-ach-game="" aria-pressed="${!game}">All games</button>
            ${games.map(g=>`<button class="ach-game-card" data-ach-game="${g.id}" aria-pressed="${game===g.id}" title="${esc(sharedStats(g.id))}">${esc(g.name)}</button>`).join('')}
          </nav>
          <button class="a-link" data-ach-search="current" aria-keyshortcuts="/">${icon('search')} Search</button>
        </div>
      </header>
      ${notice()}
      <div class="a-mosaic">
        <div class="a-mosaic-main">
          <div class="a-line"><h3>Collection</h3>
            <div class="a-switch" role="group" aria-label="Filter by status">
              ${['All','Unlocked','Locked'].map(v=>`<button data-ach-filter="${v}" aria-pressed="${filter===v}">${v}</button>`).join('')}
            </div>
          </div>
          <div class="a-grid">${group.map(tile).join('') || `<div class="a-empty">${icon('cup',32)}
            <p>${filter==='Unlocked'?'No achievements unlocked yet.':'No locked achievements left.'}</p>
            <button class="a-link" data-ach-filter="All">Show all achievements</button></div>`}</div>
          <div class="a-line a-mfoot"><span role="status">${list.length?`${start+1}–${start+group.length} of ${list.length}`:'0 achievements'}</span>
            <div class="a-pager">
              <button data-ach-page="-1" aria-label="Previous page" ${page===0?'disabled':''}>${icon('prev')}</button>
              <span>${page+1} / ${pages}</span>
              <button data-ach-page="1" aria-label="Next page" ${page===pages-1?'disabled':''}>${icon('next')}</button>
            </div>
          </div>
        </div>
        <aside class="a-tile-info" aria-live="polite">${selected?info(item(selected)):'<div class="a-empty">Choose an achievement to see its details.</div>'}</aside>
      </div>
    </section>`;
  }
  function selectTile(id) {
    selected = id;
    for (const el of panel.querySelectorAll('[data-tile]')) {
      const active = el.dataset.tile===id;
      el.setAttribute('aria-pressed',String(active));
      el.tabIndex = active?0:-1;
    }
    const card = get('.a-tile-info');
    card.innerHTML = info(item(id));
    loadVisible(card);
    if (!motion().matches) {
      get('.a-emblem').animate([{transform:'translateY(4px) scale(.94)',opacity:.66},{transform:'none',opacity:1}],
        {duration:420,easing:'cubic-bezier(.22,.75,.19,1)'});
      get('.a-ti-low').animate([{opacity:.6},{opacity:1}],{duration:350});
    }
  }
  function loadVisible(root) {
    root.querySelectorAll('[data-sheet]').forEach(loadBadge);
  }

  function options(list, current) {
    return list.map(([id,label])=>`<option value="${esc(id)}" ${id===current?'selected':''}>${esc(label)}</option>`).join('');
  }
  function catalogue() {
    const s = search;
    return `<section class="a-catalogue" aria-label="Achievement catalogue">
      <div class="a-cat-top a-line"><button class="a-link" data-ach-back>${icon('back')} Achievements</button>${score(earned())}</div>
      <div class="a-line"><h2>All achievements</h2>
        <label class="a-find">${icon('search',19)}
          <input type="search" id="ach-search" placeholder="Search achievements" aria-label="Search achievements" value="${esc(s.query)}" maxlength="150" autocomplete="off">
        </label>
      </div>
      <div class="a-filters">
        <select id="ach-game" aria-label="Game">${options([['','All games'],...games.map(g=>[g.id,g.name])],s.game)}</select>
        <select id="ach-status" aria-label="Status">${options([['All','All statuses'],['Unlocked','Unlocked'],['In progress','In progress'],['Locked','Locked']],s.filter)}</select>
        <select id="ach-category" aria-label="Category"></select>
        <select id="ach-sort" aria-label="Sort achievements">${options([['default','Default order'],['score-desc','Highest score'],['score-asc','Lowest score'],['name','Name (A–Z)']],s.sort)}</select>
        <label><input id="ach-reveal-all" type="checkbox" ${revealAll?'checked':''}> Reveal secret achievements</label>
      </div>
      ${notice()}
      <div class="a-line a-cat-meta"><span id="ach-result-count" role="status"></span><span class="a-game-stats"></span></div>
      <div class="a-cat-list ach-list" id="ach-list"></div>
    </section>`;
  }
  function categories() {
    const source = records(search.game);
    const values = [...new Set(source.filter(visible).map(a => a.category))].map(k => [k,k]);
    if (source.some(a => !visible(a))) values.push(['secret','Secret achievements']);
    if (!values.some(([v]) => v===search.category)) search.category='all';
    get('#ach-category').innerHTML = options([['all','All categories'],...values],search.category);
  }
  function results(keep=false) {
    observer.disconnect();
    const s = search, list = get('#ach-list');
    const offset = keep ? list.scrollTop : 0;
    const needle = s.query.trim().toLocaleLowerCase('en-GB');
    const source = matching(s.game,s.filter);
    const shown = new Set([...revealed,...source.filter(unlocked).map(a=>a.id)]);
    const matches = model.select(source,{
      category:s.category,sort:s.sort,revealAll,revealed:shown
    }).filter(a => [name(a),description(a),byGame(a.game).name,visible(a)?a.category:''].join(' ').toLocaleLowerCase('en-GB').includes(needle));
    get('#ach-result-count').textContent = matches.length + (matches.length===1?' achievement':' achievements');
    get('.a-game-stats').textContent = sharedStats(s.game);
    const g = byGame(s.game);
    get('.a-game-stats').title = g ? g.genre+' · '+g.description : '';
    list.innerHTML = matches.map(a=>`<button class="a-row ach-row${unlocked(a)?' lit':''}" data-ach-detail="${a.id}">
      ${badge(a)}
      <span class="a-row-main"><strong>${esc(name(a))}</strong><span>${esc(byGame(a.game).name)} · ${visible(a)?esc(a.category):'Secret'}</span></span>
      ${progress(a)}
      <span class="a-global" title="Of signed-in players who started this game since achievement tracking began">${esc(percentage(a))}<small>of players</small></span>
      ${score('+'+a.repoScore,false)}${icon('next')}
    </button>`).join('') ||
      `<div class="a-empty">${icon('search',32)}<h3>No achievements found</h3><p>Try another name or clear your filters.</p><button class="a-link" data-ach-clear>Clear filters</button></div>`;
    list.scrollTop = offset;
    list.querySelectorAll('[data-sheet]').forEach(el => observer.observe(el));
  }
  function showCatalogue(id='',status='All',from='current') {
    search = {game:id,filter:status,category:'all',sort:'default',query:'',from};
    host.scrollTop = 0;
    paint();
    get('#ach-search').focus({preventScroll:true});
  }
  function closeCatalogue() {
    const {from} = search;
    search = null;
    paint();
    get(`[data-ach-search="${from}"]`)?.focus({preventScroll:true});
  }
  function detailBody(a) {
    const g = byGame(a.game);
    return `<article class="ach-detail" data-award="${a.id}">
      <div class="a-dialog-image">${artwork(g)}</div>${badge(a)}
      <div class="a-over">${esc(g.name)} · ${visible(a)?esc(a.category):'Secret'}</div>
      <h2 id="account-detail-title">${esc(name(a))}</h2>
      <p>${esc(description(a))}</p>
      <div class="a-line">${progress(a)}${score('+'+a.repoScore)}</div>
      <p class="a-global-detail"><strong>${esc(percentage(a))}</strong> of players completed this achievement</p>
      <p class="a-detail-note">Global completion counts signed-in players who have started this game since achievement tracking began. A dash means no statistics are available yet.</p>
      <div class="a-line a-dialog-actions">${reveal(a)}<button class="a-link" data-ach-catalogue>View game ${icon('arrow',17)}</button></div>
    </article>`;
  }
  function bindDetail(dialog,a) {
    loadVisible(dialog);
    dialog.querySelector('[data-ach-reveal]')?.addEventListener('click',() => {
      revealed.add(a.id);
      dialog.querySelector('.ach-detail').outerHTML = detailBody(a);
      bindDetail(dialog,a);
      dialog.querySelector('.account-detail-close').focus();
      paint();
    });
    dialog.querySelector('[data-ach-catalogue]').onclick = () => {
      dialog.close();
      showCatalogue(a.game);
    };
  }
  function detail(id) {
    const a = item(id);
    if (!a) return;
    const source = document.activeElement, origin = panel;
    const tile = source?.matches('[data-tile]');
    context.showDetail(detailBody(a));
    const dialog = document.getElementById('account-detail');
    if (!dialog?.querySelector('.ach-detail')) return;
    bindDetail(dialog,a);
    const dismiss = event => {if (event.target===dialog) dialog.close()};
    dialog.addEventListener('click',dismiss);
    dialog.addEventListener('close',() => {
      dialog.removeEventListener('click',dismiss);
      if (!origin.isConnected || origin!==panel || source?.isConnected || get('#ach-search')===document.activeElement) return;
      const replacement = get(tile?`[data-tile="${id}"]`:`[data-ach-detail="${id}"]`);
      (replacement || get('#ach-search') || get('[aria-pressed=true]'))?.focus({preventScroll:true});
    },{once:true});
  }
  function activate(e) {
    const button = e.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if ('achRetry' in d) {failed=false;paint();load();return}
    if ('achGame' in d) {
      if (d.achGame!==game) context.navigate(d.achGame);
      get(`[data-ach-game="${game}"]`)?.focus({preventScroll:true});
      if (game && panel.clientWidth<=600) showCatalogue(game);
    } else if (d.achFilter) {
      filter=d.achFilter;
      selected='';page=0;
      paint();
    } else if (d.achPage) {
      page+=Number(d.achPage);selected='';
      paint();
      if (document.activeElement!==get(`[data-ach-page="${d.achPage}"]`)) get('[data-ach-page]:enabled')?.focus({preventScroll:true});
    } else if (d.tile) {
      const same = d.tile===selected;
      if (!same) selectTile(d.tile);
      if (same || panel.clientWidth<=700) detail(d.tile);
    } else if (d.achDetail) detail(d.achDetail);
    else if (d.achReveal) {
      revealed.add(d.achReveal);
      paint();
      get('.a-emblem')?.focus({preventScroll:true});
    } else if (d.achSearch==='all') showCatalogue('','All','all');
    else if (d.achSearch) showCatalogue(game,filter);
    else if ('achBack' in d) closeCatalogue();
    else if ('achClear' in d) showCatalogue('','All',search.from);
  }
  function keys(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || !panel?.isConnected ||
        !panel.getClientRects().length || panel.closest('[inert],[hidden]') || document.querySelector('#account-detail[open]')) return;
    if (e.key==='Escape' && search) {
      e.preventDefault();e.stopPropagation();closeCatalogue();return;
    }
    if (e.target.matches('input,select,textarea,[contenteditable]')) return;
    if (e.key==='/' && !search && games) {
      e.preventDefault();showCatalogue(game,filter);return;
    }
    const row = e.target.closest('.a-switch,.a-grid');
    if (!row || !panel.contains(row) || !e.key.startsWith('Arrow')) return;
    const buttons = [...row.querySelectorAll('button')];
    const vertical = e.key==='ArrowUp'||e.key==='ArrowDown';
    const columns = row.matches('.a-grid') ? getComputedStyle(row).gridTemplateColumns.split(' ').length : 1;
    const step = (vertical ? columns : 1)*(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1);
    const next = buttons[(buttons.indexOf(e.target)+step+buttons.length*columns)%buttons.length];
    if (!next) return;
    e.preventDefault();e.stopPropagation();
    next.focus();
    if (next.dataset.tile) selectTile(next.dataset.tile);
  }
  function events() {
    const current = panel;
    const removed = new MutationObserver(()=>{
      if (current.parentElement===host) return;
      removed.disconnect();
      if (panel!==current) return;
      observer.disconnect();
      panel=null;
    });
    removed.observe(host,{childList:true});
    panel.addEventListener('click',activate);
    panel.addEventListener('input',e=>{
      if (e.target.id==='ach-search') {search.query=e.target.value;results()}
    });
    panel.addEventListener('change',e=>{
      switch (e.target.id) {
        case 'ach-game': search.game=e.target.value;categories();break;
        case 'ach-status': search.filter=e.target.value;break;
        case 'ach-category': search.category=e.target.value;break;
        case 'ach-sort': search.sort=e.target.value;break;
        case 'ach-reveal-all': revealAll=e.target.checked;revealed.clear();categories();break;
        default:return;
      }
      results();
    });
  }
  function paint() {
    observer.disconnect();
    if (!games) {
      panel.innerHTML = failed
        ? '<div class="a-empty"><h2>Unable to load achievements</h2><p>Please try again.</p><button class="a-cta" data-ach-retry>Try again</button></div>'
        : '<p class="a-note" role="status">Loading achievements…</p>';
      return;
    }
    const active=document.activeElement, previous=panel.contains(active)?active:null;
    const offset = get('#ach-list')?.scrollTop || 0;
    panel.innerHTML = search ? catalogue() : mosaic();
    if (search) {
      categories();results();get('#ach-list').scrollTop=offset;
    } else {
      loadVisible(panel);
    }
    if (previous) {
      const next = previous.id ? get('#'+previous.id) : [...panel.querySelectorAll('button')].find(b =>
        Object.keys(previous.dataset).every(k=>b.dataset[k]===previous.dataset[k]));
      next?.focus({preventScroll:true});
      if (next?.type==='search') next.setSelectionRange(previous.selectionStart,previous.selectionEnd);
    }
  }
  function mount(element,options) {
    const id = gameOrder.includes(options.game) ? options.game : '';
    const user = options.state.user?.id;
    const changed = game!==id || owner!==user;
    if (owner!==user) {revealed.clear();owner=user}
    host=element;context=options;
    const fresh = !panel || panel.parentElement!==element;
    if (fresh || changed) {
      game=id;page=0;filter='All';selected='';search=null;revealAll=false;
      if (fresh) {
        host.innerHTML='<div id="account-achievements" class="ach-mosaic"></div>';
        panel=host.firstElementChild;
        events();
      }
      paint();
    } else if (games && get('.a-total .a-mini')) {
      get('.a-total .a-mini').outerHTML=score(earned());
    }
    load();
    state()?.refresh?.();
  }
  document.addEventListener('keydown',keys,true);
  addEventListener('repo-achievement-state',()=>{
    if (!panel?.isConnected) return;
    paint();
    const open=document.querySelector('#account-detail[open] .ach-detail');
    if (open && awards) {
      const a=item(open.dataset.award);
      if (a) {
        const dialog=open.parentElement;
        const focus=open.contains(document.activeElement);
        open.outerHTML=detailBody(a);
        bindDetail(dialog,a);
        if (focus) dialog.querySelector('.account-detail-close').focus({preventScroll:true});
      }
    }
  });

  window.repoAchievements=Object.freeze({mount});
})();
