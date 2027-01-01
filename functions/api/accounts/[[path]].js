import config from '../../../dashboard-config.json';
import {verificationToken,emailAddress,username,accountError,digest,rate,provider,sendAccountMail,accountLink} from '../../../lib/accounts.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const hour=3600000,day=24*hour;
const generic={ok:true,message:'If the details match an eligible account, an email will arrive shortly.'};
const signupMessage={ok:true,message:'Check your inbox for a link to finish creating your account. If it doesn’t arrive, try another username or reset your password.'};
const unavailable='These details are no longer available. Try another username or sign in.';

// The account email is verified before creating the private login alias. A
// short claim prevents two links for the same address or name provisioning
// accounts concurrently, without reserving names for unverified visitors.
async function register(db,env,row,password,now){
 const claim=await db.prepare(
  "UPDATE account_email_tokens SET used=1,purpose='registering',expires_at=? "+
  "WHERE hash=? AND purpose='signup' AND used=0 AND expires_at>? "+
  'AND NOT EXISTS(SELECT 1 FROM dashboard_players WHERE username=?) '+
  'AND NOT EXISTS(SELECT 1 FROM account_contacts WHERE username=? OR email=?) '+
  "AND NOT EXISTS(SELECT 1 FROM account_email_tokens WHERE (username=? OR email=?) AND expires_at>? AND (purpose='registering' OR (purpose='invite' AND used=0))) RETURNING hash"
 ).bind(now+60000,row.hash,now,row.username,row.username,row.email,row.username,row.email,now).first();
 if(!claim)throw accountError(unavailable,409);
 const alias=row.username+'@'+config.authDomain;
 const user=await provider(config,env,'admin/users',{email:alias,password,email_confirm:true,user_metadata:{username:row.username}},{admin:true});
 if(!user.id||user.email!==alias)throw accountError('The new account could not be confirmed. Please try signing in.',503);
 // Never upsert onto an existing identity. A password is set only when the
 // provider creates a brand-new user, without issuing a browser session.
 await db.batch([
  db.prepare('INSERT INTO account_contacts(user_id,username,email,verified_at) VALUES(?,?,?,?)').bind(user.id,row.username,row.email,now),
  db.prepare("UPDATE account_email_tokens SET used=1,purpose='signup',user_id=? WHERE hash=?").bind(user.id,row.hash),
  db.prepare("UPDATE account_email_tokens SET used=1 WHERE purpose='signup' AND (email=? OR username=?)").bind(row.email,row.username)
 ]);
 return json({ok:true,username:row.username,message:'Your email is verified. Sign in as '+row.username+' with your new password.'});
}

