(() => {
 'use strict';
 addEventListener('hashchange',()=>{if(location.hash)location.reload();});
 const host=document.getElementById('account-access-content'),params=new URLSearchParams(location.hash.slice(1));
 const purpose=params.get('purpose'),token=params.get('token')||'',recover=new URLSearchParams(location.search).get('mode')==='recover';
 // Keep activation secrets out of history, referrers and subsequent navigation.
 history.replaceState(null,'',location.pathname);
 const verify=purpose==='email',activate=purpose==='signup'||purpose==='invite';
 const route=purpose?'complete':recover?'recover':'signup';
 const joining=route==='signup';
 const title=joining?'Join Repo Company':verify?'Verify your email':activate?'Finish creating your account':recover?'Forgot your password?':'Choose a new password';
 const intro=joining?'Enter your username and email. We’ll send a link to verify your email and set your password.':
  verify?'Confirm that this email belongs to you.':
  activate?'Choose a password of at least 12 characters to verify your email and start playing.':
  recover?'Enter the verified email linked to your account.':'Use at least 12 characters for your new password.';
 const email='<label>Email<input name="email" type="email" maxlength="254" autocomplete="email" required></label>';
 const fields=joining?'<label>Username<input name="username" minlength="3" maxlength="16" pattern="[A-Za-z0-9_\\-]{3,16}" title="3–16 letters, numbers, underscores or hyphens" autocomplete="username" required></label>'+email+'<label class="account-honeypot" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>':
  route==='recover'?email:verify?'':'<label>New password<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><label>Confirm password<input name="confirmation" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label>';
 const action=joining?'Send verification email':verify?'Verify email':activate?'Create account':recover?'Send reset email':'Save password';
 host.innerHTML='<h1>'+title+'</h1><p>'+intro+'</p><form>'+fields+'<p role="status" class="account-email-feedback"></p><button type="submit">'+action+'</button></form>';
 const form=host.querySelector('form'),feedback=form.querySelector('[role=status]'),button=form.querySelector('button');
 let busy=false;
 form.onsubmit=async event=>{
  event.preventDefault();
  if(busy)return;
  const body=Object.fromEntries(new FormData(form));
  if(body.password&&body.password!==body.confirmation){feedback.textContent='Your passwords do not match.';return;}
  delete body.confirmation;
  if(route==='complete')Object.assign(body,{token,purpose});
  busy=true;button.disabled=true;feedback.textContent='Please wait…';
  try{
   const response=await fetch('/api/accounts/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const result=await response.json();
   if(!response.ok)throw Error(result.error||'Please try again.');
   feedback.textContent=result.message||'Done.';
   if(joining){
    button.textContent='Send again';
    button.disabled=false;
   }else{
    for(const input of form.querySelectorAll('input')){input.value='';input.disabled=true;}
    button.hidden=true;
   }
   if(verify)try{localStorage.setItem('repo-email-verified',String(Date.now()));}catch{}
  }catch(e){feedback.textContent=e.message;button.disabled=false;}
  finally{for(const input of form.querySelectorAll('input[type=password]'))input.value='';busy=false;}
 };
})();
