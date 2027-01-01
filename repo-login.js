(() => {
 'use strict';
 const host=document.getElementById('repo-login'),html=document.documentElement,service=window.repoAccount;
 if(!host||!service)return;
 const native=()=>html.dataset.repoLauncher==='true';
 const companion=html.dataset.repoCompanion==='true';
 const presentation=document.createElement('div');host.append(presentation);
 const publicInfo=document.getElementById('repo-public-info');
 if(publicInfo){publicInfo.dataset.loginMounted='true';presentation.append(publicInfo);}
 const mark=window.mountRepoLogin(presentation);
 const root=presentation.shadowRoot,$=id=>root.getElementById(id),screen=root.querySelector('.website-fallback');
 const form=$('sign-in-form'),username=$('sign-in-username'),password=$('sign-in-password');
 const fields=form.querySelector('.current-fields'),links=root.querySelector('.web-links');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let busy=false,error='',focusNext=true,transition=null;
 const glide=window.mountGlide({
  root,entry:screen,request:window.repoWebAccess,
  onOpen(){clearPassword();error='';$('sign-in-error').hidden=true;screen.dataset.currentState='ready'}
 });
 function permitted(){
  // The Wibs companion waits for messaging listeners before opening the account.
  const state=service.state;
  return (state.ready||(!companion&&!!state.character))&&!!state.user&&state.user.is_anonymous!==true;
 }
 function clearPassword(){
  password.value='';password.type='password';
  $('password-visibility').setAttribute('aria-pressed','false');
  $('password-visibility').setAttribute('aria-label','Show password');
 }
 function finishHandoff(){
  // Follow the renderer's finish time even when the collection is busy painting.
  const token=transition;
  const finish=()=>{
   if(transition!==token)return;
   clearTimeout(token);transition=null;render();
  };
  const exit=screen.getAnimations?.().find(a=>a.animationName==='current-handoff');
  if(exit)exit.finished.then(finish,finish);
  else finish();
 }
 function render(){
  const signedIn=permitted(),locked=!native()&&(busy||!signedIn);
  html.dataset.repoAuth=locked?'locked':'ready';
  if((native()||!signedIn)&&transition!==null){
   clearTimeout(transition);transition=null;
  }
  if(!locked&&transition===null){
   if(host.open)host.close();
   host.removeAttribute('data-handoff');
   screen.hidden=true;screen.dataset.current='false';
   if(glide.active())glide.reset();
   mark.setActive(false);clearPassword();error='';focusNext=true;return;
  }
  const success=transition!==null,loading=!busy&&!success&&!service.state.ready;
  const waiting=busy||success||loading;
  if(waiting&&glide.active())glide.reset();
  screen.hidden=false;screen.dataset.current='true';
  screen.dataset.phase=loading?'loading':busy?'signing-in':'sign-in';
  screen.dataset.currentState=success?'success':busy?'pending':error?'error':'ready';
  host.toggleAttribute('data-handoff',success);
  fields.inert=links.inert=waiting;
  form.hidden=links.hidden=loading;
  form.setAttribute('aria-busy',String(busy));
  const status=success?'Welcome back':busy?'Signing in':loading?'Connecting to Repo Company':'';
  if($('current-status').textContent!==status)$('current-status').textContent=status;
  $('sign-in-error').hidden=!error;$('sign-in-error').textContent=error;
  $('sign-in-submit').disabled=waiting;
  if(!host.open){window.accountMenu?.close({route:false});host.showModal();}
  mark.setActive(true);
  if(!waiting&&focusNext&&!glide.active()){
   focusNext=false;
   if(matchMedia('(pointer:fine)').matches)(error?password:username).focus({preventScroll:true});
  }
 }
 host.addEventListener('cancel',event=>event.preventDefault());
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||transition!==null||!host.open||form.hidden||glide.active())return;
  busy=true;error='';render();
  try{
   await service.signIn(username.value.trim(),password.value);
   if(permitted()&&!native()&&!reduced.matches&&!document.hidden){
    transition=setTimeout(()=>{transition=null;render();},1700);
   }
  }catch(e){error=e.message||'Unable to sign in. Please try again.';}
  finally{
   busy=false;clearPassword();focusNext=true;render();
   if(transition!==null)finishHandoff();
  }
 });
 // Guest play opens in the independent Reparty player. Never unlock the collection.
 const room=new URLSearchParams(location.search).get('room');
 if(/^[a-f0-9]{12}$/i.test(room||''))$('reparty-guest').href='/reparty/?guest=1&room='+room.toLowerCase();
 $('current-download').hidden=companion;
 $('current-download').onclick=event=>{if(window.repoDownloads){event.preventDefault();window.repoDownloads.open();}};
 $('password-visibility').onclick=()=>{
  const visible=password.type==='password';
  password.type=visible?'text':'password';
  $('password-visibility').setAttribute('aria-pressed',String(visible));
  $('password-visibility').setAttribute('aria-label',visible?'Hide password':'Show password');
 };
 addEventListener('repo-collection-ready',render);
 addEventListener('repo-account-state',render);
 new MutationObserver(render).observe(html,{attributes:true,attributeFilter:['data-repo-launcher']});
 // A deep link must not place an account dialog above the login gate.
 new MutationObserver(records=>{
  if(!host.open||transition!==null)return;
  if(records.some(r=>r.target!==host&&r.target.matches('dialog[open]:not(#repo-downloads):not(.repo-phone-install)'))){
   host.close();host.showModal();
  }
 }).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 render();
})();
