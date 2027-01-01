'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist'),config=JSON.parse(fs.readFileSync(path.join(root,'dashboard-config.json'))),base='https://repocompany.uk';
(async()=>{
 const channel=process.env.PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined);
 const browser=await chromium.launch({channel,headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1480,height:896},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(12000);
  await context.routeWebSocket('**/*',socket=>socket.close());
  page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE:',e.message);});
  const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'logintest@'+config.authDomain,user_metadata:{username:'LoginTest'},created_at:new Date().toISOString()};
  const token=Buffer.from('{"alg":"HS256"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})).toString('base64url')+'.fixture';
  const session={access_token:token,token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'test-refresh',user};
  let hold=false,releaseLogin,signup=0,rejectRequest=false;
  const requests=[],messages={
   signup:'Check your inbox to finish signing up.',
   recover:'If the details match an eligible account, an email will arrive shortly.',
   complete:'You can now log in.'
  };
  const email='request@example.test',registration={username:'RequestTest',email,website:''};
  const send=(route,data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===config.url){
    if(u.pathname.endsWith('/token')||u.pathname.endsWith('/signup')){if(u.pathname.endsWith('/signup'))signup++;if(route.request().postDataJSON()?.password==='wrong-password')return send(route,{error:'invalid_grant',error_description:'Invalid login credentials'},400);if(hold)await new Promise(r=>releaseLogin=r);return send(route,session);}
    if(u.pathname.endsWith('/user'))return send(route,user);
    const rpc=u.pathname.split('/rpc/')[1];
    if(rpc==='get_my_character')return send(route,[{id:user.id,username:'LoginTest'}]);
    if(rpc==='get_my_bank')return send(route,[{gp:2000,items:{}}]);
    if(rpc==='get_my_avatar_frames')return send(route,[{owned:[]}]);
    return send(route,[]);
   }
   if(u.origin===base&&u.pathname.startsWith('/api/accounts/')){
    const action=u.pathname.slice('/api/accounts/'.length);
    const request=route.request();
    if(action==='status'&&request.method()==='GET')return send(route,{ok:true,verified:true});
    requests.push({action,method:request.method(),body:request.postDataJSON(),search:u.search});
    if(rejectRequest)return send(route,{error:'Please wait before trying again.'},429);
    if(!Object.hasOwn(messages,action))return send(route,{error:'Unexpected account endpoint'},404);
    return send(route,{ok:true,message:messages[action]});
   }
   if(u.origin===base&&u.pathname.startsWith('/api/'))return send(route,u.pathname.endsWith('/state')?{profile:{display_name:'LoginTest'},friends:[],blocks:[],activity:[]}:{ok:true});
   if(u.origin!==base)return send(route,{});
   const pathname=u.pathname==='/account-access/'?'/account-access/index.html':u.pathname;
   const file=path.resolve(dist,'.'+(/^\/(?:Account(?:\/.*)?)?$/.test(pathname)?'/index.html':decodeURIComponent(pathname)));
   if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'Not found'});
   const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.webm':'video/webm','.json':'application/json','.mp3':'audio/mpeg','.woff2':'font/woff2'};
   return route.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'});
  });
  await page.goto(base+'/#account/friends');const login=page.locator('#repo-login'),form=login.locator('#sign-in-form');await form.waitFor({state:'visible'});
  assert.equal(await page.locator('#viewport').isVisible(),false);await page.keyboard.press('Escape');assert.equal(await login.evaluate(e=>e.open),true);
  await page.evaluate(()=>accountMenu.open({tab:'settings'}));await form.waitFor({state:'visible'});assert.equal(await page.evaluate(()=>document.getElementById('repo-login').contains(document.activeElement)),true);
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await login.locator('.entry-atmosphere').evaluate(e=>getComputedStyle(e,'::before').animationName),'none');
  const out=path.resolve(root,'../web-login-qa');fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'desktop.png')});
  await page.setViewportSize({width:390,height:844});assert.ok(await login.locator('#sign-in-mode').evaluate(e=>e.getBoundingClientRect().right<=390));await page.screenshot({path:path.join(out,'mobile.png')});await page.setViewportSize({width:1480,height:896});
  await login.locator('#sign-in-username').fill('LoginTest');await login.locator('#sign-in-password').fill('wrong-password');await login.locator('#sign-in-submit').click();await login.locator('#sign-in-error').waitFor({state:'visible'});assert.equal(await login.locator('#sign-in-password').inputValue(),'');assert.equal(await page.locator('#viewport').isVisible(),false);
  hold=true;await login.locator('#sign-in-password').fill('fixture-password');await login.locator('#sign-in-submit').click();await page.waitForFunction(()=>document.querySelector('#repo-login>div').shadowRoot.querySelector('main').dataset.phase==='signing-in');
  assert.equal(await form.getAttribute('aria-busy'),'true');
  assert.equal(await form.locator('.current-fields').evaluate(e=>e.inert),true);
  assert.equal(await form.locator('.current-pending').isVisible(),true);
  // The glass loader uses its still artwork under reduced motion, even if a
  // previous phase created the video before the preference changed.
  const mark=login.locator('.brand-motion');
  await mark.waitFor({state:'visible'});
  assert.equal(await mark.evaluate(async node=>{
   const still=getComputedStyle(node,'::before'),url=still.backgroundImage.match(/^url\("([^"]+)"\)$/)?.[1];
   if(!url||still.opacity!=='1'||node.classList.contains('rc-playing'))return false;
   const image=new Image();image.src=url;await image.decode();
   return image.naturalWidth>0&&[...node.querySelectorAll('video')].every(v=>v.paused)&&
    [...node.querySelectorAll('.rc-glass-clip')].every(canvas=>getComputedStyle(canvas).display==='none');
  }),true,'Reduced motion shows decoded artwork without an active video');
  for(let i=0;i<500&&!releaseLogin;i++)await new Promise(r=>setTimeout(r,10));
  assert.ok(releaseLogin,'Login must reach the fixture account service');
  hold=false;releaseLogin();await page.waitForFunction(()=>document.documentElement.dataset.repoAuth==='ready');assert.equal(await page.locator('#viewport').isVisible(),true);
  await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.repoAuth==='ready');assert.equal(await login.evaluate(e=>e.open),false);
  await page.evaluate(()=>repoAccount.signOut());await form.waitFor({state:'visible'});assert.equal(await page.locator('#viewport').isVisible(),false);
  const post=(action,body)=>({action,method:'POST',body,search:''});
  const glide=page.locator('#glide-form');
  const submit=glide.locator('#glide-submit'),back=glide.locator('#glide-back');
  const heading=name=>glide.getByRole('heading',{name,exact:true}).waitFor();
  const fits=async()=>{
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.ok(await glide.evaluate(form=>[...form.querySelectorAll('.current-field input,button')].every(el=>{
    const rect=el.getBoundingClientRect();
    return rect.width>0&&rect.left>=0&&rect.right<=innerWidth+1;
   })),'Glide fields and actions fit the viewport');
  };
  const original=page.url();
  await login.locator('#sign-in-password').fill('discard-on-switch');
  await login.getByRole('button',{name:'Create account'}).click();
  await heading('Create account');
  assert.equal(page.url(),original);
  assert.equal(await form.isVisible(),false);
  assert.equal(await form.evaluate(el=>el.inert),true);
  assert.equal(await login.locator('#sign-in-password').inputValue(),'');
  assert.equal(await glide.locator('input[type=password],textarea,[name=note]').count(),0);
  await fits();
  await glide.getByLabel('Username').fill(registration.username);
  await glide.getByLabel('Email address').fill(email);
  await page.screenshot({path:path.join(out,'create.png')});
  rejectRequest=true;
  await glide.getByRole('button',{name:'Send verification link'}).click();
  await glide.getByText('Please wait before trying again.').waitFor();
  assert.equal(await submit.isEnabled(),true);
  rejectRequest=false;
  await submit.click();
  await glide.getByText(messages.signup,{exact:true}).waitFor();
  await glide.getByRole('button',{name:'Send again'}).click();
  await glide.locator('#glide-submit:enabled').waitFor();
  assert.deepEqual(requests.splice(0),Array.from({length:3},()=>post('signup',registration)));
  assert.equal(await page.locator('#viewport').isVisible(),false);
  await back.click();
  await form.waitFor();
  await page.setViewportSize({width:390,height:844});
  await login.getByRole('button',{name:'Forgot password?'}).click();
  await heading('Forgot password?');
  await fits();
  assert.equal(await glide.locator('input').count(),1);
  await glide.getByLabel('Email address').fill(email);
  await page.screenshot({path:path.join(out,'recover-mobile.png')});
  await glide.getByRole('button',{name:'Send reset link'}).click();
  await glide.getByText(messages.recover,{exact:true}).waitFor();
  assert.deepEqual(requests.splice(0),[post('recover',{email})]);
  assert.equal(await submit.count(),0);
  assert.equal(page.url(),original);
  await back.focus();
  await page.keyboard.press('Escape');
  await form.waitFor();
  assert.equal(await login.evaluate(e=>e.open),true);
  assert.equal(await page.locator('#viewport').isVisible(),false);

  // Direct public links still work for older clients. Emailed pages must
  // remove the fragment and wait for a user action before consuming a link.
  const access=base+'/account-access/';
  for(const recover of [false,true]){
   await page.goto(access+(recover?'?mode=recover':''));
   await heading(recover?'Forgot password?':'Create account');
   await fits();
   assert.equal(page.url(),access);
   assert.equal(await glide.locator('input[type=password]').count(),0);
   if(!recover)await glide.getByLabel('Username').fill(registration.username);
   await glide.getByLabel('Email address').fill(email);
   await submit.click();
   await heading('Check your email');
   assert.deepEqual(requests.splice(0),[recover?post('recover',{email}):post('signup',registration)]);
  }
  for(const purpose of ['signup','recovery','invite','email']){
   const verification='fixture'+crypto.randomUUID().replaceAll('-','');
   await page.goto(access+'#purpose='+purpose+'&token='+verification);
   const emailOnly=purpose==='email',reset=purpose==='recovery';
   await heading(emailOnly?'Verify your email':reset?'New password':'Set your password');
   await fits();
   assert.equal(page.url(),access);
   assert.equal(requests.length,0);
   assert.equal(await page.locator('#repo-login,#viewport').count(),0);
   const body={purpose,token:verification};
   if(emailOnly){
    assert.equal(await glide.locator('input').count(),0);
    await glide.getByRole('button',{name:'Verify email'}).click();
   }else{
    const password=glide.getByLabel('New password',{exact:true});
    const confirm=glide.getByLabel('Confirm password',{exact:true});
    assert.equal(await password.getAttribute('minlength'),'12');
    assert.equal(await password.getAttribute('maxlength'),'128');
    body.password='long-fixture-password';
    await password.fill(body.password);
    await confirm.fill('different-fixture-password');
    await submit.click();
    await glide.getByText('Your passwords do not match.').waitFor();
    assert.equal(requests.length,0);
    await confirm.fill(body.password);
    await glide.getByRole('button',{name:reset?'Save password':'Create account'}).click();
   }
   await heading(emailOnly?'Email verified':reset?'Password saved':'Account ready');
   assert.deepEqual(requests.splice(0),[post('complete',body)]);
   assert.equal(await glide.locator('input').count(),0);
   assert.equal(await submit.count(),0);
   assert.equal(await page.evaluate(value=>JSON.stringify([localStorage,sessionStorage]).includes(value),verification),false);
  }
  assert.equal(signup,0,'Signup must use the verified account service');
  await page.setViewportSize({width:1480,height:896});
  await back.click();
  await form.waitFor();assert.equal(await page.locator('#viewport').isVisible(),false);
  await page.evaluate(()=>document.documentElement.dataset.repoLauncher='true');await page.waitForFunction(()=>document.documentElement.dataset.repoAuth==='ready');assert.equal(await login.evaluate(e=>e.open),false);
  assert.deepEqual(errors,[]);console.log('PASS: login gate, deep links, failed and remembered login, logout, inline signup, resend, reset, direct account pages, signup, recovery, invite and email verification links, mobile, reduced motion and native compatibility.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

