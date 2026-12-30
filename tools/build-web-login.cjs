'use strict';
// Share the launcher's actual presentation instead of maintaining a second skin.
const fs=require('node:fs'),path=require('node:path');
module.exports=function buildWebLogin(root,dist){
 const source=path.join(root,'desktop/renderer'),html=fs.readFileSync(path.join(source,'index.html'),'utf8');
 const {logo,css:brandCSS,motion}=require('./build-game-loader.cjs').brand(root,dist);
 const form=html.match(/<form id="sign-in-form"[\s\S]*?<\/form>/)?.[0];
 if(!form)throw Error('Launcher login markup changed; update the shared web login build.');
 const css=fs.readFileSync(path.join(source,'styles.css'),'utf8')+'\n:host{display:block;color:#eceade;font-family:"Segoe UI Variable Text","Segoe UI",sans-serif;color-scheme:dark;-webkit-font-smoothing:antialiased}.website-fallback{position:relative;inset:auto;min-height:100dvh;padding:30px;box-sizing:border-box}.connection-card{margin:auto}.website-fallback button{padding-left:14px;padding-right:14px}.website-fallback #connection-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}@media(max-width:480px){.sign-in-form input{font-size:16px}}';
 const markup='<style>'+css+brandCSS+'\n.website-fallback:not([data-phase="sign-in"]) slot{display:none}</style><main class="website-fallback" data-phase="loading" aria-labelledby="connection-title"><div class="entry-atmosphere" aria-hidden="true"></div><div class="connection-card">'+logo+'<h1 id="connection-title">Log in to Repo Company</h1>'+form+'<slot></slot></div></main>';
 fs.writeFileSync(path.join(dist,'repo-login-template.js'), motion +
  '\nwindow.mountRepoLogin = function(host) {\n' +
  '  const root = host.attachShadow({mode:"open"});\n' +
  '  root.innerHTML = ' + JSON.stringify(markup) + ';\n' +
  '  return window.repoBrandMotion = window.repoGlass.create(root.querySelector(".brand-motion"));\n' +
  '};\n');
};
