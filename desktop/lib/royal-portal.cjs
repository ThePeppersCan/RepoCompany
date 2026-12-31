'use strict';
// Optional packaged UI. The live HTTPS document must succeed first and match
// the known integration points. Other documents, account APIs and redirects
// keep the existing network path. Never serve arbitrary files from the app.
const fs=require('node:fs'),path=require('node:path');
function createRoyalPortal(root,serveFile){
 const dir=path.join(root,'royal-ui'),index=path.join(dir,'assets.json');
 if(!fs.existsSync(index))return null;
 const bundle=JSON.parse(fs.readFileSync(index,'utf8'));
 const files=new Set(bundle.files);
 function prepare(html){
   const {previous,menu,views,nextMenu,bootstrap,styles,scripts}=bundle;
   const entry='<script src="'+menu+'"';
   if(html.includes('data-repo-companion="true"')||html.includes('-account-silk.js')||
       ![entry,previous,'</head>','</body>'].every(m=>html.includes(m)&&html.indexOf(m)===html.lastIndexOf(m)))return html;
   if(bundle.shell&&!html.includes(bundle.shell))return html;
   if(bundle.community&&!html.includes(bundle.community))return html;
   const original=html;
   for(const [from,to] of [['identity','nextIdentity'],['collection','nextCollection'],['workspaces','nextWorkspaces']]){
     if(!(from in bundle||to in bundle))continue;
     const prefix=from==='collection'?'<script defer src="':'<script src="';
     const tag=prefix+bundle[from]+'"';
     if(!bundle[from]||!files.has(bundle[to])||!html.includes(tag)||html.indexOf(tag)!==html.lastIndexOf(tag))return original;
     html=html.replace(tag,prefix+bundle[to]+'"');
   }
   if(bundle.shell)html=html.replace(bundle.shell,bundle.nextShell);
   if(bundle.community)html=html.replace(bundle.community,bundle.nextCommunity);
   return html.replace(previous,views).replace(entry,()=>bootstrap+'<script src="'+nextMenu+'"')
    .replace('</head>',()=>styles+'</head>').replace('</body>',()=>scripts+'</body>');
 }
 return {
  prepare,
  file(request,url){
    if(files.has(url.pathname)&&['GET','HEAD'].includes(request.method))return serveFile(request,dir,url.pathname);
  },
  async update(request,url,response){
   if(request.method!=='GET'||!['/','/app/','/app','/index.html'].includes(url.pathname)||
     response.status!==200||response.redirected||!/^text\/html\b/i.test(response.headers.get('content-type')||''))return response;
   const original=await response.clone().text();
   const markup=prepare(original);
   if(markup===original)return response;
   const headers=new Headers(response.headers);
   for(const h of ['content-length','content-encoding','etag','content-md5','last-modified'])headers.delete(h);
   headers.set('Cache-Control','no-store');
   return new Response(markup,{status:200,headers});
  }
 };
}
module.exports={createRoyalPortal};
