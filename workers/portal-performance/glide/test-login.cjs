'use strict';
// No live account requests. The candidate intercept sees only public, same-origin GETs.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const live=process.argv.includes('--live'),origin='https://repocompany.uk',api='https://current-test.invalid';
const output=path.join(process.env.RC_WEB_BUILD,live?'login-qa-live':'login-qa-candidate');
fs.mkdirSync(output,{recursive:true});
const user={id:'11111111-1111-4111-8111-111111111111',email:'current@example.invalid',aud:'authenticated',role:'authenticated',user_metadata:{username:'Current'},created_at:new Date().toISOString()};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),exp=Math.floor(Date.now()/1000)+3600;
const session={user,expires_at:exp,expires_in:3600,token_type:'bearer',refresh_token:'fixture',access_token:encode({alg:'HS256'})+'.'+encode({sub:user.id,exp,role:'authenticated'})+'.localfixture'};
const errors=[],visits=[],calls=[],requests=[],steps=[],missing=new Set();
const spec=JSON.parse(require('./build.cjs').read('candidate.json'));
const key='fixture_account_link_0123456789abcdef0000',password='fixture_password_2027';
const messages={
  signup:'Check your inbox for a link to finish creating your account. If it doesn’t arrive, try another username or reset your password.',
  recover:'If the details match an eligible account, an email will arrive shortly.',
  email:'Your email is verified. You can return to Repo Company.',
  recovery:'Password saved. Sign in with your username and new password.',
  invite:'Your account is ready. Sign in with your username and new password.',
  activate:'Your email is verified. Sign in as Current with your new password.'
};
let release,held=false,failNext=false,gate;
const record=step=>{steps.push(step);console.log('PASS',step)};
async function mock(context){
 if(!live)await require('./intercept.cjs').intercept(context);
 await context.routeWebSocket('**/*',socket=>socket.close());
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname;
  const answer=(json,status=200)=>route.fulfill({json,status,headers:{'access-control-allow-origin':origin}});
  if(url.origin===api){
    if(p.endsWith('/auth/v1/token')){
      calls.push(p);
      if(req.postDataJSON().password==='fail-password')return answer({error:'invalid_grant',error_description:'Invalid login credentials'},400);
      if(held)await new Promise(r=>release=r);
      return answer(session);
    }
    if(p.endsWith('/auth/v1/user'))return answer(user);
    if(p.endsWith('/get_my_character'))return answer([{username:'current',id:user.id,gp:700}]);
    if(p.endsWith('/get_my_bank'))return answer([{gp:700,items:{}}]);
    return answer([]);
  }
  if(url.origin!==origin)return route.abort();
  if(p==='/dashboard-config.js')return route.fulfill({contentType:'text/javascript',body:'window.repoDashboardConfig={url:"'+api+'",key:"fixture",authDomain:"example.invalid",packPrice:25000};'});
  if(p.startsWith('/api/')){
    if(/^\/api\/accounts\/(signup|recover|complete)$/.test(p)){
      const action=p.split('/').pop(),body=req.postDataJSON();
      const purpose=body.purpose||'',fields=Object.keys(body).sort();
      const ok=req.method()==='POST'&&req.headers()['content-type']?.startsWith('application/json')&&!url.search&&
        (action==='signup'?body.username==='Current'&&body.email===user.email&&body.website===''&&fields.join()==='email,username,website':
         action==='recover'?body.email===user.email&&fields.join()==='email':
         body.token===key&&['invite','signup','recovery','email'].includes(purpose)&&
           (purpose==='email'?fields.join()==='purpose,token':fields.join()==='password,purpose,token'&&body.password===password));
      requests.push({action,purpose,fields,ok});
      if(!ok)return answer({error:'Fixture request shape was incorrect.'},400);
      if(gate)await gate;
      if(failNext){failNext=false;return answer({error:'Please try this fixture again.'},429);}
      return answer({ok:true,message:messages[action==='complete'?(purpose==='signup'?'activate':purpose):action]});
    }
    if(p.endsWith('/accounts/status'))return answer({verified:true,email:user.email});
    if(p==='/api/dashboard/state')return answer({username:'current',profile:{display_name:'Current',username:'current'},friends:[],blocks:[],activity:[],friend_activity:[]});
    return answer({ok:true,channels:[],members:[],achievements:[],messages:[],rooms:[],friends:[],notifications:[],characters:[],slots:[]});
  }
  if(req.method()!=='GET'||req.headers().authorization||req.url().includes('localfixture')||
      req.url().includes(key)||req.url().includes(password)||req.headers().referer?.includes(key))return route.abort();
  if(p==='/reparty/'){
    visits.push(url.search);
    return route.fulfill({contentType:'text/html',body:'<title>Guest navigation fixture</title>'});
  }
  if(!['/','/app/','/account-access/','/account-access'].includes(p)&&!/\.(?:js|mjs|css|woff2?|ttf|otf|json|svg|png|jpe?g|webp|gif|ico|avif|webm|mp[34]|ogg|wav|wasm)$/i.test(p))return route.abort();
  return route.fallback();
 });
}
const viewports=[[1915,923],[1440,900],[1200,700],[960,610],[1024,728],[820,1180],[844,390],[430,932],[390,844],[375,667],[320,568]];
async function check(browser,phone){
 const kind=phone?'phone':'desktop';
 const standard=phone?{width:390,height:844}:{width:1440,height:900};
 const context=await browser.newContext({viewport:standard,deviceScaleFactor:1,isMobile:phone,hasTouch:phone,serviceWorkers:'block'});
 await mock(context);
 const page=await context.newPage();page.setDefaultTimeout(13000);
 page.on('pageerror',e=>errors.push(e.message.slice(0,180)));
 page.on('response',res=>{
   const u=new URL(res.url());
   if(u.origin===origin&&res.status()>=400&&(!u.pathname.startsWith('/api/')&&
       (spec.files?.includes(u.pathname)||/\.(js|css|woff2?|webp|webm)$/i.test(u.pathname))))missing.add(u.pathname);
 });
 const login=page.locator('#repo-login'),el=sel=>login.locator(sel).first(),form=el('#sign-in-form');
 const shoot=label=>page.screenshot({path:path.join(output,kind+'-'+label+'.jpg'),quality:90,timeout:7000});
 const press=loc=>phone?loc.tap():loc.click();
 const goto=async p=>{
   const response=await page.goto(origin+p,{waitUntil:'commit',timeout:40000});
   assert.equal(response.status(),200,p.split('#')[0]);
 };
 const signin=async p=>{
   await goto(p);
   await el('.website-fallback[data-current=true][data-current-state=ready][data-glide=login] #sign-in-form:not([hidden])').waitFor({timeout:22000});
   await page.evaluate(()=>document.fonts.ready);
   assert(await login.isVisible());
   assert.equal(await page.locator('#viewport').isVisible(),false);
 };
 const state=async (mode,scope=login)=>{
   const host=scope.locator('[data-glide="'+mode+'"]');
   await host.locator(mode==='login'?'#sign-in-form':'#glide-form').waitFor();
   if(scope===login){
    assert.equal(await form.isVisible(),mode==='login');
    assert.equal(await form.evaluate(f=>f.inert),mode!=='login');
    assert(await login.isVisible());
    assert(!await page.locator('#viewport').isVisible());
   }
   if(mode!=='login'){
     const h=host.locator('#glide-heading');
     await h.waitFor();
     const expect={signup:'Create account',recover:'Forgot password?',inbox:'Check your email',activate:'Set your password',verify:'Verify your email',password:'New password'};
     if(mode!=='done')assert.equal(await h.innerText(),expect[mode]);
   }
 };
 const geometry=async (scope=login)=>{
    const bounds=await scope.locator('.website-fallback').evaluate(d=>{
      const q=s=>d.querySelector(s)?.getBoundingClientRect(),active=d.dataset.glide!=='login';
      const title=q('.current-name'),cta=q(active?'#glide-back':'#sign-in-mode'),submit=q(active?'#glide-submit':'#sign-in-submit');
      const first=q(active?'#glide-heading':'#sign-in-username'),reset=q('#sign-in-reset'),links=q('.web-links'),pw=q('#sign-in-password');
      const fields=[...d.querySelectorAll((active?'#glide-form':'#sign-in-form')+' .current-field')].map(e=>e.getBoundingClientRect());
      const fit=b=>b.width>0&&b.left>=-1&&b.right<=innerWidth+1;
      const gap=(a,b)=>a.bottom<=b.top+1||a.top>=b.bottom-1||a.left>=b.right-1||a.right<=b.left+1;
      return {
        width:innerWidth,mode:d.dataset.glide,
        tests:[fit(title),fit(first),fit(cta),!submit||fit(submit)&&gap(submit,cta),gap(links,first),gap(links,cta),
          fields.every((b,i)=>fit(b)&&b.width>90&&(!i||b.top>=fields[i-1].bottom-1)),
          active||first.bottom<pw.top&&cta.bottom<=reset.top+1&&gap(links,reset)]
      };
    });
    assert(bounds.tests.every(Boolean),'Bounds '+JSON.stringify(bounds));
 };
 const detail=async (scope=login)=>{
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(800);
   await geometry(scope);
 };
 const back=async()=>{await press(el('#glide-back'));await state('login');};
 async function inline(){
   const at=page.url(),from=requests.length;
   await el('#sign-in-username').fill('Current');
   await el('#sign-in-password').fill('unused-fixture');
   await press(el('#sign-in-mode'));await state('signup');
   assert.equal(await el('#glide-username').inputValue(),'Current');
   assert.equal(await el('#sign-in-password').inputValue(),'');
   await detail();await shoot('signup');
   if(!phone){
     for(const [width,height] of viewports){
       await page.setViewportSize({width,height});await page.waitForTimeout(100);await geometry();
     }
     await page.setViewportSize(standard);
   }
   await el('#glide-email').fill(user.email);
   if(!phone){
     await el('#glide-username').fill('xx');
     await press(el('#glide-submit'));
     assert.equal(requests.length,from);
     assert.equal(await el('#glide-username').evaluate(e=>e.checkValidity()),false);
     await el('#glide-username').fill('Current');
     let unlock;
     gate=new Promise(r=>unlock=r);failNext=true;
     await press(el('#glide-submit'));
     await el('#glide-form[aria-busy=true]').waitFor();
     assert(await el('#glide-submit').isDisabled());
     assert(await el('#glide-email').evaluate(e=>e.readOnly));
     unlock();gate=null;
     await el('#glide-feedback').waitFor();
     assert.equal(await el('#glide-feedback').innerText(),'Please try this fixture again.');
     assert(await el('#glide-submit').isEnabled());
     assert.equal(await el('#glide-email').inputValue(),user.email);
   }
   await press(el('#glide-submit'));await state('inbox');await detail();
   assert.equal(await el('.glide-description').innerText(),messages.signup);
   assert.equal(await el('#glide-submit').innerText(),'Send again');
   await shoot('signup-inbox');
   const response=page.waitForResponse(r=>r.url()===origin+'/api/accounts/signup');
   await press(el('#glide-submit'));await response;
   await page.waitForTimeout(820);await state('inbox');
   await back();
   await press(el('#sign-in-reset'));await state('recover');await detail();await shoot('recover');
   await el('#glide-email').fill(user.email);
   await press(el('#glide-submit'));await state('inbox');await detail();
   assert.equal(await el('.glide-description').innerText(),messages.recover);
   assert.equal(await el('#glide-submit').count(),0);
   await shoot('recover-inbox');
   if(phone)await back();
   else {await el('#glide-back').focus();await page.keyboard.press('Escape');await state('login');}
   assert.equal(page.url(),at);
   const seq=requests.slice(from);
   assert.deepEqual(seq.map(x=>x.action),phone?['signup','signup','recover']:['signup','signup','signup','recover']);
   assert(seq.every(r=>r.ok));
   record(kind+' inline forms, validation, resend, recovery and return without leaving the login');
 }
 async function standalone(){
   const root=page.locator('body'),g=sel=>root.locator(sel);
   const flows=phone?['signup','recovery','email']:['signup','recovery','invite','email'];
   for(const purpose of flows){
     const before=requests.length;
     // Simulate each link opening from an email client in a fresh document.
     await page.goto('about:blank');
     await goto('/account-access/#purpose='+purpose+'&token='+key);
     const mode=purpose==='email'?'verify':purpose==='recovery'?'password':'activate';
     await state(mode,root);
     await detail(root);
     assert.equal(new URL(page.url()).hash,'');
     assert.equal(new URL(page.url()).search,'');
     assert.equal(await page.evaluate(()=>document.querySelector('meta[name=referrer]')?.content),'no-referrer');
     assert(!await page.evaluate(()=>document.documentElement.textContent.includes('fixture_account_link_')));
     assert.equal(await page.locator('#repo-login').count(),0);
     assert(await g('.web-links a[href="/app/"]').isVisible());
     assert(await g('#glide-back').isVisible());
     assert.equal(await g('#glide-back').innerText(),'Back to log in');
     assert.equal(requests.length,before,'Token used without a confirmation');
     await shoot('link-'+purpose);
     if(purpose!=='email'){
       const pass=g('#glide-password'),confirm=g('#glide-confirmation'),eyes=g('#glide-form .glide-eye');
       await pass.fill(password);await confirm.fill(password+'X');
       await press(eyes.first());assert.equal(await pass.getAttribute('type'),'text');
       assert.equal(await confirm.getAttribute('type'),'password');
       await press(eyes.first());assert.equal(await pass.getAttribute('type'),'password');
       await press(g('#glide-submit'));await g('#glide-feedback').waitFor();
       assert.match(await g('#glide-feedback').innerText(),/do not match/);
       assert.equal(requests.length,before);
       if(purpose==='signup'&&!phone){
         await confirm.fill(password);failNext=true;
         await press(g('#glide-submit'));
         await g('#glide-feedback').filter({hasText:'Please try this fixture again.'}).waitFor();
         assert.equal(await pass.inputValue(),'');assert.equal(await confirm.inputValue(),'');
         assert.equal(await pass.getAttribute('type'),'password');
         await pass.fill(password);
       }
       await confirm.fill(password);
     }
     await press(g('#glide-submit'));await state('done',root);
     await detail(root);
     const sent=requests.slice(before);
     assert.equal(sent.length,purpose==='signup'&&!phone?2:1);
     assert(sent.every(r=>r.ok&&r.action==='complete'&&r.purpose===purpose));
     assert.equal(await g('#glide-heading').innerText(),purpose==='email'?'Email verified':purpose==='recovery'?'Password saved':'Account ready');
     assert.equal(await g('#glide-form input').count(),0);
     if(purpose==='email')assert(await page.evaluate(()=>!!localStorage.getItem('repo-email-verified')));
     await shoot('done-'+purpose);
   }
   await press(g('#glide-back'));await page.waitForURL(origin+'/',{waitUntil:'commit'});
   await state('login');
   for(const [suffix,mode] of [['','signup'],['?mode=recover','recover']]){
     await goto('/account-access/'+suffix);await state(mode,root);
     assert.equal(new URL(page.url()).search,'');
     if(mode==='signup')await g('#glide-username').fill('Current');
     await g('#glide-email').fill(user.email);
     await press(g('#glide-submit'));await state('inbox',root);
     assert.equal(requests.at(-1).action,mode);assert(requests.at(-1).ok);
   }
   record(kind+' standalone signup, recovery, email verification, password matching, URL cleanup and return navigation');
 }
 try{
  await signin(phone?'/app/':'/');
  if(!phone){
   await el('.brand-motion.rc-playing').waitFor({state:'attached'});
   await page.waitForTimeout(1100);
   await page.waitForFunction(()=>document.querySelector('#repo-login>div').shadowRoot.querySelector('.current-wave canvas').width>600);
   const canvas=el('.current-wave canvas'),snap=()=>canvas.evaluate(c=>c.toDataURL().slice(-5000));
   const first=await snap();await page.waitForTimeout(380);assert.notEqual(first,await snap());
   assert(await page.evaluate(()=>[...document.fonts].some(f=>f.family==='Evergreen'&&f.status==='loaded')));
   await page.keyboard.press('Escape');assert(await login.isVisible());
   await shoot('login');
   for(const [width,height] of viewports){
    await page.setViewportSize({width,height});await page.waitForTimeout(110);await geometry();
    if(width===390||width===1915)await shoot('width-'+width);
   }
   await page.setViewportSize(standard);
   assert.equal(await login.locator('#repo-public-info nav a').count(),6);
   await el('#current-download').click();
   await page.locator('#repo-downloads[open]').waitFor();
   for(const link of ['/app/?install=1','/download/windows'])assert(await page.locator('#repo-downloads a[href="'+link+'"]').isVisible());
   await page.locator('#repo-downloads .repo-download-close').click();
   record('logo playback, wave motion, font, Escape, downloads and controls at 11 resolutions');
  }else{
   await login.locator('.repo-phone-install-button').tap();
   await page.locator('.repo-phone-install[open]').waitFor();
   await page.locator('.repo-phone-install button').first().tap();
   assert(!await el('#current-download').isVisible());assert(await el('#reparty-guest').isVisible());
   await detail();await shoot('login');
  }
  await inline();await standalone();
  if(phone){
    await signin('/app/?install=1');
    await page.locator('.repo-phone-install[open]').waitFor();
    await page.locator('.repo-phone-install button').first().tap();
    await press(el('#sign-in-mode'));await state('signup');await detail();
    await shoot('install-signup');await back();
    record('phone install entry and alternate login bundle');
    return;
  }
  await signin('/?room=AA12BB34CC56');
  assert(await page.evaluate(()=>typeof window.RoyalSilk==='function'&&location.search==='?room=AA12BB34CC56'));
  await press(el('#sign-in-reset'));await state('recover');await back();
  await el('#reparty-guest').click();await page.waitForURL('**/reparty/?guest=1&room=aa12bb34cc56');
  await signin('/?room=invalid');assert.equal(await el('#reparty-guest').getAttribute('href'),'/reparty/?guest=1');
  await el('#reparty-guest').click();await page.waitForURL('**/reparty/?guest=1');
  assert.deepEqual(visits,['?guest=1&room=aa12bb34cc56','?guest=1']);
  record('alternate room bundle, inline recovery, invite sanitization and guest navigation');
  await signin('/');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('#repo-login>div').shadowRoot.querySelector('.current-wave canvas').width===0);
  assert(await el('.brand-motion').evaluate(e=>[...e.querySelectorAll('video')].every(v=>v.paused)&&getComputedStyle(e,'::before').opacity==='1'));
  await press(el('#sign-in-mode'));await state('signup');
  assert.equal(await el('#glide-heading').evaluate(e=>e.getAnimations().length),0);
  await back();await page.emulateMedia({reducedMotion:'no-preference'});
  const name=el('#sign-in-username'),pw=el('#sign-in-password'),submit=el('#sign-in-submit');
  await name.fill('Current');await pw.fill('fail-password');
  await el('#password-visibility').click();assert.equal(await pw.getAttribute('type'),'text');
  await submit.click();await el('#sign-in-error').waitFor();
  assert.equal(await pw.inputValue(),'');assert.equal(await pw.getAttribute('type'),'password');
  assert.equal(await page.locator('#viewport').isVisible(),false);
  await shoot('error');
  held=true;await pw.fill('fixture-password');await submit.click();
  await el('[data-current-state=pending]').waitFor();assert(await submit.isDisabled());assert(await login.isVisible());
  await page.waitForTimeout(420);await shoot('pending');assert.equal(typeof release,'function');
  release();held=false;
  await el('[data-current-state=success]').waitFor({state:'attached'});
  assert(await el('.website-fallback').evaluate(e=>e.getAnimations().some(a=>a.animationName==='current-handoff')));
  await page.waitForTimeout(125);await shoot('success');
  await login.waitFor({state:'hidden'});await page.locator('#dashboard').waitFor();
  assert.equal(calls.length,2);
  assert(await el('.current-wave canvas').evaluate(c=>c.width===0));
  assert(await el('.brand-motion').evaluate(e=>[...e.querySelectorAll('video')].every(v=>v.paused)));
  await page.reload({waitUntil:'domcontentloaded',timeout:35000});
  await page.waitForFunction(()=>document.documentElement.dataset.repoAuth==='ready'&&repoAccount.state.ready);
  assert(!await login.isVisible());
  await page.evaluate(()=>repoAccount.signOut());await form.waitFor();
  assert.equal(await pw.inputValue(),'');
  record('reduced motion, invalid login, masking, pending and verified handoff, animation shutdown, session restoration and logout');
 }catch(e){
  console.error(kind,new URL(page.url()).pathname,errors,[...missing],requests.at(-1));
  await shoot('failure').catch(()=>{});throw e;
 }finally{await context.close()}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.RC_CHROMIUM,headless:true,args:['--disable-background-networking','--mute-audio']});
 try{
   await check(browser,false);await check(browser,true);
   assert.deepEqual(errors,[]);assert.deepEqual([...missing],[]);assert(requests.every(r=>r.ok));
   fs.writeFileSync(path.join(output,'passed.json'),JSON.stringify({time:new Date().toISOString(),sha:spec.sha,visits,requests,steps,errors,live},null,2));
   console.log('PASS',requests.length,'mock account submissions, no app exceptions or missing login assets');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
