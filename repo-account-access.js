(() => {
  'use strict';
  const entry=document.getElementById('account-access-content');
  const params=new URLSearchParams(location.hash.slice(1));
  const purpose=params.get('purpose');
  let token=params.get('token')||'';
  const recover=new URLSearchParams(location.search).get('mode')==='recover';
  history.replaceState(null,'',location.pathname);
  addEventListener('hashchange',()=>{if(location.hash)location.reload()});
  const initial=purpose==='email'?'verify':purpose==='signup'||purpose==='invite'?'activate':
    purpose?'password':recover?'recover':'signup';
  const mark=window.repoGlideGlass.create(entry.querySelector('.brand-motion'));
  mark.setActive(true);
  window.mountGlide({
    root:document,entry,initial,
    onBack(){location.assign('/')},
    async request(mode,values){
      if(!purpose)return window.repoWebAccess(mode,values);
      const result=await window.repoWebAccess('complete',{...values,purpose,token});
      token='';
      if(purpose==='email')try{localStorage.setItem('repo-email-verified',String(Date.now()))}catch{}
      return result;
    }
  });
  addEventListener('pagehide',()=>{
    mark.setActive(false);
    for(const input of entry.querySelectorAll('input'))input.value='';
  });
  addEventListener('pageshow',()=>mark.setActive(true));
})();
