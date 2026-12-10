const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

async function test() {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    const root = path.resolve(__dirname,'../..');
    const origin = 'http://localhost:8448';
    await page.route('**/*',async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/shell') return route.fulfill({contentType:'text/html',body:
        '<style>body{margin:0}iframe{border:0;width:100%;height:calc(100vh - 44px)}</style><header>Launcher</header><iframe title="Reparty" allow="autoplay; fullscreen" src="/reparty/?embedded=1"></iframe>'});
      if (url.pathname === '/vendor/supabase.js') return route.fulfill({contentType:'text/javascript',body:
        'window.supabase={createClient(){return {auth:{onAuthStateChange(){},async getSession(){return {data:{session:null}}}}}}}'});
      const file = path.join(root,url.pathname.endsWith('/') ? url.pathname+'index.html' : url.pathname);
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({status:404,body:''});
      const mime = {'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'};
      return route.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
    });
    async function dismiss(f) {await f.locator('#auth[open] [data-close=auth]').click();}
    async function measure(f) {return f.locator('#screen').boundingBox();}
    for (const embedded of [false,true]) {
      await page.goto(origin+(embedded?'/shell':'/reparty/?embedded=1'));
      const f = embedded ? page.frameLocator('iframe') : page;
      await dismiss(f);
      const original = await measure(f);
      await f.locator('#fullscreen').click();
      await f.locator('html.video-fullscreen').waitFor();
      const box = await measure(f);
      assert.equal(box.x,0);assert.equal(box.y,0);assert.equal(box.width,1280);assert.equal(box.height,720);
      assert.equal(await f.locator('#tvChatForm').isVisible(),false);
      await f.locator('#television.controls-asleep').waitFor();
      await page.waitForFunction(() => {
        const doc=document.querySelector('iframe')?.contentDocument || document;
        return getComputedStyle(doc.querySelector('.playback-controls')).opacity==='0';
      });
      await page.mouse.move(60,80);
      await f.locator('#fullscreen').click();
      await f.locator('html.video-fullscreen').waitFor({state:'detached'});
      assert.deepEqual(await measure(f),original);
    }
    await page.goto(origin+'/reparty/?embedded=1');
    await dismiss(page);
    await page.setViewportSize({width:1024,height:520});
    const small = await measure(page), join = await page.locator('#startRoom').boundingBox();
    assert.ok(small.height >= 200 && small.width > 900, 'short desktop has a wide, usable picture');
    assert.ok(join.y >= small.y && join.y + join.height <= small.y + small.height, 'Join is fully visible');
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('button',{name:'Chat',exact:true}).click();
    assert.ok(await page.locator('#chatPanel').isVisible());
    await page.getByRole('button',{name:'Close room chat'}).click();
    await page.getByRole('button',{name:'Add link'}).click();
    assert.ok(await page.locator('#videoUrl').isVisible());
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.setViewportSize({width:1280,height:720});

    // Drive the actual signed-in rendering path with deterministic media and RPC responses.
    function partyFixture(extraMembers, trackCount = 2) {
      const user = {id:'00000000-0000-0000-0000-000000000001',user_metadata:{username:'CatAsthma'}};
      const id = '123456789abc', item = {id:'qa',video_id:'abcdefghijk',title:'Test screening',added_by:'CatAsthma'};
      const playback = {item_id:item.id,video_id:item.video_id,position:0,playing:true,updated_at:new Date().toISOString()};
      const room = {id,name:'Screening room',revision:1,playback,settings:{},playlists:[{id:'p',name:'Test playlist',items:[item]},{id:'old',name:'Older playlist',items:[{...item,id:'second',title:'From the older playlist'}]}]};
      for (let i = 2; i < trackCount; i++) room.playlists[1].items.push({...item,id:'track-'+i,title:'Room recording '+(i+1)});
      if (trackCount > 182) playback.item_id = 'track-181';
      const snapshot = {room,members:[{user_id:user.id,name:'CatAsthma'},...Array.from({length:extraMembers},(_,i)=>({user_id:'member-'+i,name:'Listener '+i}))],messages:[]};
      const channel = {on(){return this},subscribe(){return this}};
      let watched = 595000;
      window.supabase={createClient(){return {
        auth:{onAuthStateChange(){},async getSession(){return {data:{session:{user,access_token:'fixture'}}}}},
        channel:()=>channel, removeChannel(){},
        rpc(name,params) {
          if(name==='reparty_watch_tick') {
            watched += params.p_elapsed_ms;
            return {abortSignal:async()=>({data:[{member_id:user.id,watched_ms:watched}]})};
          }
          if(name==='reparty_action' && params.p_action==='playback') {
            Object.assign(playback, params.p_data); room.revision++;
          }
          if(name==='reparty_action' && params.p_action==='move' && params.p_data.direction==='next') {
            room.settings.next_id=params.p_data.item_id; room.revision++;
          }
          if(name==='reparty_lobby_action')return Promise.resolve({data:params.p_action==='default'?{id}:{rooms:[],has_more:false}});
          return Promise.resolve({data:snapshot});
        }
      }}};
      window.YT={Player:class {
        constructor(id,options){this.start=performance.now();this.id='';this.playing=false;setTimeout(options.events.onReady,0)}
        loadVideoById(v){this.id=v.videoId;this.playing=true} getVideoData(){return {video_id:this.id}}
        getPlayerState(){return this.playing?1:2} getCurrentTime(){return (performance.now()-this.start)/1000}
        getDuration(){return 600} setVolume(){} mute(){} unMute(){} seekTo(){} playVideo(){this.playing=true}
        pauseVideo(){this.playing=false} stopVideo(){this.playing=false}
      }};
    }
    let extraMembers = 10;
    let trackCount = 2;
    await page.route('**/vendor/supabase.js',route=>route.fulfill({contentType:'text/javascript',body:'('+partyFixture.toString()+')('+extraMembers+','+trackCount+')'}));
    await page.goto(origin+'/reparty/?embedded=1');
    await page.locator('#participants .person .level-caption b').first().waitFor();
    await page.waitForFunction(()=>document.querySelector('.level-caption small')?.textContent==='99%');
    assert.equal(await page.getByRole('progressbar',{name:'CatAsthma watch level 1'}).count(),1);
    assert.equal(await page.locator('.ws-room-bar .person').count(),11);
    assert.equal(await page.locator('#queueCount').innerText(),'2 tracks');
    assert.equal(await page.locator('#queue .queue-title').last().innerText(),'From the older playlist');
    for (const width of [320,390,740,900,1280]) {
      await page.setViewportSize({width,height:720});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'no horizontal page overflow');
      const screen=await measure(page), roster=await page.locator('.participants').boundingBox(), list=await page.locator('#playlistPanel').boundingBox();
      assert.ok(roster.y+roster.height<=screen.y && list.y>=screen.y+screen.height);
      assert.ok(screen.width>width*.9);
      const chat=await page.locator('#chatTab').boundingBox();
      assert.ok(chat.x+chat.width<=width && chat.x>=0);
    }
    const shield = page.locator('#screenShield');
    for (const playing of [false, true]) {
      await shield.click();
      await page.waitForFunction(value => document.querySelector('#togglePlay').dataset.playing === String(value), playing);
      assert.equal(await shield.locator(':visible').count(),0, 'no center icon remains over the picture');
    }
    await page.locator('#screenShield').dblclick();
    await page.locator('html.video-fullscreen').waitFor();
    await page.keyboard.press('f');
    await page.locator('html.video-fullscreen').waitFor({state:'detached'});
    await page.locator('.level-burst i').first().waitFor({timeout:22000});
    assert.equal(await page.locator('.level-burst i').count(),9);
    assert.equal(await page.getByRole('progressbar',{name:'CatAsthma watch level 2'}).count(),1);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('.level-rail').first().evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
    const roster = page.locator('#roomRoster');
    const more = page.locator('#morePeople');
    const grip = page.getByRole('separator',{name:'Resize video and room playlist'});
    async function verifyDrag() {
      const before = await measure(page), thumb = await grip.boundingBox();
      const x = thumb.x + thumb.width / 2, y = thumb.y + thumb.height / 2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x,y+52,{steps:6});
      await page.mouse.up();
      assert.ok((await measure(page)).height >= before.height+49, 'dragging down enlarges the video');
    }
    for (const width of [320,390,740,900,1280]) {
      await page.setViewportSize({width,height:720});
      await page.waitForFunction(()=>{
        const roster=document.querySelector('#roomRoster');
        return roster.clientWidth >= roster.scrollWidth && roster.clientHeight >= roster.scrollHeight;
      });
      assert.ok(await more.isVisible());
      await more.click();
      assert.equal(await page.locator('#rosterDialog .person:visible').count(),11);
      assert.equal(await page.locator('#rosterDialog [role=progressbar]:visible').count(),11);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#rosterDialog').isVisible(),false);
      assert.equal(await page.locator('#morePeople').evaluate(e=>e===document.activeElement),true);
    }
    await verifyDrag();
    const savedHeight=(await measure(page)).height;
    await page.reload();
    await page.locator('#participants .person').first().waitFor();
    assert.equal((await measure(page)).height,savedHeight,'saved size survives reload');
    await grip.press('Home');
    assert.equal(await page.locator('#queue').isVisible(),false);
    await page.getByRole('button',{name:'Add link'}).click();
    assert.ok(await page.locator('#videoUrl').isVisible());
    assert.ok(await page.locator('#queue').isVisible());
    await page.locator('#cancelAdd').click();
    await page.setViewportSize({width:390,height:780});
    await grip.press('Enter');
    assert.ok((await page.locator('#playlistPanel').boundingBox()).height <= 122, 'compact playlist on portrait screens');
    await verifyDrag();
    await grip.dblclick();
    extraMembers=0;
    await page.reload();
    await page.locator('#participants .member-name').waitFor();
    assert.equal(await more.isVisible(),false);
    assert.ok(await page.locator('#participants [role=progressbar]').isVisible());
    assert.ok(await roster.evaluate(el=>el.clientWidth===el.scrollWidth && el.clientHeight===el.scrollHeight));
    trackCount=678;
    await page.setViewportSize({width:1440,height:900});
    await page.reload();
    const queue=page.locator('#queue');
    await queue.locator('[aria-current="true"]').waitFor();
    assert.equal(await queue.locator('.queue-item').count(),678);
    assert.equal(await page.locator('#queueCount').innerText(),'678 tracks');
    const selected=queue.locator('[aria-current="true"]');
    assert.equal(await selected.locator('.track-position').innerText(),'182');
    const currentBox=await selected.boundingBox(), shelf=await queue.boundingBox();
    assert.ok(currentBox.y>=shelf.y-1 && currentBox.y+currentBox.height<=shelf.y+shelf.height+1);
    const cards=queue.locator('.queue-item');
    assert.equal((await cards.nth(0).boundingBox()).y,(await cards.nth(1).boundingBox()).y);
    await page.locator('#searchToggle').click();
    await page.locator('#queueSearch').fill('Room recording 678');
    assert.equal(await cards.count(),1);
    await queue.getByRole('button',{name:'Options for Room recording 678'}).click();
    await page.locator('#trackOptions').getByRole('button',{name:'Play next'}).click();
    await page.waitForFunction(()=>document.querySelector('#queue .track-status')?.textContent==='Up next');
    await page.locator('#jumpNow').click();
    assert.equal(await cards.count(),678);
    assert.equal(await selected.locator('.queue-title').evaluate(e=>e===document.activeElement),true);
    await page.locator('#searchToggle').click();
    await page.setViewportSize({width:320,height:720});
    const first=await cards.nth(0).boundingBox(),second=await cards.nth(1).boundingBox();
    assert.ok(second.y>first.y && first.x===second.x);
    await selected.locator('.track-options-button').click();
    const menu=await page.locator('#trackOptions').boundingBox();
    assert.ok(menu.x>=0 && menu.x+menu.width<=320 && menu.y+menu.height<=720);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#trackOptions').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('PASS fullscreen entry, idle, exit and restore in player and portal; persisted player resizing, compact playlist, non-scrolling roster, mobile chat, live level progress, unobstructed play/pause and a 678-track artwork queue');
  } finally {await browser.close();}
}
test().catch(error=>{console.error(error);process.exitCode=1;});
