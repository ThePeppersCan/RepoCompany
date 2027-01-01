/* One account surface for the launcher and both web entry points. The host
   owns the transport. The emailed link is handled by the isolated web page. */
(() => {
  'use strict';
  const symbols = {
    username: '<circle cx="12" cy="7.5" r="4"/><path d="M4.5 21v-1.5a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5V21Z"/>',
    email: '<rect x="2.3" y="4.6" width="19.4" height="14.8" rx="3"/><path d="m3.3 6.4 7.2 5.7a2.4 2.4 0 0 0 3 0l7.2-5.7"/>',
    lock: '<rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M7.3 10V7a4.7 4.7 0 1 1 9.4 0v3M12 15v1.5"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    eye: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/><path class="eye-slash" d="M3 3l18 18"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">'+symbols[name]+'</svg>';
  const layouts = {
    signup: ['Create account','We’ll email you a link to set your password.','Send verification link',['username','email']],
    recover: ['Forgot password?','Enter your account email to get a reset link.','Send reset link',['email']],
    inbox: ['Check your email','','Send again',[]],
    activate: ['Set your password','Use at least 12 characters.','Create account',['password','confirmation']],
    password: ['New password','Use at least 12 characters.','Save password',['password','confirmation']],
    verify: ['Verify your email','Confirm this email belongs to you.','Verify email',[]],
    done: ['Account ready','','',[]]
  };
  const fields = {
    username:['Username','text','username',3,16],
    email:['Email address','email','email',1,254],
    password:['New password','password','new-password',12,128],
    confirmation:['Confirm password','password','new-password',12,128]
  };
  function field(key) {
    const [name,type,autocomplete,min,max] = fields[key];
    const password = type === 'password';
    const rule = key === 'username' ? ' pattern="[A-Za-z0-9_\\-]{3,16}" title="Use 3–16 letters, numbers, underscores or hyphens."' : '';
    return '<div class="current-field"><label for="glide-'+key+'">'+name+'</label>'+icon(password?'lock':key)+
      '<input id="glide-'+key+'" name="'+key+'" type="'+type+'" autocomplete="'+autocomplete+'" autocapitalize="none" spellcheck="false" placeholder="'+name+'" minlength="'+min+'" maxlength="'+max+'" required'+rule+'>'+
      (password?'<button type="button" class="glide-eye" aria-label="Show password" aria-pressed="false">'+icon('eye')+'</button>':'')+'</div>';
  }

  window.mountGlide = function({root,entry,request,onOpen,onBack,initial}) {
    const get = id => root.getElementById(id);
    const login = get('sign-in-form');
    const form = document.createElement('form');
    form.id = 'glide-form';
    form.className = 'sign-in-form';
    form.setAttribute('aria-labelledby','glide-heading');
    form.method = 'post';
    form.hidden = true;
    const card = entry.querySelector('.connection-card');
    card.append(form);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let page = 'login', pending = false, revision = 0, resend, exit, focusFrame;
    const active = () => page !== 'login';
    const canMove = () => !document.hidden && !reduced.matches && !!entry.animate;
    const previous = () => active() ? form : login;
    const pos = el => el?.getBoundingClientRect();

    function reset() {
      ++revision;
      exit?.cancel();exit=null;
      cancelAnimationFrame(focusFrame);
      pending=false;resend=null;page='login';
      entry.dataset.glide='login';
      form.hidden=true;form.removeAttribute('aria-busy');form.replaceChildren();
      if(login)login.inert=false;
    }
    function draw(next, message, focus) {
      const old = previous();
      const oldUsername = pos(old?.querySelector('input[name=username]')?.closest('.current-field'));
      const brand = [entry.querySelector('.brand-loader'),entry.querySelector('.current-name')].filter(Boolean);
      const before = brand.map(pos);
      const loginName = get('sign-in-username');
      const savedName = next==='signup' ? loginName?.value : '';
      if(next==='login') reset();
      else {
        if(!active())onOpen?.();
        page=next;entry.dataset.glide=page;
        if(login)login.inert=true;
        pending=false;
        const [heading,description,label,keys] = layouts[page];
        const submit = !!label && (page!=='inbox'||!!resend);
        const badge = page==='inbox'?'email':page==='done'?'check':'';
        form.hidden=false;form.removeAttribute('aria-busy');
        // Only fixed UI strings build markup. API messages are plain text.
        form.innerHTML='<div class="current-fields">'+
          (badge?'<div class="glide-seal" aria-hidden="true">'+icon(badge)+'</div>':'')+
          '<h2 class="current-heading" id="glide-heading" tabindex="-1">'+heading+'</h2>'+
          '<p class="glide-description">'+description+'</p>'+
          keys.map(field).join('')+
          (page==='signup'?'<label class="glide-trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>':'')+
          '<p id="glide-feedback" role="alert" hidden></p>'+
          '<div class="current-actions">'+
          (submit?'<button id="glide-submit" type="submit" class="glide-primary"><span>'+label+'</span></button>':'')+
          '<button id="glide-back" type="button" class="'+(submit?'glide-secondary':'glide-primary')+'"><span>Back to log in</span></button>'+
          '</div></div>';
        if(savedName)get('glide-username').value=savedName;
        if(message)form.querySelector('.glide-description').textContent=message;
        if(page==='done')get('glide-heading').textContent=initial==='verify'?'Email verified':initial==='password'?'Password saved':'Account ready';
        get('glide-back').onclick=back;
        for(const eye of form.querySelectorAll('.glide-eye'))eye.onclick=()=>{
          const input=eye.previousElementSibling,visible=input.type==='password';
          input.type=visible?'text':'password';
          eye.setAttribute('aria-pressed',String(visible));eye.setAttribute('aria-label',visible?'Hide password':'Show password');
        };
      }
      const live=previous();
      if(!live)return;
      entry.dispatchEvent(new Event('glide-change'));
      if(canMove()){
        const ease='cubic-bezier(.18,.82,.22,1)',smooth='cubic-bezier(.46,.02,.19,1)';
        brand.forEach((el,i)=>{
          const b=pos(el),dy=before[i].top-b.top;
          if(before[i].width&&Math.abs(dy)>1)el.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:650,easing:smooth});
        });
        const items=live.querySelectorAll('.glide-seal,.current-heading,.glide-description,.current-field,.current-actions,#sign-in-reset');
        items.forEach((el,i)=>{
          if(oldUsername?.width&&el.matches('.current-field')&&el.querySelector('input[name=username]')){
            el.animate([{transform:'translateY('+(oldUsername.top-pos(el).top)+'px)'},{transform:'none'}],{duration:540,easing:smooth});
          }else{
            el.animate([{opacity:0,transform:'translateY('+(active()?15:-12)+'px)'},{opacity:1,transform:'none'}],
              {duration:460,delay:34*i,easing:ease,fill:'backwards'});
          }
        });
      }
      cancelAnimationFrame(focusFrame);
      if(focus)focusFrame=requestAnimationFrame(()=>{
        if(!live.isConnected||live.hidden||entry.hidden)return;
        const fine=matchMedia('(pointer:fine)').matches;
        const target=active()?(fine&&form.querySelector('.current-field input')||get('glide-heading')):(fine?loginName:get('sign-in-mode'));
        target?.focus({preventScroll:true});
      });
    }
    function change(next,message,focus=true) {
      const ticket=++revision;
      exit?.cancel();exit=null;
      const old=previous();
      const finish=()=>{if(ticket===revision){exit=null;draw(next,message,focus)}};
      if(!canMove()||!old||old.hidden){finish();return}
      exit=old.querySelector('.current-fields').animate(
        [{opacity:1,transform:'none'},{opacity:0,transform:'translateY('+(next==='login'?8:-8)+'px)'}],
        {duration:145,easing:'ease-in',fill:'forwards'});
      exit.finished.then(()=>{if(ticket===revision){exit.cancel();finish()}},()=>{});
    }
    function back(){
      if(onBack){onBack();return}
      change('login');
    }
    function open(mode){
      if(active()||pending||exit||login?.hidden||login?.inert||entry.dataset.current!=='true')return;
      if(mode==='signup'||mode==='recover')change(mode);
    }
    if(login){
      get('sign-in-mode').addEventListener('click',()=>open('signup'));
      get('sign-in-reset').addEventListener('click',()=>open('recover'));
    }
    form.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!event.isComposing){event.preventDefault();event.stopPropagation();back()}
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(pending||exit||!active()||form.hidden||entry.hidden||!get('glide-submit'))return;
      const ticket=revision,action=page==='inbox'?'signup':page;
      const feedback=get('glide-feedback'),submit=get('glide-submit');
      const values=resend||Object.fromEntries(new FormData(form));
      if(values.password&&values.password!==values.confirmation){
        feedback.textContent='Your passwords do not match.';feedback.hidden=false;
        get('glide-confirmation').focus();return;
      }
      delete values.confirmation;
      feedback.hidden=true;feedback.textContent='';
      pending=true;submit.disabled=true;form.setAttribute('aria-busy','true');
      const inputs=[...form.querySelectorAll('input')];
      for(const input of inputs)input.readOnly=true;
      try {
        const result=await request(action,values);
        if(ticket!==revision)return;
        if(result?.ok===false)throw Error(result.error||'Please try again.');
        const fallback=action==='recover'?'If that email is linked to an account, you’ll receive a reset link.':action==='signup'?'Check your inbox for a link to finish creating your account.':'You can now log in.';
        if(action==='signup')resend=values;
        change(action==='signup'||action==='recover'?'inbox':'done',result?.message||fallback);
      }catch(error){
        if(ticket!==revision)return;
        feedback.textContent=error?.message||'Unable to continue. Please try again.';
        feedback.hidden=false;
      }finally{
        if(ticket===revision){
          pending=false;submit.disabled=false;form.removeAttribute('aria-busy');
          for(const input of inputs){
            input.readOnly=false;
            if(input.autocomplete==='new-password'){
              input.value='';input.type='password';
              input.nextElementSibling?.setAttribute('aria-pressed','false');
              input.nextElementSibling?.setAttribute('aria-label','Show password');
            }
          }
        }
      }
    });
    if(initial&&Object.hasOwn(layouts,initial))draw(initial,'',false);
    else entry.dataset.glide='login';
    return Object.freeze({active:()=>active()||!!exit,reset,open});
  };
})();
