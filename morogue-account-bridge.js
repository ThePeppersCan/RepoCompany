(() => {
 'use strict';
 // KURE uses the existing account frame URL with ?game=kure. Its channel and
 // trusted parents are deliberately separate from the two older games below.
 if(new URL(window.location.href).searchParams.get('game')==='kure'){connectKure();return;}
 function connectKure(){
  if(parent===window)return;
  const allowed=new Set(['https://kure.repocompany.uk','http://127.0.0.1:38740','http://localhost:38740']);
  const channel='kure-account-v1',UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const actions=new Set(['hello','session','signin','adopt','signout']);
  const config=window.repoDashboardConfig,db=window.supabase.createClient(config.url,config.key);
  const fail=(message,status,code)=>Object.assign(Error(message),{status,code});
  const changed=()=>fail('Your Repo Company account changed. Reconnect to continue.',409,'ACCOUNT_CHANGED');
  const unavailable=()=>fail('Your account connection is temporarily unavailable. Try again.',503,'UNAVAILABLE');
  let parentOrigin=null,parentNonce=null,identityKnown=false,identityId=null,authRevision=0,commandRevision=0;
  let mutations=Promise.resolve(),noticePending=false,noticeChanged=false;
  const pending=new Set(),seen=new Set(),transitions=new Set();
  const reply=(e,value)=>e.source.postMessage(value,e.origin);
  function publicSession(session){
   if(!session)return null;
   if(typeof session.access_token!=='string'||session.access_token.length<16||session.access_token.length>16384||
      !Number.isSafeInteger(session.expires_at)||session.expires_at<=Math.floor(Date.now()/1000)||
      !UUID.test(session.user?.id||''))throw fail('Sign in to your Repo Company account again.',401,'SIGN_IN');
   // Refresh credentials, email, metadata and provider tokens stay on the
   // Repo Company origin. KURE still verifies this access token server-side.
   return {access_token:session.access_token,expires_at:session.expires_at,user:{id:session.user.id}};
  }
  function authError(error){
   if(error?.status===400||error?.status===401||error?.status===403)
    return fail('Sign in to your Repo Company account again.',401,'SIGN_IN');
   return unavailable();
  }
  async function session(expectedCommand=commandRevision){
   const before=authRevision;
   const {data,error}=await db.auth.getSession();
   if(expectedCommand!==commandRevision||before!==authRevision)throw changed();
   if(error)throw authError(error);
   const result=publicSession(data?.session),id=result?.user.id||null;
   if(identityKnown&&identityId!==id)throw changed();
   identityKnown=true;identityId=id;
   return {value:result,revision:before,command:expectedCommand};
  }
  function assertCurrent(snapshot){
   if(snapshot.command!==commandRevision||snapshot.revision!==authRevision)throw changed();
  }
  function credentials(payload){
   const {email,password}=payload||{};
   if(typeof email!=='string'||!new RegExp('^[a-zA-Z0-9_-]{3,16}@'+config.authDomain.replaceAll('.','\\.')+'$').test(email)||
      typeof password!=='string'||!password||password.length>1024)
    throw fail('Enter your Repo Company username and password.',400,'SIGN_IN');
   return {email,password};
  }
  function adoption(payload){
   const p=payload;
   if(typeof p?.access_token!=='string'||p.access_token.length<16||p.access_token.length>16384||
      typeof p?.refresh_token!=='string'||!p.refresh_token||p.refresh_token.length>4096)
    throw fail('Sign in to your Repo Company account again.',400,'SIGN_IN');
   return {access_token:p.access_token,refresh_token:p.refresh_token};
  }
  function assertTransition(context,targetId,signingOut=false){
   if(context.command!==commandRevision||context.overflow||context.events.some(event=>
    event.type==='SIGNED_OUT'?!signingOut:event.id!==targetId&&event.id!==context.beforeId))throw changed();
  }
  async function mutate(action,payload,command){
   if(command!==commandRevision)throw changed();
   const snapshot=await session(command);assertCurrent(snapshot);
   const before=snapshot.value;
   if(action==='adopt'&&before)return snapshot; // A website account always wins.
   const context={command,beforeId:before?.user.id||null,events:[],overflow:false};
   transitions.add(context);
   try{
    if(command!==commandRevision)throw changed();
    let response;
    if(action==='signin')response=await db.auth.signInWithPassword(payload);
    else if(action==='adopt')response=await db.auth.setSession(payload);
    else response=await db.auth.signOut({scope:'local'});
    if(command!==commandRevision)throw changed();
    if(response.error)throw authError(response.error);
    const accepted=action==='signout'?null:publicSession(response.data?.session);
    if(action!=='signout'&&!accepted)throw unavailable();
    const targetId=accepted?.user.id||null;
    assertTransition(context,targetId,action==='signout');
    const current=await session(command);assertCurrent(current);
    assertTransition(context,targetId,action==='signout');
    if((current.value?.user.id||null)!==targetId)throw changed();
    return {...current,value:action==='adopt'?current.value:{}};
   }finally{transitions.delete(context);}
  }
  // Never call asynchronous SDK auth methods inside this callback: the SDK can
  // invoke it while holding its own session lock. Same-account token rotation
  // is not an identity change; signing out or changing users is a boundary.
  db.auth.onAuthStateChange((event,value)=>{
   const id=UUID.test(value?.user?.id||'')?value.user.id:null;
   const boundary=event==='SIGNED_OUT'||identityKnown&&identityId!==id;
   if(boundary)authRevision++;
   noticeChanged=noticeChanged||boundary;
   identityKnown=true;identityId=id;
   for(const context of transitions){
    if(context.events.length>=32)context.overflow=true;
    else context.events.push({type:event,id});
   }
   if(noticePending)return;
   noticePending=true;
   setTimeout(()=>{
    noticePending=false;const identityChanged=noticeChanged;noticeChanged=false;
    if(parentOrigin)parent.postMessage({channel,nonce:parentNonce,event:'changed',accountId:identityId,identityChanged},parentOrigin);
   },0);
  });
  addEventListener('message',async e=>{
   const m=e.data;
   if(e.source!==parent||!allowed.has(e.origin)||m?.channel!==channel||typeof m.nonce!=='string'||!UUID.test(m.nonce)||
      typeof m.id!=='string'||!/^[A-Za-z0-9_.:-]{1,64}$/.test(m.id)||!actions.has(m.action))return;
   if(parentNonce&&(parentNonce!==m.nonce||parentOrigin!==e.origin))return;
   if(!parentNonce&&m.action!=='hello')return;
   parentOrigin=e.origin;parentNonce=m.nonce;
   const response={channel,nonce:m.nonce,id:m.id};
   if(seen.has(m.id)||pending.has(m.id))return reply(e,{...response,error:'That account request was already handled. Try again.',status:409,code:'REQUEST_REUSED'});
   if(pending.size>=32)return reply(e,{...response,error:'The account connection is busy. Try again.',status:503,code:'UNAVAILABLE'});
   seen.add(m.id);while(seen.size>256)seen.delete(seen.values().next().value);
   pending.add(m.id);
   try{
    let snapshot;
    if(m.action==='hello')response.result=true;
    else if(m.action==='session'){
     const command=commandRevision;await mutations;
     snapshot=await session(command);
    }else{
     const payload=m.action==='signin'?credentials(m.payload):m.action==='adopt'?adoption(m.payload):null;
     const command=++commandRevision;
     const next=mutations.then(()=>mutate(m.action,payload,command));
     mutations=next.catch(()=>{});
     snapshot=await next;
    }
    if(snapshot){assertCurrent(snapshot);response.result=snapshot.value;}
   }catch(error){
    const safe=['ACCOUNT_CHANGED','SIGN_IN','UNAVAILABLE'].includes(error?.code)?error:unavailable();
    response.error=safe.message;response.status=safe.status;response.code=safe.code;
   }finally{pending.delete(m.id);}
   reply(e,response);
  });
 }
 const allowed=new Set(['https://morogue.repocompany.uk','https://moratales.repocompany.uk']);
 if(parent===window)return;
 const config=window.repoDashboardConfig,db=window.supabase.createClient(config.url,config.key),channel='morogue-account-v1';
 let parentOrigin=null,parentNonce=null,authRevision=0;
 // The Repo Company origin owns refresh tokens and their rotation. Only a
 // short-lived access token crosses to the two explicitly trusted games.
 async function session(){const {data,error}=await db.auth.getSession();if(error)throw error;const s=data.session;return s?{access_token:s.access_token,expires_at:s.expires_at,user:{id:s.user.id}}:null;}
 async function characters(payload,write=false){
  const revision=authRevision;
  const before=await session();
  if(revision!==authRevision||!before||typeof payload?.userId!=='string'||before.user.id!==payload.userId)throw Error('ACCOUNT_CHANGED');
  const response=await fetch('/api/characters/moratales',{method:write?'POST':'GET',headers:{Authorization:'Bearer '+before.access_token,...(write?{'Content-Type':'application/json'}:{})},...(write?{body:JSON.stringify({revision:payload.revision,characters:payload.characters})}:{}),cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(revision!==authRevision)throw Error('ACCOUNT_CHANGED');
  const value=await response.json(),after=await session();
  if(revision!==authRevision||!after||after.user.id!==before.user.id)throw Error('ACCOUNT_CHANGED');
  if(!response.ok)throw Object.assign(Error('Character connection unavailable'),{code:response.status===409?'revision_conflict':'unavailable'});
  if(value.userId!==before.user.id)throw Error('ACCOUNT_CHANGED');
  return value;
 }
 const reply=(e,value)=>e.source.postMessage(value,e.origin);
 addEventListener('message',async e=>{
  const m=e.data;
  if(e.source!==parent||!allowed.has(e.origin)||m?.channel!==channel||typeof m.nonce!=='string'||!/^[a-f0-9-]{36}$/.test(m.nonce)||typeof m.id!=='string'||m.id.length>64)return;
  if(parentNonce&&(parentNonce!==m.nonce||parentOrigin!==e.origin))return;
  parentOrigin=e.origin;parentNonce=m.nonce;
  const response={channel,nonce:m.nonce,id:m.id};
  try{
   if(m.action==='hello')response.result=true;
   else if(m.action==='session')response.result=await session();
   else if(m.action==='characters')response.result=await characters(m.payload);
   else if(m.action==='characters-save'&&e.origin==='https://moratales.repocompany.uk')response.result=await characters(m.payload,true);
   else if(m.action==='signin'){
    const {email,password}=m.payload||{};
    if(typeof email!=='string'||!new RegExp('^[a-zA-Z0-9_-]{3,16}@'+config.authDomain.replaceAll('.','\\.')+'$').test(email)||typeof password!=='string'||password.length>1024)throw Error('Enter your Repo Company username and password.');
    const {error}=await db.auth.signInWithPassword({email,password});if(error)throw Error('That username or password was not accepted.');response.result={};
   }else if(m.action==='signout'){const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;response.result={};}
   else if(m.action==='adopt'){
    // One-time migration for players already signed in on the standalone game.
    // Never replace a different account already signed in at Repo Company.
    if(!await session()){
     const p=m.payload;if(typeof p?.access_token!=='string'||typeof p?.refresh_token!=='string'||p.access_token.length>16384||p.refresh_token.length>4096)throw Error('Could not connect this account.');
     const {error}=await db.auth.setSession({access_token:p.access_token,refresh_token:p.refresh_token});if(error)throw Error('Please sign in again.');
    }
    response.result=await session();
   }else return;
  }catch(error){response.error=['signin','adopt'].includes(m.action)?error.message:'Your account connection is temporarily unavailable.';if(error.code)response.code=error.code;}
  reply(e,response);
 });
 db.auth.onAuthStateChange(()=>{authRevision++;setTimeout(()=>{if(parentOrigin)parent.postMessage({channel,nonce:parentNonce,event:'changed'},parentOrigin);},0);});
})();
