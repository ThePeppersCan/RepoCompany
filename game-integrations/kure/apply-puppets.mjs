// Apply the same hooks to an unpacked KURE game for native/local releases.
import {readFile,writeFile,cp} from "node:fs/promises";
import {join} from "node:path";
import {patch,changes,relayLine} from "./integration.mjs";
import {reviseRelay} from "./revision.mjs";
const [web,room]=process.argv.slice(2);
if(!web||!room)throw Error("Pass the web directory and the room.mjs source path.");
const edits=[];
for(const name of Object.keys(changes)){
  const path=join(web,name),current=await readFile(path,"utf8");
  const updated=patch(name,current);
  if(updated!==current)edits.push([path,updated]);
}
let original=await readFile(room,"utf8");
if(!original.includes('Array.isArray(s.puppet)')){
  const anchor="danceAge:bounded(s.danceAge,0,16),";
  if(original.split(anchor).length!==2)throw Error("Review the changed crew-state schema.");
  original=original.replace(anchor,anchor+" "+relayLine);
}
edits.push([room,reviseRelay(original)]);
await cp(new URL("./puppets/",import.meta.url),join(web,"puppets"),{recursive:true});
for(const [path,src] of edits)await writeFile(path,src);
