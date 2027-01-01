(() => {
 'use strict';
 const service=window.repoAccount;if(!service)return;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const modal=document.createElement('dialog');modal.className='account-email-dialog';modal.setAttribute('aria-labelledby','account-email-title');document.body.append(modal);
 let current=null,status=null,prompted=false,busy=false,revision=0;
 async function api(route,body){const {data:{session}}=await service.db.auth.getSession();if(!session)throw Error('Sign in to continue.');const r=await fetch('/api/accounts/'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const result=await r.json();if(!r.ok)throw Error(result.error||'Please try again.');return result;}
 function close(){if(!busy)modal.close();}
 function emailPrompt(){
  prompted=true;modal.innerHTML='<h2 id="account-email-title">'+(status?.verified?'Your account email':'Add your email')+'</h2><p>'+(status?.verified?'Verified email: <strong>'+esc(status.email)+'</strong>. You can update it below.':'Verify your email for password recovery. Your username and game progress stay the same.')+'</p><form><label>Email<input type="email" name="email" autocomplete="email" required maxlength="254" value="'+esc(status?.email||'')+'"></label><label>Current password<input type="password" name="password" autocomplete="current-password" required></label><p class="account-email-feedback" role="status"></p><div class="account-email-actions"><button type="submit">Send verification email</button><button type="button" class="account-email-secondary" data-check>I’ve verified my email</button><button type="button" class="account-email-secondary" data-close>'+(status?.verified?'Close':'Later')+'</button></div></form>';
  const form=modal.querySelector('form'),feedback=modal.querySelector('[role=status]');
  form.onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;form.querySelector('[type=submit]').disabled=true;feedback.textContent='Sending…';try{const result=await api('email',Object.fromEntries(new FormData(form)));feedback.textContent=result.message;}catch(e){feedback.textContent=e.message;}finally{form.elements.password.value='';busy=false;form.querySelector('[type=submit]').disabled=false;}};
  modal.querySelector('[data-check]').onclick=async()=>{try{status=await api('status');if(status.verified){feedback.textContent='Your email is verified.';setTimeout(close,800);}else feedback.textContent='Open the link in your email first, then try again.';}catch(e){feedback.textContent=e.message;}};
  modal.querySelector('[data-close]').onclick=close;if(!modal.open)modal.showModal();
 }
 function mount(){
  const settings=document.querySelector('#account-menu[data-account-tab=settings] .account-settings-layout>div');
  if(!settings||settings.querySelector('.account-email-tools'))return;
  const tools=document.createElement('div');tools.className='account-email-tools';
  tools.innerHTML='<button type="button" data-email>Email & verification</button>';
  tools.querySelector('[data-email]').onclick=emailPrompt;
  settings.prepend(tools);
 }
 async function accountChanged(){const id=service.state.user?.id;if(id===current){mount();return;}current=id;status=null;prompted=false;const ticket=++revision;if(!id){busy=false;modal.close();return;}try{const loaded=await api('status');if(ticket!==revision)return;status=loaded;mount();if(!status.verified&&!prompted)emailPrompt();}catch{/* An email-service outage must not lock existing players out. Settings offers retry. */}}
 new MutationObserver(mount).observe(document.getElementById('account-menu'),{subtree:true,childList:true,attributes:true,attributeFilter:['data-account-tab']});
 // Opening the restored Wibs route after sign-in must not cover this prompt.
 new MutationObserver(records=>{if(!modal.open||document.getElementById('repo-login')?.open)return;if(records.some(r=>r.target!==modal&&r.target.matches('dialog[open]'))){const focused=modal.contains(document.activeElement)?document.activeElement:null;modal.close();modal.showModal();focused?.focus({preventScroll:true});}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 addEventListener('repo-account-state',accountChanged);addEventListener('storage',event=>{if(event.key==='repo-email-verified'&&current)api('status').then(result=>{status=result;if(result.verified)close();}).catch(()=>{});});
 service.db.auth.onAuthStateChange(event=>{if(event==='SIGNED_IN'){prompted=false;current=null;setTimeout(accountChanged,0);}});
 window.repoAccountEmail={open:emailPrompt};accountChanged();
})();
