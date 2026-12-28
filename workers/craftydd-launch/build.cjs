'use strict';
// Rebuild the deployed launch screen from the original Kites game Worker.
// node workers/craftydd-launch/build.cjs <original-worker.js> <new-worker.js>
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const [input,output]=process.argv.slice(2);
const original=fs.readFileSync(input,'utf8');
assert.equal(hash(original),'a3597284d4c8b5c77822c3cb85a379e06a4c9e9a910086740778ba68b48c3506');
const start=original.indexOf('var LOADER = ')+13,end=original.indexOf(';\n',start);
const loader=JSON.parse(original.slice(start,end));
const screen=fs.readFileSync(path.join(__dirname,'screen.html'),'utf8').replaceAll('\r\n','\n');
const handoff='document.open();document.write(html);document.close();';
const tracking=`
  // Account tracking is optional and must never hold up game startup.
  const attachPlaytime=()=>{
    try{
      const client=document.createElement('script');
      client.async=true;
      client.dataset.game='craftydd';
      client.src='https://repocompany.uk/rc041-craftydd-playtime-client.js';
      document.head.append(client);
    }catch{}
  };
  if(document.readyState==='complete')attachPlaytime();
  else window.addEventListener('load',attachPlaytime,{once:true});`;
assert.equal(loader.split(handoff).length,2);
const updated=screen+loader.slice(loader.indexOf('<script>'))
  .replace("label.textContent='Preparing Craftydd…'","label.textContent='Opening the valley…'")
  .replace(handoff,()=>handoff+tracking);
const worker=original.slice(0,start)+JSON.stringify(updated)+original.slice(end)
  .replace('craftydd-loader-'+hash(loader).slice(0,32),'craftydd-loader-'+hash(updated).slice(0,32))
  .replace('Wed, 23 Dec 2026 18:47:00 GMT','Mon, 28 Dec 2026 14:19:00 GMT');
fs.writeFileSync(output,worker,{flag:'wx'});
console.log('Craftydd launch Worker',hash(worker));