export async function onRequest({request,env,params}){
 try{
  const url=new URL(request.url),origin=request.headers.get('Origin'),route=Array.isArray(params.path)?params.path.join('/'):params.path||'';
  if(origin&&origin!==url.origin)return json({error:'Use the Repo Company app for this action.'},403);
  if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
  const db=env.DASHBOARD_DB;if(!db||!env.RESEND_API_KEY)return json({error:'Account email is temporarily unavailable.'},503);
  let body={};if(request.method==='POST'){
   if(!request.headers.get('Content-Type')?.startsWith('application/json'))throw accountError('Invalid request.',415);
   const reader=request.body?.getReader(),decoder=new TextDecoder();let raw='',size=0;if(!reader)throw accountError('Invalid request.');
   for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();throw accountError('Request too large.',413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
   try{body=JSON.parse(raw);}catch{throw accountError('Invalid request.');}if(!body||Array.isArray(body)||typeof body!=='object')throw accountError('Invalid request.');
   await rate(db,'ip:'+await digest(request.headers.get('CF-Connecting-IP')||'unknown'),hour,30);
  }
  const now=Date.now();
  // Older installed clients still submit to "request". Both paths start
  // the same self-service flow and never write to the retired review queue.
  if((route==='signup'||route==='request')&&request.method==='POST'){
   const name=username(body.username),email=emailAddress(body.email);
   if(!name||!email||email.endsWith('@'+config.authDomain))throw accountError('Enter a valid email and a username of 3–16 letters, numbers, underscores or hyphens.');
   if(body.website)return json(signupMessage);
   await rate(db,'request-ip:'+await digest(request.headers.get('CF-Connecting-IP')||'unknown'),day,3);
   await rate(db,'requests-all',day,50);
   await rate(db,'signup:'+await digest(email),hour,2);
   const existing=await db.prepare('SELECT 1 FROM dashboard_players WHERE username=? UNION SELECT 1 FROM account_contacts WHERE username=? OR email=?').bind(name,name,email).first();
   if(existing)return json(signupMessage);
   const raw=verificationToken(),hash=await digest(raw);
   await db.prepare("INSERT INTO account_email_tokens(hash,user_id,username,email,purpose,expires_at) VALUES(?,'',?,?,'signup',?)").bind(hash,name,email,now+hour).run();
   await sendAccountMail(env,{to:email,subject:'Verify your email for Repo Company',text:'Finish creating your Repo Company account for '+name+'. Follow this link to verify your email and choose your password. It expires in one hour.\n\n'+accountLink('signup',raw)+'\n\nIf you didn’t sign up, ignore this email. No account has been created.',id:'signup-'+hash});
   return json(signupMessage);
  }
  if(route==='recover'&&request.method==='POST'){
   const email=emailAddress(body.email);if(!email)throw accountError('Enter your verified email address.');
   await rate(db,'recover:'+await digest(email),hour,2);
   const contact=await db.prepare('SELECT * FROM account_contacts WHERE email=?').bind(email).first();
   if(contact){
    const link=await provider(config,env,'admin/generate_link',{type:'recovery',email:contact.username+'@'+config.authDomain},{admin:true});
    if(link.id!==contact.user_id||!link.hashed_token)throw accountError('Recovery is temporarily unavailable.',503);
    await db.prepare("UPDATE account_email_tokens SET used=1 WHERE user_id=? AND purpose='recovery'").bind(contact.user_id).run();
    const hash=await digest(link.hashed_token);
    await db.prepare('INSERT INTO account_email_tokens(hash,user_id,username,email,purpose,expires_at) VALUES(?,?,?,?,?,?)').bind(hash,contact.user_id,contact.username,email,'recovery',now+30*60000).run();
    await sendAccountMail(env,{to:email,subject:'Reset your Repo Company password',text:'Use this link to choose a new password for '+contact.username+'. It expires in 30 minutes.\n\n'+accountLink('recovery',link.hashed_token)+'\n\nIf you did not request this, ignore this email.',id:'recovery-'+hash});
   }return json(generic);
  }
  if(route==='complete'&&request.method==='POST'){
   const token=typeof body.token==='string'?body.token:'',purpose=body.purpose;
   if(!/^[a-zA-Z0-9_-]{32,256}$/.test(token)||!['email','invite','recovery','signup'].includes(purpose))throw accountError('This link is invalid or expired. Request a new one.');
   const hash=await digest(token),row=await db.prepare('SELECT * FROM account_email_tokens WHERE hash=? AND purpose=? AND used=0 AND expires_at>?').bind(hash,purpose,now).first();
   if(!row)throw accountError('This link is invalid or expired. Request a new one.');
   if(purpose==='email'){
    // Atomic guarded upsert: a concurrent replay cannot replace the verified address.
    const [saved]=await db.batch([
     db.prepare("INSERT INTO account_contacts(user_id,username,email,verified_at) SELECT user_id,username,email,? FROM account_email_tokens WHERE hash=? AND used=0 AND expires_at>? AND NOT EXISTS(SELECT 1 FROM account_email_tokens WHERE purpose='registering' AND email=? AND expires_at>?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,verified_at=excluded.verified_at ON CONFLICT(email) DO NOTHING").bind(now,hash,now,row.email,now),
     db.prepare("UPDATE account_email_tokens SET used=1 WHERE user_id=? AND purpose='email'").bind(row.user_id)
    ]);
    if(!saved.meta.changes)throw accountError('This link or email is no longer available.',409);
    return json({ok:true,username:row.username,message:'Your email is verified. You can return to Repo Company.'});
   }
   if(typeof body.password!=='string'||body.password.length<12||body.password.length>128)throw accountError('Use a password between 12 and 128 characters.');
   if(purpose==='signup')return await register(db,env,row,body.password,now);
   const claim=await db.prepare('UPDATE account_email_tokens SET used=1 WHERE hash=? AND used=0 AND expires_at>? RETURNING user_id').bind(hash,now).first();
   if(!claim)throw accountError('This link has already been used.');
   const session=await provider(config,env,'verify',{type:purpose,token_hash:token});
   if(session.user?.id!==row.user_id||!session.access_token)throw accountError('The account link could not be verified.');
   await provider(config,env,'user',{password:body.password},{token:session.access_token,method:'PUT'});
   if(purpose==='invite')await db.batch([
    db.prepare('INSERT INTO account_contacts(user_id,username,email,verified_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,verified_at=excluded.verified_at').bind(row.user_id,row.username,row.email,now),
    db.prepare("UPDATE account_requests SET status='active',error='' WHERE id=? AND user_id=?").bind(row.request_id,row.user_id)
   ]);
   // Revoke existing refresh sessions before reporting success. Existing access
   // tokens retain the provider's normal short expiry; never return this session.
   const signedOut=await fetch(config.url+'/auth/v1/logout?scope=global',{method:'POST',headers:{apikey:config.key,Authorization:'Bearer '+session.access_token},signal:AbortSignal.timeout(10000)}).catch(()=>null);
   if(!signedOut?.ok)throw accountError('Your password was saved, but signing out old sessions could not be confirmed. Request another reset link and try again.',503);
   return json({ok:true,username:row.username,message:purpose==='invite'?'Your account is ready. Sign in with your username and new password.':'Password saved. Sign in with your username and new password.'});
  }
  if(route!=='status'&&route!=='email')return json({error:'Not found.'},404);
  const token=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];if(!token)return json({error:'Sign in to continue.'},401);
  const user=await provider(config,env,'user',undefined,{token});if(!user?.id)throw accountError('Sign in to continue.',401);
  const rows=await fetch(config.url+'/rest/v1/rpc/get_my_character',{method:'POST',headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():null);
  const name=username((Array.isArray(rows)?rows[0]:rows)?.username);if(!name)throw accountError('Your profile is unavailable.',409);
  if(route==='status'&&request.method==='GET'){
   const contact=await db.prepare('SELECT email,verified_at FROM account_contacts WHERE user_id=?').bind(user.id).first();
   return json({verified:!!contact,email:contact?.email||null});
  }
  if(route==='email'&&request.method==='POST'){
   const email=emailAddress(body.email);if(!email||email.endsWith('@'+config.authDomain))throw accountError('Enter a valid email address.');
   await rate(db,'verify-user:'+user.id,hour,3);
   const credentials=await provider(config,env,'token?grant_type=password',{email:user.email,password:body.password});
   if(credentials.user?.id!==user.id)throw accountError('Check your current password.');
   const conflict=await db.prepare("SELECT 1 FROM account_contacts WHERE email=? AND user_id!=? UNION SELECT 1 FROM account_email_tokens WHERE email=? AND expires_at>? AND (purpose='registering' OR (purpose='invite' AND used=0 AND user_id!=?))").bind(email,user.id,email,now,user.id).first();
   if(conflict)throw accountError('That email cannot be added to this account.');
   const raw=verificationToken(),hash=await digest(raw);
   await db.batch([db.prepare("UPDATE account_email_tokens SET used=1 WHERE user_id=? AND purpose='email'").bind(user.id),db.prepare('INSERT INTO account_email_tokens(hash,user_id,username,email,purpose,expires_at) VALUES(?,?,?,?,?,?)').bind(hash,user.id,name,email,'email',now+day)]);
   await sendAccountMail(env,{to:email,subject:'Verify your Repo Company email',text:'Confirm this email for your Repo Company account '+name+':\n\n'+accountLink('email',raw)+'\n\nThis link expires in 24 hours. Your username, password and game progress stay the same. If you did not request this, ignore this email.',id:'verify-'+hash});
   return json({ok:true,message:'Check your email and open the verification link. Then choose “I’ve verified my email”.'});
  }
  return json({error:'Not found.'},404);
 }catch(error){return json({error:error.status?error.message:'The account action could not be completed. Please try again.'},error.status||503);}
}
