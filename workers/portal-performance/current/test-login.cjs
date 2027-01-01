'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const live=process.argv.includes('--live'),origin='https://repocompany.uk',api='https://current-test.invalid';
const output=path.join(process.env.RC_WEB_BUILD,live?'login-qa-live':'login-qa-candidate');
fs.mkdirSync(output,{recursive:true});
const user={id:'11111111-1111-4111-8111-111111111111',email:'current@example.invalid',aud:'authenticated',role:'authenticated',user_metadata:{username:'Current'},created_at:new Date().toISOString()};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),exp=Math.floor(Date.now()/1000)+3600;
const session={user,expires_at:exp,expires_in:3600,token_type:'bearer',refresh_token:'fixture',access_token:encode({alg:'HS256'})+'.'+encode({sub:user.id,exp,role:'authenticated'})+'.localfixture'};
const errors=[],visits=[],calls=[],requests=[],spec=JSON.parse(require('./build.cjs').read('candidate.json'));
let release,held=false;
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
    if(p==='/api/accounts/signup'||p==='/api/accounts/recover'){
      requests.push([p,Object.keys(req.postDataJSON()).sort()]);
      return answer({ok:true,message:'Fixture request received.'});
    }
    if(p.endsWith('/accounts/status'))return answer({verified:true,email:user.email});
    if(p==='/api/dashboard/state')return answer({username:'current',profile:{display_name:'Current',username:'current'},friends:[],blocks:[],activity:[],friend_activity:[]});
    return answer({ok:true,channels:[],members:[],achievements:[],messages:[],rooms:[],friends:[],notifications:[],characters:[],slots:[]});
  }
  if(req.method()!=='GET'||req.headers().authorization||req.url().includes('localfixture'))return route.abort();
  if(p==='/reparty/'){
    visits.push(url.search);
    return route.fulfill({contentType:'text/html',body:'<title>Guest navigation fixture</title>'});
  }
  return route.fallback();
 });
}
async function check(browser){
 const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,serviceWorkers:'block'});
 await mock(context);
 const page=await context.newPage();page.setDefaultTimeout(11000);
 page.on('pageerror',e=>errors.push(e.message.slice(0,160)));
 page.on('response',res=>{if(res.status()>=400&&spec.files.includes(new URL(res.url()).pathname))errors.push('Missing '+new URL(res.url()).pathname)});
 const login=page.locator('#repo-login'),el=sel=>login.locator(sel).first(),form=el('#sign-in-form');
 const shoot=label=>page.screenshot({path:path.join(output,label+'.jpg'),quality:92,timeout:5000});
 const signin=async p=>{
   await page.goto(origin+p,{waitUntil:'commit',timeout:40000});
   await el('.website-fallback[data-current=true][data-current-state=ready] #sign-in-form:not([hidden])').waitFor({timeout:20000});
   await page.evaluate(()=>document.fonts.ready);
   assert(await login.isVisible());
   assert.equal(await page.locator('#viewport').isVisible(),false);
 };
 try{
  await signin('/');
  await el('.brand-motion.rc-playing').waitFor({state:'attached'});
  await page.waitForTimeout(1100);
  await page.waitForFunction(()=>document.querySelector('#repo-login>div').shadowRoot.querySelector('.current-wave canvas').width>600);
  const canvas=el('.current-wave canvas'),snap=()=>canvas.evaluate(c=>c.toDataURL().slice(-5000));
  const first=await snap();await page.waitForTimeout(380);assert.notEqual(first,await snap());
  assert(await page.evaluate(()=>[...document.fonts].some(f=>f.family==='Evergreen'&&f.status==='loaded')));
  await page.keyboard.press('Escape');assert(await login.isVisible());
  await shoot('current');
  for(const [width,height] of [[1915,923],[1440,900],[1200,700],[960,610],[1024,728],[820,1180],[844,390],[430,932],[390,844],[375,667],[320,568]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(110);
    const positions=await login.evaluate(d=>{
      const q=s=>d.firstElementChild.shadowRoot.querySelector(s).getBoundingClientRect();
      const title=q('.current-name'),username=q('#sign-in-username'),cta=q('#sign-in-mode'),pw=q('#sign-in-password'),guest=q('#reparty-guest'),reset=q('#sign-in-reset');
      return [d.scrollWidth<=d.clientWidth+1,title.left>=0&&title.right<=d.clientWidth,username.width>90&&username.bottom<pw.top,cta.right<=d.clientWidth&&cta.bottom<=reset.top+1,guest.bottom<=username.top||guest.top>reset.bottom];
    });
    assert(positions.every(Boolean),width+' '+positions);
    if(width===390||width===1915)await shoot('width-'+width);
  }
  console.log('PASS logo playback, wave motion, font, Escape, geometry and controls at 11 resolutions');
  await page.setViewportSize({width:1440,height:900});
  assert.equal(await login.locator('#repo-public-info nav a').count(),6);
  await el('#current-download').click();
  await page.locator('#repo-downloads[open]').waitFor();
  for(const link of ['/app/?install=1','/download/windows'])assert(await page.locator('#repo-downloads a[href="'+link+'"]').isVisible());
  await page.locator('#repo-downloads .repo-download-close').click();
  await el('#sign-in-mode').click();
  await page.getByRole('heading',{name:'Join Repo Company'}).waitFor();
  await page.getByLabel('Username').fill('Fixture');
  await page.getByLabel('Email',{exact:true}).fill('current@example.invalid');
  await page.getByRole('button',{name:'Send verification email'}).click();
  await page.getByText('Fixture request received.',{exact:true}).waitFor();
  await signin('/');
  await el('#sign-in-reset').click();
  await page.getByRole('heading',{name:'Forgot your password?'}).waitFor();
  await page.getByLabel('Email',{exact:true}).fill('current@example.invalid');
  await page.getByRole('button',{name:'Send reset email'}).click();
  await page.getByText('Fixture request received.',{exact:true}).waitFor();
  assert.deepEqual(requests,[['/api/accounts/signup',['email','username','website']],['/api/accounts/recover',['email']]]);
  console.log('PASS downloads, account creation and recovery actions with local API fixtures');
  await signin('/?room=AA12BB34CC56');
  assert(await page.evaluate(()=>typeof window.RoyalSilk==='function'&&location.search==='?room=AA12BB34CC56'));
  await el('#reparty-guest').click();await page.waitForURL('**/reparty/?guest=1&room=aa12bb34cc56');
  await signin('/?room=invalid');assert.equal(await el('#reparty-guest').getAttribute('href'),'/reparty/?guest=1');
  await el('#reparty-guest').click();await page.waitForURL('**/reparty/?guest=1');
  assert.deepEqual(visits,['?guest=1&room=aa12bb34cc56','?guest=1']);
  await page.setViewportSize({width:390,height:844});
  for(const p of ['/app/','/app/?install=1']){
    await signin(p);
    if(!p.includes('?'))await login.locator('.repo-phone-install-button').click();
    await page.locator('.repo-phone-install[open]').waitFor();
    await page.locator('.repo-phone-install button').first().click();
    assert(!await el('#current-download').isVisible());assert(await el('#reparty-guest').isVisible());
    await shoot('phone-app');
  }
  console.log('PASS invite sanitization, guest destination, phone and install links');
  await page.setViewportSize({width:1440,height:900});await signin('/');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('#repo-login>div').shadowRoot.querySelector('.current-wave canvas').width===0);
  assert(await el('.brand-motion').evaluate(e=>[...e.querySelectorAll('video')].every(v=>v.paused)&&getComputedStyle(e,'::before').opacity==='1'));
  await page.emulateMedia({reducedMotion:'no-preference'});
  const name=el('#sign-in-username'),password=el('#sign-in-password'),submit=el('#sign-in-submit');
  await name.fill('Current');await password.fill('fail-password');
  await el('#password-visibility').click();assert.equal(await password.getAttribute('type'),'text');
  await submit.click();await el('#sign-in-error').waitFor();
  assert.equal(await password.inputValue(),'');assert.equal(await password.getAttribute('type'),'password');
  assert.equal(await page.locator('#viewport').isVisible(),false);
  await shoot('error');
  held=true;await password.fill('fixture-password');await submit.click();
  await el('[data-current-state=pending]').waitFor();assert(await submit.isDisabled());assert(await login.isVisible());
  await page.waitForTimeout(420);await shoot('pending');
  assert.equal(typeof release,'function');
  release();held=false;
  await el('[data-current-state=success]').waitFor({state:'attached'});
  assert(await el('.website-fallback').evaluate(e=>e.getAnimations().some(a=>a.animationName==='current-handoff')));
  await page.waitForTimeout(125);await shoot('success');
  await login.waitFor({state:'hidden'});
  await page.locator('#dashboard').waitFor();
  assert.equal(calls.length,2);
  assert(await canvas.evaluate(c=>c.width===0));
  assert(await el('.brand-motion').evaluate(e=>[...e.querySelectorAll('video')].every(v=>v.paused)));
  await page.reload({waitUntil:'domcontentloaded',timeout:35000});
  await page.waitForFunction(()=>document.documentElement.dataset.repoAuth==='ready'&&repoAccount.state.ready);
  assert(!await login.isVisible());
  await page.evaluate(()=>repoAccount.signOut());await form.waitFor();
  assert.equal(await password.inputValue(),'');
  console.log('PASS reduced motion, invalid sign-in, password reset and masking, pending and verified transition, animation shutdown, session restoration and logout');
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(output,'passed.json'),JSON.stringify({time:new Date().toISOString(),sha:spec.sha,visits,requests,errors,live}));
 }catch(e){
  console.error(new URL(page.url()).pathname,errors);
  await shoot('failure').catch(()=>{});throw e;
 }
}
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.RC_CHROMIUM});try{await check(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
