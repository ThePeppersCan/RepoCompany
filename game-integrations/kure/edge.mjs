import {patch,changes} from "./integration.mjs";
const encounterAssets=new Set(["berty.mjs","skout-senses.mjs","skout.mjs","skout-scene.js","tronicks.mjs","tronick-scene.js","sound.js","audio/skout-door-bang.mp3"]);
export default {
  async fetch(request,env){
    const url=new URL(request.url),name=url.pathname.slice(1);
    if(encounterAssets.has(name)||url.pathname.startsWith("/puppets/"))return env.PUPPETS.fetch(request);
    if(!Object.hasOwn(changes,name))return env.GAME.fetch(request);
    const upstream=await env.GAME.fetch(new Request(url,{method:"GET",headers:{Accept:"text/javascript"}}));
    if(!upstream.ok)return upstream;
    const original=await upstream.text();
    let result;
    try{result=patch(name,original);}catch(error){console.error(error.message);result=original;}
    const headers=new Headers({"Content-Type":"text/javascript; charset=utf-8","Cache-Control":"no-cache","X-Content-Type-Options":"nosniff"});
    return new Response(request.method==="HEAD"?null:result,{headers});
  }
};
