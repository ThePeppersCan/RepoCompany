const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createFixture}=require('./messaging-test-server.cjs');
(async()=>{
 const root=path.resolve(__dirname,'..'),f=await createFixture(),fallback=global.fetch;
 const {digest,sendAccountMail}=await import(pathToFileURL(path.join(root,'lib/accounts.mjs')));
 const config=f.config,env={...f.env,RESEND_API_KEY:'fixture-only'},users={owner:{id:crypto.randomUUID(),email:'catasthma@'+config.authDomain,user_metadata:{username:'CatAsthma'}},alice:f.sessions.alice.user,bob:f.sessions.bob.user};
 const issued=new Map(),emails=[],created=[],signedOut=[];let failEmail=false,failLogout=false;
 const registering=Promise.withResolvers(),resume=Promise.withResolvers();
 f.sql.exec(fs.readFileSync(path.join(root,'dashboard-accounts-schema.sql'),'utf8'));
 global.fetch=async(input,options={})=>{
  const url=String(input),body=JSON.parse(options.body||'{}'),token=new Headers(options.headers).get('Authorization')?.replace('Bearer ',''),user=users[token];
  if(url==='https://api.resend.com/emails'){assert.equal(body.from,'Repo Company <Wibs@accounts.repocompany.uk>');assert.equal(new Headers(options.headers).get('Authorization'),'Bearer fixture-only');if(failEmail)return Response.json({error:'fixture outage'},{status:503});emails.push(body);return Response.json({id:crypto.randomUUID()});}
  if(url===config.url+'/auth/v1/user'&&options.method!=='PUT')return Response.json(user||{error:'Invalid'}, {status:user?200:401});
  if(url.endsWith('/rest/v1/rpc/get_my_character'))return Response.json([{username:user?.user_metadata.username}]);
  if(url.endsWith('/auth/v1/token?grant_type=password')){const u=Object.values(users).find(u=>u.email===body.email);return Response.json(body.password==='correct-password'&&u?{user:u}:{error:'Wrong password'},{status:body.password==='correct-password'&&u?200:400});}
  if(url.endsWith('/auth/v1/admin/users')){
   if(body.user_metadata.username==='racer'){registering.resolve();await resume.promise;}
   assert.equal(token,env.WIBS_STORAGE_KEY);assert.equal(options.method,'POST');
   assert.equal(body.email_confirm,true);assert.equal(body.email,body.user_metadata.username+'@'+config.authDomain);
   assert(body.password.length>=12);assert.deepEqual(Object.keys(body).sort(),['email','email_confirm','password','user_metadata']);
   if(Object.values(users).some(u=>u.email===body.email))return Response.json({error_code:'email_exists'},{status:422});
   const fresh={id:crypto.randomUUID(),email:body.email,user_metadata:body.user_metadata};
   users[fresh.id]=fresh;created.push(fresh);return Response.json(fresh);
  }
  if(url.endsWith('/auth/v1/admin/generate_link')){
   assert.equal(token,env.WIBS_STORAGE_KEY);let u=Object.values(users).find(u=>u.email===body.email);
   assert.equal(body.type,'recovery');
   if(!u)return Response.json({error:'missing'},{status:400});const hashed_token='token_'+crypto.randomUUID().replaceAll('-','');issued.set(hashed_token,{u,purpose:body.type});return Response.json({...u,hashed_token});
  }
  if(url.endsWith('/auth/v1/verify')){const link=issued.get(body.token_hash);if(!link||body.type!==link.purpose)return Response.json({error:'invalid'},{status:400});issued.delete(body.token_hash);users['session-'+link.u.id]=link.u;return Response.json({user:link.u,access_token:'session-'+link.u.id});}
  if(url.endsWith('/auth/v1/user')&&options.method==='PUT'){assert(user);assert(body.password.length>=12);return Response.json(user);}
  if(url.endsWith('/auth/v1/logout?scope=global')){assert(user);signedOut.push(user.id);if(failLogout==='network')throw Error('Fixture network failure');return new Response(null,{status:failLogout?503:204});}
  return fallback(input,options);
 };
 const source=fs.readFileSync(path.join(root,'functions/api/accounts/[[path]].js'),'utf8').replace("import config from '../../../dashboard-config.json';",'const config='+JSON.stringify(config)+';').replace("'../../../lib/accounts.mjs'",JSON.stringify(pathToFileURL(path.join(root,'lib/accounts.mjs')).href));
 const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 let ip=1;async function call(route,body,who,status=200,headers={}){const request=new Request('https://fixture.test/api/accounts/'+route,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.'+(ip++),...(who?{Authorization:'Bearer '+who}:{}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});const r=await onRequest({request,env,params:{path:route}}),data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data;}
 const mailToken=mail=>new URLSearchParams(mail.text.match(/https:\/\/repocompany.uk\/account-access\/#[^\s]+/)[0].split('#')[1]).get('token');
 try{
  const signup={username:'NewFriend',email:'Friend@example.com'};
  // Pending rows from previous versions are inert.
  f.sql.prepare("INSERT INTO account_requests(id,username,email,created_at) VALUES('old','newfriend','friend@example.com',?)").run(Date.now());
  await call('requests',undefined,'owner',404);
  await call('review',{id:'old',action:'approve'},'owner',404);
  const accepted=await call('signup',signup);
  assert(!/approv|request/i.test(accepted.message));assert.equal(created.length,0);assert.equal(emails.length,1);
  assert.equal(emails[0].to[0],'friend@example.com');assert.match(emails[0].text,/#purpose=signup/);
  const token=mailToken(emails[0]),finish={token,purpose:'signup',password:'long-enough-password'};
  assert.equal(f.sql.prepare('SELECT count(*) n FROM account_email_tokens WHERE hash=?').get(token).n,0);
  await call('complete',{...finish,password:'short'},null,400);
  await call('complete',{...finish,purpose:'invite'},null,400);assert.equal(created.length,0);
  const activated=await call('complete',{...finish,username:'alice',email:'attacker@example.com'});
  assert.equal(activated.username,'newfriend');assert(!('access_token'in activated));assert.equal(created.length,1);
  assert.equal(f.sql.prepare('SELECT user_id FROM account_contacts WHERE email=?').get('friend@example.com').user_id,created[0].id);
  await call('complete',finish,null,400);
  assert.deepEqual(await call('signup',{...signup,username:'different'}),accepted);
  assert.deepEqual(await call('signup',{username:'alice',email:'someone@example.com'}),accepted);
  await call('signup',{username:'bot',email:'junk@example.com',website:'spam'});
  assert.equal(emails.length,1);assert.equal(created.length,1);
  assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM account_requests').get().n,1);
  await call('email',{email:'alice@example.com',password:'wrong'},'alice',400);assert.equal(emails.length,1);
  await call('email',{email:'alice@example.com',password:'correct-password'},'alice');assert.equal((await call('status',undefined,'alice')).verified,false);
  await call('complete',{purpose:'email',token:mailToken(emails[1])});const verified=await call('status',undefined,'alice');assert.equal(verified.email,'alice@example.com');assert(!('canApprove' in verified));assert.equal(users.alice.id,f.sessions.alice.user.id);assert.equal(users.alice.email,'alice@'+config.authDomain);
  await call('complete',{purpose:'email',token:mailToken(emails[1])},null,400);
  await call('email',{email:'alice@example.com',password:'correct-password'},'bob',400);
  const count=emails.length;await call('recover',{email:'unknown@example.com'});assert.equal(emails.length,count);await call('recover',{email:'alice@example.com'});assert.equal(emails.length,count+1);await call('complete',{purpose:'recovery',token:mailToken(emails.at(-1)),password:'new-long-password'});
  const second={username:'second',email:'second@example.com'};
  failEmail=true;await call('signup',second,null,503);failEmail=false;
  assert.equal(created.length,1,'Delivery failure must not reserve an identity');
  await call('request',second);const retry={...finish,token:mailToken(emails.at(-1))};
  await call('complete',retry);assert.equal(created.length,2,'An older client can retry without approval');
  await call('signup',{username:'evil',email:'evil@example.com'},null,403,{Origin:'https://evil.test'});
  await call('signup',{username:'x',email:'nope'},null,400);
  await call('signup',{username:'valid',email:'valid@'+config.authDomain},null,400);
  // An existing auth-only account is protected even without a dashboard profile.
  await call('signup',{username:'catasthma',email:'different@example.com'});
  await call('complete',{...finish,token:mailToken(emails.at(-1))},null,409);assert.equal(created.length,2);
  const raced={username:'racer',email:'racer@example.com'};
  await call('signup',raced);const one=mailToken(emails.at(-1));
  await call('signup',{...raced,username:'other'});const two=mailToken(emails.at(-1));
  await call('signup',raced,null,429);
  const first=call('complete',{...finish,token:one});
  await Promise.race([registering.promise,first]);
  await call('complete',{...finish,token:two},null,409);
  resume.resolve();await first;
  await call('complete',{...finish,token:two},null,400);
  assert.equal(created.length,3,'Competing links cannot create two aliases for one email');
  await call('signup',{username:'expired',email:'expired@example.com'});
  const expired=mailToken(emails.at(-1));f.sql.prepare('UPDATE account_email_tokens SET expires_at=0 WHERE hash=?').run(await digest(expired));
  await call('complete',{...finish,token:expired},null,400);
  // Invitations already in flight can still be completed.
  const previous={id:crypto.randomUUID(),email:'previous@'+config.authDomain,user_metadata:{username:'previous'}};
  const invite='token_'+crypto.randomUUID().replaceAll('-','');issued.set(invite,{u:previous,purpose:'invite'});
  f.sql.prepare("INSERT INTO account_requests(id,username,email,created_at,user_id,status) VALUES('legacy','previous','previous@example.com',?,?,'invited')").run(Date.now(),previous.id);
  f.sql.prepare("INSERT INTO account_email_tokens(hash,user_id,username,email,purpose,expires_at,request_id) VALUES(?,?,'previous','previous@example.com','invite',?,'legacy')").run(await digest(invite),previous.id,Date.now()+60000);
  await call('complete',{...finish,purpose:'invite',token:invite});
  assert.equal(f.sql.prepare("SELECT status FROM account_requests WHERE id='legacy'").get().status,'active');
  assert.deepEqual(signedOut,[users.alice.id,previous.id],'Recovery and legacy invitations must revoke refresh sessions globally');
  for(const failure of [true,'network']){
   await call('recover',{email:'friend@example.com'});const recovery=mailToken(emails.at(-1));failLogout=failure;
   const result=await call('complete',{purpose:'recovery',token:recovery,password:'new-long-password'},null,503);
   assert.match(result.error,/password was saved.*signing out old sessions/);assert(!('access_token'in result));assert(!('refresh_token'in result));
   await call('complete',{purpose:'recovery',token:recovery,password:'new-long-password'},null,400);failLogout=false;
  }
  for(let i=0;i<90;i++)f.sql.prepare('INSERT INTO account_mail_usage VALUES(?,?)').run(crypto.randomUUID(),Date.now());await assert.rejects(sendAccountMail(env,{to:'nobody@example.com',subject:'fixture',text:'fixture',id:'quota'}),/allowance/);
  const old=await digest('x'.repeat(64));f.sql.prepare('INSERT INTO account_email_tokens(hash,user_id,username,email,purpose,expires_at) VALUES(?,?,?,?,?,?)').run(old,users.alice.id,'alice','alice@example.com','email',Date.now()-1);await call('complete',{purpose:'email',token:'x'.repeat(64)},null,400);
  assert(!fs.readFileSync(path.join(root,'dashboard-service.js'),'utf8').includes('db.auth.signUp('));
  console.log('PASS: open signup after email verification; no review queue; duplicate, replay and race guards; legacy invite activation; preserved existing identity; verified email recovery; global session revocation; logout HTTP/network failures do not report success or return tokens; wrong passwords; reused/expired links; resend after delivery failure; shared mail cutoff; origin and input validation.');
 }finally{await f.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
