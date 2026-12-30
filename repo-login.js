(() => {
 'use strict';
 const host=document.getElementById('repo-login'),html=document.documentElement,service=window.repoAccount;
 if(!host||!service)return;
 const native=()=>html.dataset.repoLauncher==='true';
 let busy=false,create=false,error='',wasLocked=true;
 const presentation=document.createElement('div');host.append(presentation);
 const publicInfo=document.getElementById('repo-public-info');
 if(publicInfo){publicInfo.dataset.loginMounted='true';presentation.append(publicInfo);}
 window.mountRepoLogin(presentation);
 const root=presentation.shadowRoot,$=id=>root.getElementById(id),screen=root.querySelector('.website-fallback');
 const form=$('sign-in-form'),username=$('sign-in-username'),password=$('sign-in-password');
 function render(){
  // The phone opens Wibs directly and needs the messaging account listeners
  // to run first. Only the collection can render on character data alone.
  const state=service.state,collectionReady=html.dataset.repoCompanion!=='true'&&!!state.character;
  const locked=!native()&&(busy||(!state.ready&&!collectionReady)||!state.user||state.user.is_anonymous===true);
  html.dataset.repoAuth=locked?'locked':'ready';
  if(!locked){if(host.open)host.close();window.repoBrandMotion.setActive(false);password.value='';wasLocked=false;return;}
  const loading=busy||!state.ready;
  screen.dataset.phase=busy?'signing-in':loading?'loading':'sign-in';
  form.hidden=loading;
  $('sign-in-error').hidden=!error;$('sign-in-error').textContent=error;
  $('sign-in-submit').disabled=busy;$('sign-in-submit').textContent=create?'Create account':'Log in';
  $('sign-in-mode').textContent=create?'Back to log in':'Request an account';password.autocomplete=create?'new-password':'current-password';
  if(!host.open){window.accountMenu?.close({route:false});host.showModal();}
  window.repoBrandMotion.setActive(loading);
  if(!loading&&(wasLocked||root.activeElement===null)){username.focus({preventScroll:true});wasLocked=false;}
 }
 host.addEventListener('cancel',event=>event.preventDefault());
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;busy=true;error='';render();
  try{await service.signIn(username.value.trim(),password.value,create);}
  catch(e){error=e.message||'Unable to sign in. Please try again.';}
  finally{busy=false;password.value='';password.type='password';$('password-visibility').setAttribute('aria-pressed','false');$('password-visibility').setAttribute('aria-label','Show password');wasLocked=true;render();}
 });
 $('sign-in-mode').addEventListener('click',()=>{location.href='/account-access/?mode=request';});
 const reset=document.createElement('button');reset.type='button';reset.className=$('sign-in-mode').className;reset.textContent='Forgot password?';reset.onclick=()=>{location.href='/account-access/?mode=recover';};$('sign-in-mode').after(reset);
 // This link opens only the standalone player. Never dismiss the account gate.
 const guest=document.createElement('a');
 guest.id='reparty-guest';
 const room=new URLSearchParams(location.search).get('room');
 guest.href='/reparty/?guest=1'+(/^([a-f0-9]{12})$/i.test(room||'')?'&room='+room.toLowerCase():'');
 guest.textContent='Join Reparty as a guest';
 guest.style.cssText='display:flex;align-items:center;justify-content:center;gap:9px;border:1px solid #64796c;border-radius:10px;padding:11px 14px;background:#192822;color:#e3f5d9;font-size:14px;font-weight:600;text-decoration:none;margin-top:10px';
 const tv=document.createElement('img');tv.src='/assets/reparty/reparty-tv.svg';tv.alt='';tv.width=23;tv.height=23;guest.prepend(tv);
 form.append(guest);
 const phone=document.createElement('a');phone.href='/app/?install=1';phone.textContent='Get the app · Phone or desktop';phone.onclick=event=>{if(window.repoDownloads){event.preventDefault();window.repoDownloads.open();}};phone.style.cssText='display:block;text-align:center;color:inherit;font-size:12px;margin-top:12px';if(html.dataset.repoCompanion!=='true')form.append(phone);
 $('password-visibility').addEventListener('click',()=>{const visible=password.type==='password';password.type=visible?'text':'password';$('password-visibility').setAttribute('aria-pressed',String(visible));$('password-visibility').setAttribute('aria-label',visible?'Hide password':'Show password');});
 addEventListener('repo-collection-ready',render);
 addEventListener('repo-account-state',render);
 // Native sign-in is owned by the launcher; its hidden portal must stay usable.
 new MutationObserver(render).observe(html,{attributes:true,attributeFilter:['data-repo-launcher']});
 // A deep link must not place an account dialog above the login gate.
 new MutationObserver(records=>{if(!host.open)return;if(records.some(r=>r.target!==host&&r.target.matches('dialog[open]:not(#repo-downloads):not(.repo-phone-install)'))){host.close();host.showModal();}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 render();
})();
