'use strict';
// Use the existing session, presence, authentication and rate-limit code without
// replacing the rest of the production Pages application with an older checkout.
const path=require('node:path'),fs=require('node:fs'),esbuild=require('esbuild');
const root=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');

module.exports=function playtime(source,config,once) {
  const prefix='/rc041-craftydd-';
  const files={
    [prefix+'playtime-client.js']:once(read('game-playtime-client.js'),"'/game-playtime-bridge.html?", "'"+prefix+"playtime-bridge.html?"),
    [prefix+'playtime-bridge.html']:once(read('game-playtime-bridge.html'),'src="game-playtime-bridge.js"','src="'+prefix+'playtime-bridge.js"'),
    [prefix+'playtime-bridge.js']:once(read('game-playtime-bridge.js'),"core.src='dashboard-playtime.js?v=play-rewards-1'", "core.src='"+prefix+"clock.js'"),
    [prefix+'clock.js']:once(read('dashboard-playtime.js'),"'/api/dashboard/play'", "'"+prefix+"play'")
  };
  const api=esbuild.buildSync({
    entryPoints:[path.join(root,'functions/api/dashboard/[[path]].js')],
    write:false,bundle:true,format:'iife',globalName:'activityAPI',minify:true,platform:'browser',target:'es2022'
  }).outputFiles[0].text;
  config.d1_databases=[{binding:'DASHBOARD_DB',database_name:'repo-dashboard-production',database_id:'a88e0fb6-1782-440a-adfd-0661dcd0279f'}];
  return api+'\nconst timeFiles='+JSON.stringify(files)+';\n'+once(source,'    const url=new URL(request.url);',`    const url=new URL(request.url);
    if(url.hostname==='repocompany.uk' && url.pathname.startsWith('/rc041-craftydd-')){
      if(url.pathname==='/rc041-craftydd-play'){
        if(request.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
        if(!request.headers.has('Authorization'))return new Response(null,{status:401});
        const raw=await request.clone().text();
        if(raw.length>2048)return new Response(null,{status:413});
        try{if(JSON.parse(raw)?.game!=='craftydd')return new Response(null,{status:400})}
        catch{return new Response(null,{status:400})}
        return activityAPI.onRequest({request,env,params:{path:['play']}});
      }
      if(safeMethods.has(request.method)&&Object.hasOwn(timeFiles,url.pathname)){
        const html=url.pathname.endsWith('.html');
        const headers={'Content-Type':(html?'text/html':'text/javascript')+'; charset=utf-8',
          'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
        if(html)headers['Content-Security-Policy']="frame-ancestors https://craftydd.repocompany.uk https://repocompany.uk https://www.repocompany.uk; script-src 'self'; object-src 'none'; base-uri 'none'";
        return new Response(request.method==='HEAD'?null:timeFiles[url.pathname],{headers});
      }
    }`);
};
