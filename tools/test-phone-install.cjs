const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
 const server=http.createServer(async(req,res)=>{try{let name=new URL(req.url,'http://localhost').pathname;if(name.endsWith('/'))name+='index.html';const file=path.resolve(dist,'.'+name);if(!file.startsWith(dist+path.sep))throw Error();const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json'}[path.extname(file)]||'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());const p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGE',e.message));await p.goto(base+'/');await p.getByRole('link',{name:'Get the app · Phone or desktop',exact:true}).click();await p.getByRole('heading',{name:'Get Repo Company',exact:true}).waitFor();await p.locator('#repo-downloads a[href="/app/?install=1"]').click();
  await p.getByRole('heading',{name:'Repo Company on your phone',exact:true}).waitFor({timeout:5000}).catch(async e=>{console.log('INSTALL',await p.evaluate(()=>({url:location.href,dialogs:[...document.querySelectorAll('dialog')].map(d=>({id:d.id,cls:d.className,open:d.open})),scripts:[...document.scripts].map(s=>s.src).slice(-6)})));await p.screenshot({path:path.resolve(root,'../../outputs/Phone-install-debug.png')});throw e;});assert(!p.url().includes('install='));
  assert(await p.evaluate(()=>{const d=document.querySelector('.repo-phone-install'),r=d.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+70)?.closest('.repo-phone-install')===d;}),'Install instructions must stay above the signed-out login');
  await p.screenshot({path:path.resolve(root,'../../outputs/Phone-install-instructions.png')});await p.getByRole('button',{name:'Close install instructions',exact:true}).click();

  await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();assert(await p.evaluate(()=>!!navigator.serviceWorker.controller));
  const cached=await p.evaluate(async()=>{const cache=await caches.open('repo-phone-shell-v1');return (await cache.keys()).map(r=>new URL(r.url).pathname).sort();});assert.deepEqual(cached,['/app/offline.html','/assets/brand/repo-company-mark.png']);
  // Edge may still allow an installed worker to reach the loopback origin
  // while the page is offline. Break those connections during the reload too.
  const disconnect=request=>request.destroy();
  server.prependListener('request',disconnect);
  try{
    await ctx.setOffline(true);await p.reload();
    await p.getByRole('heading',{name:'You’re offline',exact:true}).waitFor();
  }finally{
    server.removeListener('request',disconnect);await ctx.setOffline(false);
  }
  await p.getByRole('link',{name:'Try again',exact:true}).click();await p.locator('#repo-login').waitFor();
  await p.goto(base+'/account-access/?mode=request');await p.getByRole('heading',{name:'Join Repo Company',exact:true}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:path.resolve(root,'../../outputs/Phone-account-signup.png')});
  let submitted;await ctx.route(base+'/api/accounts/signup',async r=>{submitted=r.request().postDataJSON();await r.fulfill({json:{ok:true,message:'Check your inbox to finish signing up.'}});});await p.getByLabel('Username',{exact:true}).fill('newfriend');await p.getByLabel('Email',{exact:true}).fill('friend@example.com');await p.getByRole('button',{name:'Send verification email',exact:true}).click();await p.getByText('Check your inbox to finish signing up.',{exact:true}).waitFor();assert.equal(submitted.username,'newfriend');assert(!('password'in submitted));
  const token='fixture'+crypto.randomUUID().replaceAll('-','');await p.goto(base+'/account-access/#purpose=signup&token='+token);await p.getByRole('heading',{name:'Finish creating your account',exact:true}).waitFor();assert(!p.url().includes(token));await p.getByLabel('New password',{exact:true}).fill('a-long-test-password');await p.getByLabel('Confirm password',{exact:true}).fill('a-different-password');await p.getByRole('button',{name:'Create account',exact:true}).click();await p.getByText('Your passwords do not match.',{exact:true}).waitFor();
  await ctx.route(base+'/api/accounts/complete',r=>{const b=r.request().postDataJSON();assert.equal(b.token,token);assert.equal(b.purpose,'signup');return r.fulfill({json:{ok:true,message:'Your account is ready.'}});});await p.getByLabel('Confirm password',{exact:true}).fill('a-long-test-password');await p.getByRole('button',{name:'Create account',exact:true}).click();await p.getByText('Your account is ready.',{exact:true}).waitFor();
  console.log('PASS: real service-worker installation, offline/reconnect, cache contains only public offline shell, mobile self-service signup, password collected only after opening verification link, signup token removed from URL, password confirmation and activation form.');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
