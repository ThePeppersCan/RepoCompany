'use strict';
// Use the same form, mark, wave, material and motion as the Windows renderer.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
module.exports=function buildWebLogin(root,dist){
 const source=path.join(root,'desktop/renderer'),read=name=>fs.readFileSync(path.join(source,name),'utf8');
 const {logo,css:brandCSS,motion}=require('./build-game-loader.cjs').brand(root,dist);
 const html=read('index.html');
 const form=html.match(/<form id="sign-in-form"[\s\S]*?<\/form>/)?.[0];
 const artwork=html.match(/<div class="current-art"[\s\S]*?<canvas><\/canvas><\/div>\s*<\/div>/)?.[0];
 if(!form?.includes('current-fields')||!artwork)throw Error('Check the shared Current login markup.');
 const files=['current-dark.webp','current-silk.webp','manrope.woff2','manrope-LICENSE.txt'];
 const urls={};
 for(const file of files){
   const bytes=fs.readFileSync(path.join(source,'assets',file));
   const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16);
   const output='assets/'+hash+'-'+file;
   fs.writeFileSync(path.join(dist,output),bytes);
   urls['assets/'+file]='/'+output;
 }
 function publish(code){
   for(const [from,to] of Object.entries(urls))code=code.replaceAll(from,to);
   return code;
 }
 const css=read('styles.css')+brandCSS+publish(read('current.css'))+read('glide.css')+fs.readFileSync(path.join(root,'tools/current-web.css'),'utf8');
 const font=publish(read('evergreen.css').match(/@font-face\s*\{[^}]+\}/)[0]);
 const outer=font+fs.readFileSync(path.join(root,'tools/current-host.css'),'utf8');
 const fields=form;
 if(!fields.includes('sign-in-reset'))throw Error('Missing login actions');
 const markup='<style>'+css+'</style><main class="website-fallback" data-phase="loading" aria-labelledby="connection-title" hidden>'+
  '<div class="entry-atmosphere" aria-hidden="true"></div>'+artwork+
  '<div class="connection-card">'+logo+'<div class="current-name" aria-hidden="true">Repo Company</div>'+
  '<h1 id="connection-title">Log in to Repo Company</h1><span id="current-status" role="status"></span>'+fields+'</div>'+
  '<div class="web-links"><slot></slot><div class="web-shortcuts">'+
  '<a id="reparty-guest" href="/reparty/?guest=1"><img src="/assets/reparty/reparty-tv.svg" alt="" width="21" height="21">Join Reparty as a guest</a>'+
  '<a id="current-download" href="/app/?install=1" aria-label="Get the app · Phone or desktop"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>Get the app</a></div></div></main>';
 const wave=publish(read('current-motion.js')).replace("document.querySelector('.website-fallback')","root.querySelector('.website-fallback')");
 if(!wave.includes("root.querySelector('.website-fallback')"))throw Error('Current motion target missing');
 // Earlier portal identities retain their own glass runtime for games.
 const brand=motion.replaceAll('window.repoGlass','window.repoGlideGlass')+'\nwindow.repoGlass ??= window.repoGlideGlass;\n';
 const runtime=brand+'\n'+read('glide.js')+'\n'+fs.readFileSync(path.join(root,'tools/web-access.js'),'utf8')+'\n';
 fs.writeFileSync(path.join(dist,'repo-login-template.js'),runtime+
  '\nwindow.mountRepoLogin = function(host) {\n'+
  '  const style=document.createElement("style");style.textContent='+JSON.stringify(outer)+';document.head.append(style);\n'+
  '  const root=host.attachShadow({mode:"open"});root.innerHTML='+JSON.stringify(markup)+';\n'+
  '  if(window.IntersectionObserver && window.ResizeObserver){\n'+wave+'\n  }\n'+
  '  return window.repoBrandMotion=window.repoGlideGlass.create(root.querySelector(".brand-motion"));\n};\n');
 // Email links are separate, strictly self-hosted documents. No inline
 // styles, inline scripts, dashboard code or third-party resources.
 fs.writeFileSync(path.join(dist,'repo-current-access.css'),outer+css);
 fs.writeFileSync(path.join(dist,'repo-current-access.js'),runtime+publish(read('current-motion.js')));
};
